"""Giới hạn sinh JSON cho preview greedy, batch 1. Không can thiệp bài chấm thô."""
from __future__ import annotations

import regex
from jsonschema import ValidationError

from booking import EQUIPMENT, check_target, strict_json


# Chỉ nhận dạng JSON gọn đúng thứ tự mà adapter được học. Tên trường trong set
# có thể đổi thứ tự. Schema vẫn là bước kiểm tra cuối, kể cả khi đã có EOS.
TIME = r'"(?:[01][0-9]|2[0-3]):[0-5][0-9]"'
BOOL = r'(?:true|false)'
DAY = (r'\{"type":(?:"(?:today|tomorrow|day_after)"|'
       r'"weekday","weekday":[2-8],"next_week":' + BOOL +
       r'|"date","day":(?:[1-9]|[12][0-9]|3[01]),"month":(?:[1-9]|1[0-2]))\}')
NUMBER = r'[1-9][0-9]*'
STRING = r'"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})){1,200}"'
VALUES = {
    "day": DAY, "start": TIME, "end": TIME, "duration_min": NUMBER, "attendees": NUMBER,
    "purpose": STRING, "room": r'"P[1-9][0-9]*"', "priority": r'"(?:keep_time|keep_room|nearest)"',
    "lock_time": BOOL, "lock_room": BOOL, "earliest_start": f"(?:{TIME}|null)",
    "latest_end": f"(?:{TIME}|null)",
}
FIELD = "(?:" + "|".join(f'"(?P<key>{k})":{v}' for k, v in VALUES.items()) + ")"
CODE = '"(?P<code>' + "|".join(map(regex.escape, EQUIPMENT)) + ')"'
ARRAY = rf'\[(?:{CODE}(?:,{CODE})*)?\]'
TURN = regex.compile(
    r'\{"intent":(?:"(?:other|clarify)","set":\{\},"require":\[\],"suggest":\[\],"drop":\[\]|'
    r'"(?:book|advise|alternative)","set":\{(?:' + FIELD + '(?:,' + FIELD + r')*)?\},'
    f'"require":{ARRAY},"suggest":{ARRAY},"drop":{ARRAY}' + r')\}'
)


def accepts(text, *, complete=False):
    """Chấp nhận tiền tố còn viết tiếp được. Loại khóa hoặc mã thiết bị bị lặp."""
    match = TURN.fullmatch(text, partial=not complete)
    if not match:
        return False
    keys, codes = match.captures("key"), match.captures("code")
    if "end" in keys and "duration_min" in keys:
        return False
    if len(set(keys)) != len(keys) or len(set(codes)) != len(codes):
        return False
    if not match.partial:
        try:
            check_target(strict_json(text))
        except (ValueError, ValidationError):
            return False
    return True


class TurnProcessor:
    """Chọn token có điểm cao nhất còn hợp lệ. Dừng an toàn nếu hết ứng viên."""

    def __init__(self, tokenizer, prompt_size):
        self.tok = tokenizer
        self.prompt_size = prompt_size
        self.special = set(tokenizer.all_special_ids)

    def __call__(self, input_ids, scores):
        ids = input_ids[0, self.prompt_size:].tolist()
        # Giải mã lại cả chuỗi để ký tự tiếng Việt tách thành nhiều token vẫn đúng.
        prefix = self.tok.decode(ids, clean_up_tokenization_spaces=False)
        eos = self.tok.eos_token_id
        if accepts(prefix, complete=True):
            scores.fill_(float("-inf"))
            scores[0, eos] = 0.
            return scores
        checked = 0
        for limit in (16, 256, 4096):
            k = min(limit, scores.shape[1])
            values, candidates = scores[0].topk(k)
            for token, value in zip(candidates[checked:].tolist(), values[checked:].tolist()):
                if value == float("-inf") or token in self.special or token >= len(self.tok):
                    continue
                text = self.tok.decode(ids + [token], clean_up_tokenization_spaces=False)
                if text and accepts(text):
                    scores.fill_(float("-inf"))
                    scores[0, token] = value
                    return scores
            if k == scores.shape[1]:
                break
            checked = k
        raise ValueError("Không tìm thấy token tiếp theo phù hợp cấu trúc JSON")
