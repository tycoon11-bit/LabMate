"""Chấm adapter chính thức và Qwen gốc trên cùng tập dev, không mở tập test."""
import argparse
import gc
import json
from pathlib import Path

from booking import (COUNTS, DATA, ROOT, PROMPT, check_target, compact, digest,
                     encode, read_split, resolve_day, run_dataset, strict_json, update)
from eval_booking import evaluate
from preview import next_field
from serve import MODEL_ID, REVISION, load


def run_dev(run, out, kind, rows, limits):
    import torch
    from peft import PeftModel

    print(f"Nạp {kind}...", flush=True)
    tok, model = load("4bit")
    if kind in ("final", "replay"):
        model = PeftModel.from_pretrained(model, str((run / "final").resolve()), is_trainable=False)
    model.eval()
    samples = [(r, encode(tok, r, limits)) for r in rows]
    # Ba lượt làm nóng ngắn, tách khỏi 100 phép đo. Chỉ dùng token đầu vào.
    for ids, n in [samples[i][1] for i in (0, 25, 50)]:
        x = torch.tensor([ids[:n]], device="cuda")
        with torch.inference_mode(), torch.autocast("cuda", dtype=torch.bfloat16):
            model.generate(input_ids=x, attention_mask=torch.ones_like(x), do_sample=False,
                           use_cache=True, max_new_tokens=8, pad_token_id=tok.eos_token_id,
                           eos_token_id=tok.eos_token_id)
    torch.cuda.synchronize()
    if kind == "replay":
        return replay(model, tok, rows, out, limits)
    print(f"Bắt đầu {kind} trên {len(rows)} lượt dev.", flush=True)
    return evaluate(model, tok, samples, out / f"dev-{kind}.json", limits[1])


def replay(model, tok, rows, out, limits):
    """Phát lại câu của người dùng, không đưa bản nháp và câu hỏi chuẩn vào input."""
    import time
    import torch
    from jsonschema import ValidationError

    raw = (DATA / "dev.expected.jsonl").read_bytes()
    manifest = json.loads((DATA / "manifest.json").read_text(encoding="utf-8"))
    if digest(raw) != manifest["splits"]["dev"]["expected_sha256"]:
        raise ValueError("Sai SHA-256 của bản nháp tham chiếu")
    reference = {row["id"]: row for row in map(json.loads, raw.decode("utf-8").splitlines())}
    dialogs = {}
    for row in rows:
        if row["task"] == "AI-03":
            dialogs.setdefault(row["id"].rsplit("-", 1)[0], []).append(row)
    reports = []
    for name, turns in dialogs.items():
        draft, ask = {}, None
        results = []
        for row in turns:
            payload = dict(draft=draft, ask=ask, conflict=False, text=row["input"]["text"])
            messages = [dict(role="system", content=PROMPT), dict(role="user", content=compact(payload))]
            chat = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            inputs = tok(chat, return_tensors="pt", add_special_tokens=False).to(model.device)
            n = inputs["input_ids"].shape[1]
            content, action, intent = "", "too_long", None
            if n <= limits[0]:
                torch.cuda.synchronize()
                start = time.perf_counter()
                with torch.inference_mode(), torch.autocast("cuda", dtype=torch.bfloat16):
                    generated = model.generate(**inputs, do_sample=False, use_cache=True,
                                               max_new_tokens=limits[1],
                                               eos_token_id=tok.eos_token_id,
                                               pad_token_id=tok.eos_token_id)[0, n:].tolist()
                complete = generated[-1] == tok.eos_token_id and time.perf_counter() - start <= 20
                content = tok.decode(generated, skip_special_tokens=True)
                action = "incomplete"
                if complete:
                    try:
                        change = strict_json(content)
                        check_target(change)
                        intent = change["intent"]
                        draft = update(draft, change)
                        ask = next_field(draft)
                        action = "review_draft"
                    except (ValueError, ValidationError, OverflowError):
                        action = "invalid"
                        if intent and "day" in change["set"]:
                            try:
                                resolve_day(change["set"]["day"])
                            except ValueError:
                                action = "ask_valid_day"
            gold = reference[row["id"]]
            correct = (action == gold["action"] and draft == gold["draft"]
                       and intent == row["target"]["intent"])
            results.append(dict(id=row["id"], input=payload, prediction=content,
                                draft=draft, action=action, correct=correct))
        reports.append(dict(dialog=name, turns=results, all_correct=all(r["correct"] for r in results),
                            last_correct=results[-1]["correct"]))
        print("Hội thoại", len(reports), "/", len(dialogs), flush=True)
    summary = dict(dialogs=len(reports), all_correct=sum(d["all_correct"] for d in reports),
                   last_correct=sum(d["last_correct"] for d in reports),
                   turn_correct=[sum(d["turns"][i]["correct"] for d in reports) for i in range(4)])
    (out / "dev-replay.json").write_text(json.dumps(dict(summary=summary, results=reports),
                                                   ensure_ascii=False, indent=2), encoding="utf-8")
    print(compact(summary))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--replay", action="store_true", help="Chỉ phát lại hội thoại AI-03 bằng adapter cuối")
    args = parser.parse_args()
    run = args.run
    out = args.out or ROOT / "reports" / run.name
    cfg = json.loads((run / "config.json").read_text(encoding="utf-8"))
    if (cfg["model"], cfg["revision"], cfg["mode"]) != (MODEL_ID, REVISION, "train"):
        parser.error("Khác model hoặc phiên bản training")
    root = run_dataset(cfg)
    weights = run / "final" / "adapter_model.safetensors"
    rows = read_split("dev", root)
    if {k: sum(r["task"] == k for r in rows) for k in COUNTS} != COUNTS or len(rows) != sum(COUNTS.values()):
        parser.error("Sai phân bố dev")
    meta = dict(run=run.name, model=MODEL_ID, revision=REVISION, split="dev",
                adapter_sha256=digest(weights.read_bytes()), manifest_sha256=cfg["manifest"],
                data_sha256=digest((DATA / "dev.jsonl").read_bytes()), limits=cfg["limits"],
                warmup=3, quantization="nf4-double", timeout_seconds=20)
    if args.replay:
        if json.loads((out / "settings.json").read_text(encoding="utf-8")) != meta:
            parser.error("Phải dùng cùng cấu hình với lần chấm từng lượt")
        if (out / "dev-replay.json").exists():
            parser.error("Đã có kết quả phát lại")
    else:
        out.mkdir(exist_ok=False, parents=True)
        (out / "settings.json").write_text(compact(meta)+"\n", encoding="utf-8")
    import torch
    from transformers.utils.logging import disable_progress_bar
    disable_progress_bar()
    for kind in (("replay",) if args.replay else ("final", "base")):
        run_dev(run, out, kind, rows, cfg["limits"])
        gc.collect()
        torch.cuda.empty_cache()


if __name__ == "__main__":
    main()
