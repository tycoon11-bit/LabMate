"""Sinh dữ liệu theo nhóm, kiểm tra trùng và đóng băng manifest. Chạy từ thư mục dự án."""
from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path

from booking import (COUNTS, DATA, EQUIPMENT, ROOT, SEED, SPEC, TODAY, check_target,
                     compact, contract, digest, encode, normalize, read_split, update)
from scenarios import generate


def reference(row):
    inp = row["input"]
    try:
        state = update(inp["draft"], row["target"])
    except ValueError:
        if row["target"]["set"].get("day") != {"type": "date", "month": 11, "day": 31}:
            raise
        return {"id": row["id"], "action": "ask_valid_day", "draft": inp["draft"]}
    action = {"alternative": "find_alternatives", "advise": "advise", "book": "review_draft",
              "clarify": "clarify", "other": "out_of_scope"}[row["target"]["intent"]]
    return {"id": row["id"], "action": action, "draft": state}


def audit(splits, train_counts=None, dialogs=100, held_out=()):
    # Đối chiếu tự động câu cũ, không dùng nhãn của bộ FR-07 và không chạy model.
    excluded = set()
    for path in [SPEC / "turn.examples.jsonl", ROOT / "eval/dev.jsonl", ROOT / "eval/test.jsonl", *held_out]:
        for line in path.read_text(encoding="utf-8").splitlines():
            obj = json.loads(line)
            excluded.add(normalize(obj.get("input", obj)["text"]))
    seen, texts, groups, history = set(), set(), {}, {}
    for split, rows in splits.items():
        expected = {k: v * (8 if split == "train" else 1) for k, v in COUNTS.items()}
        if split == "train" and train_counts is not None:
            expected = train_counts
        if Counter(r["task"] for r in rows) != expected:
            raise ValueError(f"{split}: sai phân bố tác vụ")
        for row in rows:
            rid, group = row["id"], row["group"]
            src, target = row["input"], row["target"]
            if rid in seen or groups.setdefault(group, split) != split:
                raise ValueError(f"{rid}: ID trùng hoặc một nhóm thuộc hai tập")
            seen.add(rid)
            check_target(target)
            text = normalize(src["text"])
            if not 1 <= len(src["text"].strip()) <= 200 or text in texts or text in excluded:
                raise ValueError(f"{rid}: câu trùng hoặc sai độ dài")
            texts.add(text)
            if set(src) != {"draft", "ask", "conflict", "text"} or not isinstance(src["conflict"], bool):
                raise ValueError(f"{rid}: sai input")
            if src["ask"] and src["ask"].startswith("confirm:"):
                code = src["ask"].split(":")[1]
                if code not in src["draft"]["suggest"] or code not in target["require"] + target["drop"]:
                    raise ValueError(f"{rid}: xác nhận sai thiết bị")
            for key in ("require", "suggest", "drop"):
                if not set(src["draft"].get(key, [])) <= set(EQUIPMENT):
                    raise ValueError(f"{rid}: thiết bị lạ")
            if row["task"] == "AI-03":
                dialog, turn = rid.rsplit("-", 1)
                if history.get(dialog, (1, {})) != (int(turn), src["draft"]):
                    raise ValueError(f"{rid}: ngữ cảnh lệch nhãn lượt trước")
                history[dialog] = (int(turn)+1, reference(row)["draft"])
    if len(history) != dialogs or any(turn != 5 for turn, _ in history.values()):
        raise ValueError(f"Cần {dialogs} hội thoại, mỗi hội thoại 4 lượt")


def build():
    splits = generate()
    audit(splits)
    files = {}
    manifest = dict(version="booking-v1", seed=SEED, reference_day=TODAY.isoformat(),
                    contract=contract(), splits={})
    for name, rows in splits.items():
        data = "".join(compact(r)+"\n" for r in rows).encode()
        refs = "".join(compact(reference(r))+"\n" for r in rows).encode()
        files[f"{name}.jsonl"] = data
        files[f"{name}.expected.jsonl"] = refs
        manifest["splits"][name] = dict(
            count=len(rows), by_task=dict(Counter(r["task"] for r in rows)),
            groups=sorted({r["group"] for r in rows}),
            sha256=digest(data), expected_sha256=digest(refs))
    files["manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2)+"\n").encode()
    return files


def main(builder=build, root=DATA, splits=("train", "dev", "test")):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Chỉ tạo tệp thiếu, không ghi đè bộ đã khóa")
    parser.add_argument("--tokens", action="store_true", help="Kiểm tra tokenizer local, không sinh đáp án")
    parser.add_argument("--output", type=Path, default=root)
    args = parser.parse_args()
    files = builder()
    for name, value in files.items():
        path = args.output / name
        if path.exists() and path.read_bytes() != value:
            raise ValueError(f"{path} khác bản tái tạo. Chọn thư mục mới với --output để giữ nguyên bộ cũ.")
    if args.write:
        args.output.mkdir(parents=True, exist_ok=True)
        for name, value in files.items():
            path = args.output / name
            if not path.exists():
                with path.open("xb") as stream:
                    stream.write(value)
    for name in files:
        if not (args.output / name).is_file():
            raise FileNotFoundError(f"Thiếu {name}. Tạo mới bằng --write.")
    if args.tokens:
        from serve import MODEL_ID, REVISION
        from transformers import AutoTokenizer
        tok = AutoTokenizer.from_pretrained(MODEL_ID, revision=REVISION, local_files_only=True)
    for split in splits:
        rows = read_split(split, args.output)
        print(split, len(rows), dict(Counter(r["task"] for r in rows)))
        if args.tokens:
            sizes = [(n, len(ids)-n, len(ids)) for ids, n in (encode(tok, row) for row in rows)]
            print("max(prompt, answer, total)", *map(max, zip(*sizes)))


if __name__ == "__main__":
    main()
