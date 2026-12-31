"""LLM local cho FR-07 (A-28): POST /v1/chat/completions chuẩn OpenAI, chỉ nghe 127.0.0.1.

Chạy (CMD): ai\\serve.bat   hoặc   D:\\migra-ai\\venv\\Scripts\\python.exe ai\\serve.py
Đặt LABMATE_LLM_TOKEN thì bắt buộc header "Authorization: Bearer <token>".
Mỗi lần xử lý một yêu cầu, giải mã greedy để kết quả lặp lại được.
"""
from __future__ import annotations

import argparse
import hmac
import json
import os
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# Trọng số đã tải về ổ D: chạy offline, không tải gì thêm.
os.environ.setdefault("HF_HOME", r"D:\migra-ai\hf-cache")
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

MODEL_ID = "Qwen/Qwen2.5-3B-Instruct"
REVISION = "aa8e72537993ba99e69dfaafa59ed015b17504d1"  # ghim phiên bản để số đo lặp lại được
MAX_NEW = 256
MAX_BODY = 100_000


def load(precision: str):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

    tok = AutoTokenizer.from_pretrained(MODEL_ID, revision=REVISION)
    kwargs: dict = {"revision": REVISION, "dtype": torch.bfloat16, "device_map": {"": 0}, "use_kernels": False}
    if precision == "4bit":
        kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=torch.bfloat16)
    model = AutoModelForCausalLM.from_pretrained(MODEL_ID, **kwargs)
    model.eval()
    return tok, model


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8001)
    ap.add_argument("--name", default="labmate-qwen")
    ap.add_argument("--precision", choices=["4bit", "bf16"], default="4bit")
    args = ap.parse_args()

    import torch

    token = os.environ.get("LABMATE_LLM_TOKEN", "")
    tok, model = load(args.precision)
    lock = threading.Lock()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *a):  # không ghi nội dung câu người dùng
            pass

        def reply(self, status: int, body: dict) -> None:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def error(self, status: int, code: str, message: str) -> None:
            self.reply(status, {"error": {"code": code, "message": message}})

        def authorized(self) -> bool:
            if not token:
                return True
            auth = self.headers.get("Authorization", "")
            return auth.startswith("Bearer ") and hmac.compare_digest(auth[7:].encode(), token.encode())

        def do_GET(self):
            if self.path.rstrip("/") == "/v1/models" and self.authorized():
                return self.reply(200, {"object": "list", "data": [{"id": args.name, "object": "model"}]})
            self.error(404, "not_found", "Unknown path")

        def do_POST(self):
            if self.path.rstrip("/") != "/v1/chat/completions":
                return self.error(404, "not_found", "Unknown path")
            if not self.authorized():
                return self.error(401, "invalid_api_key", "Missing or wrong bearer token")
            size = int(self.headers.get("Content-Length") or 0)
            if size <= 0 or size > MAX_BODY:
                return self.error(413, "payload_too_large", "Body too large")
            try:
                body = json.loads(self.rfile.read(size))
                messages = body["messages"]
                assert isinstance(messages, list) and messages
                assert all(m.get("role") in ("system", "user", "assistant") and isinstance(m.get("content"), str) for m in messages)
            except Exception:
                return self.error(400, "invalid_request", "Expected JSON with a messages array")
            if body.get("model") != args.name:
                return self.error(404, "model_not_found", f"This service only serves {args.name}")
            max_new = max(1, min(int(body.get("max_tokens") or MAX_NEW), MAX_NEW))
            text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tok(text, return_tensors="pt", add_special_tokens=False).to(model.device)
            n_prompt = int(inputs["input_ids"].shape[1])
            with lock:
                start = time.perf_counter()
                with torch.no_grad():
                    out = model.generate(**inputs, max_new_tokens=max_new, do_sample=False,
                                         pad_token_id=tok.eos_token_id, eos_token_id=tok.eos_token_id)
                seconds = time.perf_counter() - start
            new = out[0, n_prompt:]
            print(f"{n_prompt} + {int(new.shape[0])} token, {seconds:.1f}s", flush=True)
            self.reply(200, {"id": "chatcmpl-" + uuid.uuid4().hex, "object": "chat.completion", "model": args.name,
                             "choices": [{"index": 0, "message": {"role": "assistant",
                                                                  "content": tok.decode(new, skip_special_tokens=True)},
                                          "finish_reason": "length" if int(new.shape[0]) >= max_new else "stop"}],
                             "usage": {"prompt_tokens": n_prompt, "completion_tokens": int(new.shape[0])}})

    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    vram = torch.cuda.max_memory_allocated() / 2**30
    print(f"LabMate LLM: {args.name} = {MODEL_ID}@{REVISION[:8]} ({args.precision}, {vram:.2f} GB VRAM) "
          f"tại http://127.0.0.1:{args.port}/v1", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
