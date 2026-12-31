"""Xem trực tiếp đầu ra adapter theo câu tự nhập. Không dùng tập đánh giá hoặc SQLite."""
from __future__ import annotations

import argparse
import json
import os
from datetime import date
from pathlib import Path

from jsonschema import ValidationError

from booking import DATA_V2, ROOT, check_target, compact, normalize, strict_json, update
from serve import MODEL_ID, REVISION, load


def latest_run(root):
    completed = (file.parent for parent in (root, root/"labmate-v1", root/"labmate-v2")
                 for file in parent.glob("*/summary.json")
                 if (file.parent / "final/adapter_model.safetensors").is_file())
    return max(completed, key=lambda run: (run / "summary.json").stat().st_mtime_ns, default=None)


def next_field(draft):
    for key in ("date", "start", "end", "attendees"):
        if key not in draft:
            return {"date": "day", "end": "duration_min"}.get(key, key)
    if draft.get("suggest"):
        return "confirm:" + draft["suggest"][0]
    return None if draft.get("purpose") else "purpose"


YES = {"u", "uh", "ua", "co", "co a", "co nha", "dung", "dung roi", "ok", "oke", "vang", "vang a",
       "da", "da co", "da can", "can", "can a", "duoc", "duoc a", "dong y", "chuan", "yes",
       "u duoc", "da dung vay", "co day", "ok roi", "dong y vay", "vay nhe"}
NO = {"khong", "ko", "khong can", "khong can dau", "khoi", "khoi a", "khoi dung", "thoi",
      "thoi nhe", "da thoi", "khong lay", "bo qua di", "chua can", "mien nhe", "no", "khong dau"}


def apply_preview(draft, ask, text, raw):
    change = strict_json(raw)
    check_target(change)
    if change["intent"] in ("clarify", "other"):
        return draft
    reply = normalize(text).strip(" .!?,…").removesuffix(" ban oi")
    if reply in YES or reply in NO:
        if not ask or not ask.startswith("confirm:"):
            raise ValueError("Câu xác nhận chưa cung cấp giá trị cần hỏi")
        code = ask.split(":", 1)[1]
        action = "require" if reply in YES else "drop"
        if (code not in draft.get("suggest", []) or change["set"] or change[action] != [code]
                or any(change[k] for k in ("require", "suggest", "drop") if k != action)):
            raise ValueError("Câu xác nhận chỉ áp dụng cho thiết bị đang hỏi")
    return update(draft, change, today=date.today())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path, nargs="?", help="Thư mục train chứa final/")
    parser.add_argument("--raw", action="store_true", help="Xem model sinh tự do, tắt ràng buộc JSON")
    args = parser.parse_args()
    run = args.run or latest_run(Path(os.environ.get("LABMATE_RUNS", ROOT / "runs")))
    if not run or not (run / "final/adapter_model.safetensors").is_file():
        parser.error("Chưa tìm thấy adapter cuối. Cần thư mục train đã hoàn tất với --no-eval.")
    cfg = json.loads((run / "config.json").read_text(encoding="utf-8"))
    if (cfg["model"], cfg["revision"]) != (MODEL_ID, REVISION):
        parser.error("Model gốc khác phiên bản của adapter.")
    prompt = (run / "system.vi.txt").read_text(encoding="utf-8").strip()
    constrained = cfg.get("dataset") == DATA_V2.name and not args.raw
    if constrained:
        from turn_format import TurnProcessor
        print("Đang giới hạn cấu trúc JSON. Dùng --raw để xem đầu ra tự do.")
    print(f"Đang nạp {run / 'final'}", flush=True)
    import torch
    from peft import PeftModel

    tok, base = load("4bit")
    model = PeftModel.from_pretrained(base, str((run / "final").resolve()), is_trainable=False)
    model.eval()
    draft, ask, conflict = {}, None, False
    print("Nhập câu đặt phòng. /trung giả lập trùng lịch, /moi xóa bản nháp, /thoat kết thúc.")
    print("Chỉ xem kết quả của model. Không truy vấn phòng trống hay tạo đơn.")
    while True:
        try:
            text = input("Bạn > ").strip()
        except (KeyboardInterrupt, EOFError):
            break
        if text == "/thoat":
            break
        if text == "/moi":
            draft, ask, conflict = {}, None, False
            print("Đã bắt đầu bản nháp mới.")
            continue
        if text == "/trung":
            conflict, ask = True, None
            print("Đang giả lập phòng bận. Nhập điều kiện đổi giờ hoặc đổi phòng.")
            continue
        if not 1 <= len(text) <= 200:
            print("Nhập từ 1 đến 200 ký tự.")
            continue
        payload = dict(draft=draft, ask=ask, conflict=conflict, text=text)
        messages = [dict(role="system", content=prompt), dict(role="user", content=compact(payload))]
        chat = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = tok(chat, return_tensors="pt", add_special_tokens=False).to(model.device)
        n = inputs["input_ids"].shape[1]
        if n > cfg["limits"][0]:
            print("Ngữ cảnh quá dài. Rút gọn câu hoặc nhập /moi.")
            continue
        try:
            processors = [TurnProcessor(tok, n)] if constrained else None
            with torch.inference_mode():
                output = model.generate(**inputs, do_sample=False, max_new_tokens=cfg["limits"][1],
                                        logits_processor=processors, pad_token_id=tok.eos_token_id,
                                        eos_token_id=tok.eos_token_id)
            raw = tok.decode(output[0, n:], skip_special_tokens=True)
            print("Model >", raw)
            if output[0, -1].item() != tok.eos_token_id:
                raise ValueError("Câu trả lời chưa kết thúc")
            changed = apply_preview(draft, ask, text, raw)
            if changed is draft:
                print("Lượt này chưa cung cấp thay đổi cho bản nháp.")
                continue
            draft = changed
        except (ValueError, OverflowError, ValidationError, RecursionError) as exc:
            print("Giữ nguyên bản nháp.", str(exc).splitlines()[0])
            continue
        ask = next_field(draft)
        print("Bản nháp >", compact(draft))
        if ask:
            print("Trường đang hỏi >", ask)


if __name__ == "__main__":
    main()
