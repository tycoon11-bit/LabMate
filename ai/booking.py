"""Hợp đồng dữ liệu LabMate v1. Không nạp PyTorch khi dựng hoặc kiểm tra dữ liệu."""
from __future__ import annotations

import hashlib
import json
import unicodedata
from datetime import date, timedelta
from pathlib import Path

from jsonschema import Draft202012Validator, ValidationError

ROOT = Path(__file__).resolve().parent
SPEC = ROOT.parent / "docs" / "ai"
DATA = ROOT / "data" / "booking-v1"
DATA_V2 = DATA.with_name("booking-v2")
PROMPT = (SPEC / "system.vi.txt").read_text(encoding="utf-8").strip()
SCHEMA = json.loads((SPEC / "turn.schema.json").read_text(encoding="utf-8"))
Draft202012Validator.check_schema(SCHEMA)
VALIDATOR = Draft202012Validator(SCHEMA)
EQUIPMENT = SCHEMA["$defs"]["equipment"]["items"]["enum"]
FIELDS = ("require", "suggest", "drop")
TODAY = date(2026, 11, 3)  # thứ ba, cùng mốc với FR-07
COUNTS = {"AI-01": 25, "AI-02": 25, "AI-03": 40, "guard": 10}
SEED = 42


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def digest(content: bytes):
    return hashlib.sha256(content).hexdigest()


def contract():
    return {"prompt": digest(PROMPT.encode()), "schema": digest(compact(SCHEMA).encode())}


def normalize(text):
    text = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    return " ".join("".join(c for c in text if not unicodedata.combining(c)).split())


def check_target(target):
    VALIDATOR.validate(target)
    codes = [c for key in FIELDS for c in target[key]]
    if len(codes) != len(set(codes)):
        raise ValueError("Thiết bị thuộc nhiều nhóm")
    for value in target["set"].values():
        if isinstance(value, str) and not value.strip():
            raise ValueError("Trường chuỗi rỗng")


def strict_json(text):
    def pairs(entries):
        obj = dict(entries)
        if len(obj) != len(entries):
            raise ValueError("Khóa JSON bị lặp")
        return obj

    return json.loads(text, object_pairs_hook=pairs)


def resolve_day(day, today=TODAY):
    kind = day["type"]
    if kind == "date":
        return date(today.year, day["month"], day["day"])
    if kind == "weekday":
        delta = day["weekday"] - 2 - today.weekday()
        return today + timedelta(days=delta + 7 if day["next_week"] else delta % 7)
    return today + timedelta(days={"today": 0, "tomorrow": 1, "day_after": 2}[kind])


def minutes(t):
    return int(t[:2]) * 60 + int(t[3:])


def hhmm(n):
    return f"{n // 60:02}:{n % 60:02}"


def update(draft, target, today=TODAY):
    """Trạng thái tham chiếu cho bài chấm. Backend vẫn kiểm tra lịch và quyền."""
    result = draft.copy()
    patch = target["set"].copy()
    if "day" in patch:
        result["date"] = resolve_day(patch.pop("day"), today).isoformat()
    if "purpose" in patch and patch["purpose"] != draft.get("purpose"):
        result.pop("suggest", None)
        result.pop("drop", None)
    if "start" in patch and patch["start"] != draft.get("start"):
        result.pop("end", None)
    if "end" in patch:
        result.pop("duration_min", None)
    for k, v in patch.items():
        if v is None:
            result.pop(k, None)
        else:
            result[k] = v
    if "duration_min" in result and "start" in result:
        end = minutes(result["start"]) + result.pop("duration_min")
        if end >= 24 * 60:
            raise ValueError("Vượt ngày")
        result["end"] = hhmm(end)
    explicit = (set(result.get("require", [])) | set(target["require"])) - set(target["drop"])
    removed = (set(result.get("drop", [])) | set(target["drop"])) - explicit
    hints = (set(result.get("suggest", [])) | set(target["suggest"])) - explicit - removed
    for key, codes in zip(FIELDS, (explicit, hints, removed)):
        if codes:
            result[key] = sorted(codes)
        else:
            result.pop(key, None)
    return result


def run_dataset(config):
    """Run cũ chưa có trường dataset vẫn dùng booking-v1."""
    root = {d.name: d for d in (DATA, DATA_V2)}[config.get("dataset", DATA.name)]
    if config["manifest"] != digest((root / "manifest.json").read_bytes()):
        raise ValueError("Manifest đã thay đổi")
    return root


def read_split(name, root=DATA):
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    if manifest["contract"] != contract():
        raise ValueError("Prompt hoặc schema thay đổi, cần đánh phiên bản dữ liệu mới")
    if manifest.get("parent"):
        if manifest["parent"] != digest((DATA / "manifest.json").read_bytes()):
            raise ValueError("Dữ liệu V1 gốc đã thay đổi")
        if name in ("dev", "test"):
            root = DATA
    raw = (root / f"{name}.jsonl").read_bytes()
    if digest(raw) != manifest["splits"][name]["sha256"]:
        raise ValueError(f"Sai SHA-256 của {name}")
    rows = [strict_json(line) for line in raw.decode("utf-8").splitlines()]
    for row in rows:
        check_target(row["target"])
    return rows


def encode(tok, row, limits=(352, 160)):
    """Trả token và vị trí đầu tiên được tính loss. Chỉ giữ đến EOS của assistant."""
    messages = [{"role": "system", "content": PROMPT},
                {"role": "user", "content": compact(row["input"])}]

    def ids(generate):
        text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=generate)
        return tok(text, add_special_tokens=False)["input_ids"]

    prefix = ids(True)
    messages.append({"role": "assistant", "content": compact(row["target"])})
    full = ids(False)
    n = len(prefix)
    if full[:n] != prefix or tok.eos_token_id not in full[n:]:
        raise ValueError(f"{row['id']}: chat template không khớp")
    full = full[:full.index(tok.eos_token_id, n) + 1]
    if n > limits[0] or len(full) - n > limits[1]:
        raise ValueError(f"{row['id']}: {n}+{len(full)-n} vượt giới hạn {limits}")
    return full, n


def score(row, content):
    """Chấm output thô. Không tự sửa JSON hoặc loại trường lạ."""
    gold = row["target"]
    try:
        got = strict_json(content)
        check_target(got)
    except (ValueError, ValidationError, RecursionError):
        return {"valid": False, "correct": False, "exact": False, "drop_error": bool(gold["drop"])}
    equal_eq = all(set(got[k]) == set(gold[k]) for k in FIELDS)
    match = got["intent"] == gold["intent"]
    exact = match and equal_eq and got["set"] == gold["set"]
    task = row["task"]
    if task == "AI-02":
        correct = match and equal_eq
    elif task == "AI-03":
        draft = row["input"]["draft"]
        try:
            expected = update(draft, gold)
        except ValueError:  # vd. 31/11 phải giữ nguyên cách người dùng nói
            correct = exact
        else:
            try:
                correct = match and update(draft, got) == expected
            except (ValueError, OverflowError):
                correct = False
    else:
        correct = exact
    return {"valid": True, "correct": correct, "exact": exact,
            "drop_error": set(got["drop"]) != set(gold["drop"])}
