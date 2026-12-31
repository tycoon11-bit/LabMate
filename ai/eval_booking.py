"""Đo khả năng sinh JSON. Training chỉ gọi evaluate() với dữ liệu dev hoặc smoke."""
from __future__ import annotations

import argparse
import json
import math
import time
from pathlib import Path

from booking import COUNTS, compact, encode, read_split, run_dataset, score
from serve import MODEL_ID, REVISION, load


def summarize(results):
    latency = sorted(item["seconds"] for item in results)
    groups = {}
    for task in COUNTS:
        subset = [item for item in results if item["task"] == task]
        if subset:
            groups[task] = {"correct": sum(r["correct"] for r in subset), "n": len(subset)}
    return {
        "n": len(results),
        "valid": sum(r["valid"] for r in results),
        "exact": sum(r["exact"] for r in results),
        "drop_errors": sum(r["drop_error"] for r in results),
        "by_task": groups,
        "macro": sum(s["correct"]/s["n"] for s in groups.values())/len(groups),
        "p50": latency[math.ceil(.50*len(latency))-1],
        "p95": latency[math.ceil(.95*len(latency))-1],
    }


def evaluate(model, tok, samples, output, max_new=160):
    """Từng mẫu chỉ có prompt. Không đưa nhãn, task hoặc ID vào model."""
    import torch

    was_training = model.training
    results = []
    model.eval()
    try:
        for row, (tokens, n) in samples:
            ids = torch.tensor([tokens[:n]], device="cuda")
            mask = torch.ones_like(ids)
            torch.cuda.synchronize()
            start = time.perf_counter()
            with torch.inference_mode(), torch.autocast("cuda", dtype=torch.bfloat16):
                out = model.generate(input_ids=ids, attention_mask=mask, do_sample=False, use_cache=True,
                                     max_new_tokens=max_new, eos_token_id=tok.eos_token_id,
                                     pad_token_id=tok.eos_token_id)
            generated = out[0, n:].tolist()
            seconds = time.perf_counter() - start
            content = tok.decode(generated, skip_special_tokens=True)
            complete = generated[-1] == tok.eos_token_id and seconds <= 20
            results.append({"id": row["id"], "task": row["task"], "prediction": content,
                            "seconds": round(seconds, 3), "complete": complete,
                            **score(row, content if complete else "")})
            if len(results) % 10 == 0:
                print(f"{output.stem}: {len(results)}/{len(samples)}")
    finally:
        model.train(was_training)
    summary = summarize(results)
    output.write_text(json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2),
                      encoding="utf-8")
    print(output.stem, compact(summary))
    return summary


def main():
    parser = argparse.ArgumentParser(description="Chấm adapter đã chọn. Mặc định dùng dev.")
    parser.add_argument("run", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--final-test", action="store_true", help="Chỉ dùng sau khi đã chốt bản cuối")
    mode.add_argument("--pilot", action="store_true", help="Nạp pilot, thử lại hai mẫu train mỗi nhóm")
    args = parser.parse_args()
    run = args.run
    split = "train" if args.pilot else "test" if args.final_test else "dev"
    meta = json.loads((run / "config.json").read_text(encoding="utf-8"))
    required_mode = "smoke" if args.pilot else "train"
    if meta["model"] != MODEL_ID or meta["revision"] != REVISION or meta["mode"] != required_mode:
        raise ValueError(f"Cần run {required_mode} đúng phiên bản Qwen")
    root = run_dataset(meta)
    adapter = run / ("pilot" if args.pilot else "final" if meta["eval_every"] is None else "best")
    if not (adapter / "adapter_model.safetensors").is_file():
        parser.error(f"Chưa có adapter ở {adapter}")
    rows = read_split(split, root)
    if args.pilot:
        pilot_ids = json.loads((run/"smoke-ids.json").read_text(encoding="utf-8"))
        index = {r["id"]: r for r in rows}
        rows = [r for task in COUNTS
                for r in [index[k] for k in pilot_ids if index[k]["task"] == task][:2]]
        output = run/"smoke-tasks.json"
    elif args.final_test:
        output = run/"test.json"
        if output.exists():
            parser.error("Đã có kết quả test của run này")
    else:
        output = run/"dev-recheck.json"
    tok, model = load("4bit")
    from peft import PeftModel
    model = PeftModel.from_pretrained(model, str(adapter.resolve()), is_trainable=False)
    samples = [(row, encode(tok, row, meta["limits"])) for row in rows]
    evaluate(model, tok, samples, output, meta["limits"][1])


if __name__ == "__main__":
    main()
