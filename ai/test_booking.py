"""Kiểm thử CPU. Không gọi model, không chấm tập test khóa."""
import unittest

from jsonschema import ValidationError

from booking import DATA, check_target, compact, encode, read_split, resolve_day, score, update
from build_data import build
from eval_booking import summarize
from scenarios import label
from train import learning_rate, record_dev, sample_order


class BookingTests(unittest.TestCase):
    def test_files_match_generator_and_checksums(self):
        for name, content in build().items():
            self.assertEqual((DATA / name).read_bytes(), content, name)

    def test_training_labels(self):
        rows = read_split("train")
        self.assertEqual(len(rows), 800)
        for row in rows:
            result = score(row, compact(row["target"]))
            self.assertTrue(result["correct"], row["id"])

    def test_drop_and_confirm(self):
        original = {"attendees": 8, "suggest": ["gpu"], "require": ["pc"]}
        updated = update(original, label("book", require=["gpu"], drop=["pc"]))
        self.assertEqual(updated, {"attendees": 8, "require": ["gpu"], "drop": ["pc"]})
        self.assertEqual(original["suggest"], ["gpu"])
        self.assertNotIn("suggest", update(updated, label("book", suggest=["pc"])))

    def test_followup_preserves_duration(self):
        draft = update({"duration_min": 90}, label("book", start="14:00"))
        self.assertEqual(draft, {"start": "14:00", "end": "15:30"})
        self.assertEqual(update(draft, label("book", attendees=8))["end"], "15:30")
        self.assertNotIn("end", update(draft, label("book", start="15:00")))

    def test_no_unknown_fields_or_contradictions(self):
        with self.assertRaises(ValidationError):
            check_target(label("book", status="APPROVED"))
        with self.assertRaises(ValueError):
            check_target(label("book", require=["gpu"], drop=["gpu"]))
        with self.assertRaises(ValidationError):
            check_target(label("other", attendees=10))

    def test_day_and_bounds(self):
        day = {"type": "weekday", "weekday": 8, "next_week": True}
        self.assertEqual(str(resolve_day(day)), "2026-11-15")
        with self.assertRaises(ValueError):
            resolve_day({"type": "date", "day": 31, "month": 11})
        self.assertEqual(update({"latest_end": "12:00"}, label("alternative", latest_end=None)), {})

    def test_invalid_json_is_not_repaired(self):
        item = read_split("train")[0]
        for raw in ["x"+compact(item["target"]), '{"set":{},"set":{}}', "[]", "null"]:
            self.assertFalse(score(item, raw)["valid"])

    def test_metrics(self):
        results = [{"task": name, "correct": ok, "valid": True, "drop_error": False,
                    "exact": ok, "seconds": i} for i, (name, ok) in enumerate(
                    [("AI-01", True), ("AI-02", False), ("AI-02", False)])]
        summary = summarize(results)
        self.assertEqual(summary["macro"], .5)
        self.assertEqual(summary["p95"], 2)

    def test_sample_order_and_schedule(self):
        data = [(None, ([1]*i, 0)) for i in range(100)]
        pilot = sample_order(data, 1, True)
        self.assertEqual(pilot[0], 99)
        self.assertEqual(len(set(pilot)), 80)
        full = sample_order(data, 3, False)
        self.assertEqual(len(full), 300)
        self.assertEqual(sorted(full[:100]), list(range(100)))
        self.assertLess(learning_rate(1, 300), learning_rate(15, 300))
        self.assertLess(learning_rate(300, 300), learning_rate(16, 300))

    def test_checkpoint_selection(self):
        progress = {"best": None, "stale": 0}
        dev = dict(macro=.80, valid=94, n=100, drop_errors=3, p95=4.0)
        self.assertFalse(record_dev(progress, dev, 50))
        self.assertFalse(record_dev(progress, dict(dev, valid=98), 100))
        self.assertEqual(progress["stale"], 0)
        self.assertTrue(record_dev(progress, dict(dev, valid=99), 150))
        self.assertFalse(record_dev(progress, dict(dev, macro=.98), 200))
        self.assertFalse(record_dev(progress, dict(dev, valid=100, macro=.70), 250))
        self.assertEqual(progress["stale"], 2)
        self.assertEqual(progress["best_step"], 150)

    def test_mask_eos_and_length(self):
        class FakeTokenizer:
            eos_token_id = 42

            def apply_chat_template(self, messages, tokenize, add_generation_prompt):
                return [8, 9] if add_generation_prompt else [8, 9, 7, 42, 2]

            def __call__(self, tokens, add_special_tokens):
                return {"input_ids": tokens}
        row = {"input": {}, "target": {}, "id": "dummy"}
        self.assertEqual(encode(FakeTokenizer(), row), ([8, 9, 7, 42], 2))
        with self.assertRaises(ValueError):
            encode(FakeTokenizer(), row, limits=(1, 2))


if __name__ == "__main__":
    unittest.main()
