"""Kiểm tra V2 trên CPU bằng dữ liệu train và các đầu ra mô phỏng, không nạp model."""
import json
import tempfile
import unittest
from collections import Counter
from pathlib import Path

from booking import (DATA, DATA_V2, SCHEMA, compact, digest, read_split, run_dataset)
from build_v2 import COUNTS, build
from preview import apply_preview, latest_run
from scenarios import label
from turn_format import TurnProcessor, VALUES, accepts


class DataTests(unittest.TestCase):
    def test_files_and_parent(self):
        for name, raw in build().items():
            self.assertEqual((DATA_V2/name).read_bytes(), raw, name)
        parent = json.loads((DATA/"manifest.json").read_bytes())
        child = json.loads((DATA_V2/"manifest.json").read_bytes())
        for name in ("dev", "test"):
            self.assertEqual(child["splits"][name], parent["splits"][name])
            self.assertFalse((DATA_V2/f"{name}.jsonl").exists())
        rows = read_split("train", DATA_V2)
        self.assertEqual(rows[:800], read_split("train"))
        self.assertEqual(Counter(row["task"] for row in rows), COUNTS)

    def test_run_selection_and_mismatch(self):
        v1 = digest((DATA/"manifest.json").read_bytes())
        v2 = digest((DATA_V2/"manifest.json").read_bytes())
        self.assertEqual(run_dataset(dict(manifest=v1)), DATA)
        self.assertEqual(run_dataset(dict(manifest=v2, dataset=DATA_V2.name)), DATA_V2)
        with self.assertRaises(ValueError):
            run_dataset(dict(manifest=v1, dataset=DATA_V2.name))

    def test_opposing_constraints(self):
        rows = [r for r in read_split("train", DATA_V2) if r["group"].startswith("v2-pair-")]
        self.assertEqual(len(rows), 240)
        for room, time in zip(rows[::2], rows[1::2]):
            for key in ("draft", "ask", "conflict"):
                self.assertEqual(room["input"][key], time["input"][key])
            self.assertNotEqual(room["input"]["text"], time["input"]["text"])
            a, b = map(lambda r: r["target"]["set"], [room, time])
            if "priority" in a:
                self.assertEqual((a["priority"], b["priority"]), ("keep_room", "keep_time"))
            else:
                self.assertEqual(a["lock_room"], b["lock_time"])
                self.assertNotIn("lock_room", b)
                self.assertNotIn("lock_time", a)


class PreviewTests(unittest.TestCase):
    def test_all_training_targets_match_format(self):
        self.assertEqual(VALUES.keys(), SCHEMA["properties"]["set"]["properties"].keys())
        for row in read_split("train", DATA_V2):
            self.assertTrue(accepts(compact(row["target"]), complete=True), row["id"])

    def test_partial_output_and_invalid_changes(self):
        sample = compact(label("book", day=dict(type="date", day=30, month=11),
                               purpose='Nhóm "Đồ án"', room="P2", start="14:30", duration_min=60))
        for end in range(len(sample)):
            self.assertTrue(accepts(sample[:end]), sample[:end])
            self.assertFalse(accepts(sample[:end], complete=True))
        for value in (label("other", room="P2"), label("book", room="P0"),
                      label("alternative", device="pc"), label("book", start="24:01"),
                      label("book", duration_min=60, end="15:30"), label("book", purpose="  "),
                      label("advise", require=["tv"], drop=["tv"])):
            self.assertFalse(accepts(compact(value)))
        self.assertFalse(accepts(sample.replace('"room":', '"room":"P4","room":')))
        self.assertFalse(accepts(sample + "junk"))

    def test_short_confirmation(self):
        draft = dict(start="09:00", suggest=["gpu"])
        for text in ("Ừ", "Có ạ", "ok!", "Vâng"):
            with self.assertRaises(ValueError):
                apply_preview(draft, "duration_min", text, compact(label("book", duration_min=60)))
        with self.assertRaises(ValueError):
            apply_preview(draft, "confirm:gpu", "Có", compact(label("book", require=["pc"])))
        with self.assertRaises(ValueError):
            apply_preview(draft, "confirm:gpu", "Không", compact(label("book", require=["gpu"])))
        approved = apply_preview(draft, "confirm:gpu", "Có", compact(label("book", require=["gpu"])))
        self.assertEqual(approved, dict(start="09:00", require=["gpu"]))
        self.assertEqual(draft, dict(start="09:00", suggest=["gpu"]))

    def test_processor_selects_valid_token_and_finishes(self):
        import torch
        from transformers import LogitsProcessorList

        class Tokens:
            eos_token_id = 0
            all_special_ids = [0]
            vocab = ["", "invalid", '{"intent":', '"other","set":{},"require":[],"suggest":[],"drop":[]}']

            def __len__(self):
                return len(self.vocab)

            def decode(self, ids, **kwargs):
                return "".join(self.vocab[i] for i in ids)

        process = LogitsProcessorList([TurnProcessor(Tokens(), 1)])
        ids = torch.tensor([[42]])
        for expected in (2, 3, 0):
            scores = process(ids, torch.tensor([[9., 8., 7., 6.]]))
            self.assertEqual(scores.argmax().item(), expected)
            ids = torch.cat((ids, torch.tensor([[expected]])), dim=1)
        with self.assertRaises(ValueError):
            process(torch.tensor([[42]]), torch.tensor([[9., 8., -torch.inf, -torch.inf]]))

    def test_default_preview_waits_for_summary(self):
        with tempfile.TemporaryDirectory() as name:
            parent = Path(name)
            run = parent/"labmate-v2"/"train-1"
            (run/"final").mkdir(parents=True)
            (run/"final"/"adapter_model.safetensors").touch()
            self.assertIsNone(latest_run(parent))
            (run/"summary.json").touch()
            self.assertEqual(latest_run(parent), run)
            self.assertEqual(latest_run(parent/"labmate-v2"), run)
