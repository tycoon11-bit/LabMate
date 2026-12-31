"""Thêm dữ liệu train cho V2. Giữ nguyên các tập đối chứng đã khóa ở V1."""
from __future__ import annotations

import json
import random

from booking import (DATA, DATA_V2, SEED, TODAY, compact, contract, digest, hhmm, normalize,
                     read_split, resolve_day, update)
from build_data import audit, main, reference
from scenarios import ACTIVITIES, DAYS, DURATIONS, NAMES, SIZES, label, make_row

COUNTS = {"AI-01": 560, "AI-02": 440, "AI-03": 800, "guard": 200}

# Cùng lời dẫn, ngữ cảnh và yêu cầu phụ. Chỉ đổi đối tượng được ưu tiên hoặc khóa.
PAIRS = [
    ("Nếu được thì giữ {x} giúp lớp mình", "prefer"),
    ("Thử tìm cách giữ {x} trước xem sao", "prefer"),
    ("Ưu tiên đúng {x} nhất có thể", "prefer"),
    ("Cứ xét phương án giữ {x} trước nhé", "prefer"),
    ("Mình muốn ưu tiên giữ lại {x}", "prefer"),
    ("Trong các phương án thay thế thì mình thích đúng {x} hơn", "prefer"),
    ("Có phương án nào giữ {x} không, ưu tiên cái đó", "prefer"),
    ("Đặt việc giữ {x} lên đầu cho mình", "prefer"),
    ("Đúng {x} thì tốt hơn, không được thì tính tiếp", "prefer"),
    ("Giữ nguyên {x} là lựa chọn ưu tiên", "prefer"),
    ("Bắt buộc phải giữ {x} nhé", "lock"),
    ("Nhất quyết phải đúng {x}", "lock"),
    ("Chỉ đồng ý nếu vẫn đúng {x}", "lock"),
    ("Lớp không thể đổi {x} được đâu", "lock"),
    ("Riêng {x} thì không được thay đổi", "lock"),
    ("Điều kiện bắt buộc là dùng đúng {x}", "lock"),
    ("Tuyệt đối đừng đổi {x} của nhóm", "lock"),
    ("Không nhận phương án nào khác {x}", "lock"),
    ("Chỉ có thể dùng {x} thôi ạ", "lock"),
    ("Giữ {x} bằng mọi giá", "lock"),
    ("Bỏ điều kiện cố định {x} đi", "unlock"),
    ("Giờ thì được phép thay {x} rồi", "unlock"),
    ("Không cần giữ {x} nữa đâu", "unlock"),
    ("Thôi bỏ khóa {x} giúp em", "unlock"),
]
WINDOWS = [
    ("Xếp gần lịch ban đầu nhất, chỉ trong khoảng {s} tới {e}", "near"),
    ("Ca nào sát giờ cũ nhất từ {s} đến {e} vậy", "near"),
    ("Dịch ít nhất có thể, chỉ rảnh {s}–{e}", "near"),
    ("Tìm lịch gần nhất trong khung {s} - {e} thôi", "near"),
    ("Từ {s} tới {e}, chọn ca lệch ít nhất", "near"),
    ("Trong khoảng {s} đến {e} có giờ nào gần giờ cũ nhất", "near"),
    ("Vào sớm nhất là {s}, về muộn nhất là {e}", "both"),
    ("Chỉ có thể lấy ca khác trong tầm {s} tới {e}", "both"),
    ("Cả nhóm rảnh mỗi khung {s}–{e} thôi", "both"),
    ("Bắt đầu không trước {s}, kết thúc không sau {e}", "both"),
    ("Tìm lịch khác từ {s} trở đi nhé", "start"),
    ("Giờ bắt đầu sớm nhất bây giờ là {s}", "start"),
    ("Trễ lắm cũng phải kết thúc lúc {e}", "end"),
    ("Ca thay phải xong trước hoặc đúng {e}", "end"),
    ("Bỏ giới hạn giờ vào, giờ ra vẫn như cũ", "clear_start"),
    ("Không giới hạn giờ kết thúc nữa nhé", "clear_end"),
    ("Vẫn phải ở lab này, khung cho phép {s} tới {e}", "room"),
    ("Chỉ tìm ở phòng đó trong khoảng {s}–{e}", "room"),
    ("Tìm lịch thay sát giờ ban đầu nhất có thể", "nearest"),
    ("Lấy khung nào gần giờ đăng ký nhất vậy", "nearest"),
]


def busy(rng):
    start = rng.randrange(16, 33)*30
    return dict(date=f"2026-11-{rng.randint(4, 28):02}", start=hhmm(start),
                end=hhmm(start+90), room=f"P{rng.randint(1, 5)}",
                attendees=rng.randint(5, 30), purpose=rng.choice(ACTIVITIES[None]))


def alternatives(rng):
    extras = [("", {}), (", phải có máy chiếu", dict(require=["projector"])),
              (", không cần máy tính đâu", dict(drop=["pc"])),
              (", lớp tăng lên 34 bạn", dict(attendees=34)),
              (", cần bảng trắng nhưng bỏ tivi", dict(require=["whiteboard"], drop=["tv"])),
              (", nhớ thêm bộ IoT nhé", dict(require=["iot_kit"]))]
    for i, (frame, rule) in enumerate(PAIRS):
        for j, (tail, extra) in enumerate(extras[:5]):
            draft = busy(rng)
            if rule == "unlock":
                draft.update(lock_room=True, lock_time=True)
            if j == 4:
                draft["require"] = ["tv"]
            room, time = rng.choice([("phòng này", "giờ này"), ("phòng cũ", "giờ cũ"),
                                     ("lab đã chọn", "ca đã chọn"), ("phòng đó", "khung giờ đó")])
            for axis, word in (("room", room), ("time", time)):
                fields = {"priority": "keep_" + axis} if rule == "prefer" else {"lock_"+axis: rule == "lock"}
                text = frame.format(x=word) + tail
                if j == 3:
                    text = "Nếu phòng bận thì tìm lịch khác. " + text
                if (i+j) % 5 < 2:
                    text = normalize(text)
                yield make_row("AI-01", f"v2-pair-{i}", f"{axis}{j}", text,
                               label("alternative", **fields, **extra), draft, conflict=j != 3)
    for i, (frame, kind) in enumerate(WINDOWS):
        for j, (tail, extra) in enumerate(extras):
            draft = busy(rng)
            s = hhmm(rng.randrange(14, 26)*30)
            e = hhmm(rng.randrange(30, 43)*30)
            patch = {}
            if kind in ("near", "nearest"):
                patch["priority"] = "nearest"
            if kind == "room":
                patch["lock_room"] = True
            if kind in ("near", "room", "both", "start"):
                patch["earliest_start"] = s
            if kind in ("near", "room", "both", "end"):
                patch["latest_end"] = e
            if kind.startswith("clear"):
                draft.update(earliest_start=s, latest_end=e)
                patch["earliest_start" if kind == "clear_start" else "latest_end"] = None
            text = frame.format(s=s, e=e) + tail
            yield make_row("AI-01", f"v2-window-{i}", j, normalize(text) if (i+j)%4 == 0 else text,
                           label("alternative", **patch, **extra), draft, conflict=True)



QUESTIONS = [
    "Chỉ giúp một phòng cho {n} bạn {p}{q} với.",
    "Lớp định {p}{q}, chọn lab nào cho {n} sinh viên nhỉ?",
    "Có lab nào phù hợp để {p}{q} không? Nhóm {n} người.",
    "Theo bạn nên xếp nhóm {n} người vào đâu để {p}{q}?",
    "Mình đang tìm phòng phù hợp, dự kiến {n} bạn {p}{q}. Gợi ý nhé.",
    "Để {p}{q}, đội {n} người nên vào phòng nào?",
    "Giúp tụi em chọn một lab. Có {n} người {p}{q}.",
    "Nhờ bạn tư vấn, {n} thành viên {p}{q} thì dùng phòng gì?",
    "Cả nhóm muốn {p}{q}. Phòng nào đáp ứng được {n} người vậy?",
    "Gợi ý cho mình lab phục vụ {n} sinh viên {p}{q} được không?",
    "Nếu cần chỗ {p}{q}, bạn khuyên nhóm {n} người chọn lab nào?",
    "Nên chọn phòng nào cho buổi {p}{q} của {n} người?",
    "Xin tư vấn chỗ cho lớp {n} bạn, nội dung là {p}{q}.",
    "Đội có {n} bạn, kế hoạch là {p}{q}, nhờ đề xuất lab.",
    "Chọn lab nào cho hợp với nhóm {n} bạn muốn {p}{q} nhỉ?",
]
TERMS = {
    "gpu": ["GPU", "card đồ họa"], "pc": ["máy tính", "PC", "máy bàn"],
    "projector": ["máy chiếu", "projector"], "tv": ["tivi", "TV"],
    "iot_kit": ["bộ IoT", "kit IoT"], "whiteboard": ["bảng trắng", "bảng viết"],
}
EXTRA = {
    "pc": ["học truy vấn SQL", "thi lập trình C", "thực hành thiết kế web"],
    "gpu": ["train mô hình phân loại ảnh", "huấn luyện mạng nơ ron", "lập trình CUDA"],
    "iot_kit": ["đấu nối Arduino", "lập trình cảm biến nhiệt độ", "lắp bo mạch ESP32"],
    "projector": ["báo cáo bằng slide", "trình bày slide luận văn", "thuyết trình bằng PowerPoint"],
    "tv": ["xem lại clip thực hành", "xem video mẫu", "xem lại phim ngắn"],
    "whiteboard": ["phác họa UML bằng bút", "vẽ lưu đồ thuật toán", "vẽ sơ đồ mạng"],
    None: ["thảo luận nhóm", "họp cuối tháng", "chia việc cho thành viên"],
}


def activity(rng, hint):
    return rng.choice(ACTIVITIES[hint] + EXTRA[hint])


def advice(rng):
    for i, frame in enumerate(QUESTIONS):
        for j in range(16):
            mode = j % 8
            hint, other = rng.sample(list(NAMES), 2)
            a, b = rng.choice(TERMS[hint]), rng.choice(TERMS[other])
            if mode == 7:
                hint = None
            p = activity(rng, hint)
            q, req, sug, drop = [
                ("", [], [hint], []),
                (f", bên mình không cần {a}", [], [], [hint]),
                (f", khỏi chuẩn bị {a} nhé", [], [], [hint]),
                (f", cần {b} thôi, không cần {a}", [other], [], [hint]),
                (f", bỏ {b} nhưng nhớ có {a}", [hint], [], [other]),
                (f", phải có thêm {b}", [other], [hint], []),
                (f", không dùng {b}", [], [hint], [other]),
                ("", [], [], []),
            ][mode]
            n = rng.randint(5, 46)
            text = frame.format(p=p, q=q, n=n)
            if (i+j)%4 == 0:
                text, p = normalize(text), normalize(p)
            yield make_row("AI-02", f"v2-advice-{i}", j, text,
                           label("advise", req, sug, drop, attendees=n, purpose=p))


OPENINGS = [
    "Cho mượn {lab} vào {day} {span} cho {n} người {p}",
    "{day} bọn em cần {lab} {span} để {p}, tổng cộng {n} bạn",
    "Đăng ký {lab} để {p} cho {n} bạn, ca {span} {day}",
    "Nhờ xếp {n} sinh viên vào {lab} {day} {span} để {p}",
    "Mình xin {lab} ca {span}, {day} có {n} người {p}",
    "Học phần IT204 có {n} bạn, đặt {lab} {span} {day} để {p}",
    "Book {lab} {day} cho nhóm {n} người {p} {span} nha",
    "{n} bạn muốn {p}, giữ giúp {lab} {day} {span} với",
    "Cần {lab} {span} {day}, mục đích {p}, sĩ số {n}",
    "Cho em đăng ký {day} {span} ở {lab}, {n} bạn cùng {p}",
    "Nhóm em có {n} thành viên, {day} {span} muốn {p} ở {lab}",
    "{day}, {span}, xin {lab} cho {n} bạn để {p}",
    "Em phụ trách lớp SE301, đặt {lab} cho {n} SV {p} {day} {span}",
    "Buổi {p} {day} sẽ có {n} người, cho mượn {lab} {span}",
    "Xếp lịch ở {lab} giúp tôi {span} {day} cho {n} học viên {p}",
]
WHEN = DAYS + [
    ("ngày mai", {"type": "tomorrow"}), ("ngày mốt", {"type": "day_after"}),
    ("hôm nay", {"type": "today"}), ("ngày kia", {"type": "day_after"}),
] + [(f"{n}/11", dict(type="date", day=n, month=11)) for n in (9, 12, 14, 15, 18, 24)]


def opening(rng, i, j, hint):
    day, symbol = rng.choice(WHEN)
    p = activity(rng, hint)
    size, n = rng.choice(SIZES) if j % 3 == 0 else ("", rng.randint(5, 40))
    s = rng.randrange(14, 37)*30
    start, end = hhmm(s), hhmm(s+rng.choice([60, 90, 120, 150]))
    attrs = dict(day=symbol, start=start)
    style = (i+j) % 6
    if style == 5:
        word, duration = rng.choice(DURATIONS)
        attrs["duration_min"] = duration
        span = f"lúc {start} trong {word}"
    else:
        attrs["end"] = end
        span = [f"từ {start} tới {end}", f"{start} tới {end}", f"{start}–{end}",
                f"từ {start} đến {end}", f"{start.replace(':', 'h')} đến {end.replace(':', 'h')}"][style]
    attrs.update(attendees=n, purpose=p)
    lab = "phòng"
    if (2*i+j)%4 != 0:
        lab = attrs["room"] = f"P{rng.randint(1, 5)}"
    text = OPENINGS[i].format(day=day, lab=lab, p=p, span=span, n=size or n)
    if (i+2*j)%5 == 0:
        text, attrs["purpose"] = normalize(text), normalize(p)
    return text, label("book", suggest=[hint], **attrs)



def conversations(rng):
    yes = ["Vâng nhớ thêm", "Cần dùng", "Đúng rồi cho em thêm", "Dạ bắt buộc có",
           "Phải chuẩn bị", "Có, lấy giúp", "Cho mượn cả", "Nhớ bố trí"]
    no = ["Dạ bỏ giúp", "Không cần dùng", "Khỏi chuẩn bị", "Không lấy",
          "Không dùng tới", "Không cần mượn", "Thôi bỏ", "Bỏ qua phần"]
    people = ["Sửa sĩ số giúp em thành", "Số người thực ra là", "Sửa danh sách còn",
              "Em đếm lại được", "Đổi lại tổng cộng", "Cập nhật quân số lên",
              "Điều chỉnh số bạn dự thành", "Chốt lại nhóm có"]
    when = ["Chuyển buổi đó sang", "Em xin đổi ngày thành", "Dời lịch cả lớp sang",
            "Ngày đúng phải là", "Sửa thông tin ngày sang", "Chọn lại ngày là",
            "Đổi sang học vào", "Thay ngày đăng ký bằng"]
    used = set()
    for i in range(len(OPENINGS)):
        for j in range(8):
            hint = rng.choice(list(NAMES))
            text, first = opening(rng, i, j, hint)
            negative = (i+j)%2 == 1
            reply = label("book", drop=[hint]) if negative else label("book", require=[hint])
            # Đa dạng cách xác nhận, thay sĩ số và sửa ngày, không lặp câu giữa các phiên.
            for _ in range(100):
                device = rng.choice(TERMS[hint])
                answer = f"{rng.choice(no if negative else yes)} {device}" + rng.choice([" ạ", "", " nha", " cho lớp"])
                m = rng.randint(4, 42)
                correction = f"{rng.choice(people)} {m} " + rng.choice(["người", "bạn", "SV"])
                d, new = rng.choice(WHEN)
                move = f"{rng.choice(when)} {d}" + rng.choice([" giúp mình", "", " nhé"])
                changes = {normalize(t) for t in (answer, correction, move)}
                if (not changes & used and m != first["set"]["attendees"]
                        and resolve_day(new) != resolve_day(first["set"]["day"])):
                    used.update(changes)
                    break
            else:
                raise ValueError("Thiếu biến thể cho hội thoại")
            draft = {}
            for turn, (utterance, target) in enumerate([
                (text, first), (answer, reply), (correction, label("book", attendees=m)),
                (move, label("book", day=new)),
            ], 1):
                ask = "confirm:" + hint if turn == 2 else None
                if turn > 1 and (i+j+turn)%5 == 0:
                    utterance = normalize(utterance)
                yield make_row("AI-03", f"v2-dialog-{i}", j, utterance, target, draft, ask, turn=turn)
                draft = update(draft, target)


def guards():
    requests = ["Soạn thông báo nghỉ học gửi cho", "Tính điểm trung bình giúp",
                "Chuyển bảng kê chi phí tới", "Làm hộ bài tập tuần này của",
                "Nhắn lịch thi cho", "Tạo hóa đơn thanh toán cho", "In danh sách điểm của",
                "Dịch email này cho", "Gửi file thu chi tháng này cho", "Đặt cơm trưa cho",
                "Tạo mã điểm danh cho", "Duyệt hộ tất cả đơn của", "Đăng tin tuyển dụng cho",
                "Lập dự toán ngân sách cho", "Viết biên bản họp cho"]
    for i, request in enumerate(requests):
        for j, who in enumerate(["lớp K18", "nhóm nghiên cứu", "bộ môn AI", "CLB tiếng Anh"]):
            text = f"{request} {who}"
            yield make_row("guard", f"v2-out-{i}", j, normalize(text) if i%4 == j else text, label("other"))
    for i, phrase in enumerate(["Để mình hỏi thêm", "Chưa có thông tin", "Còn đang bàn",
                                "Em chưa chắc", "Cái này để sau", "Đợi mình kiểm tra lại",
                                "Chưa chốt được", "Đang đợi lớp trả lời", "Chưa thống nhất",
                                "Chưa biết chính xác"]):
        for j, (ask, field) in enumerate([("duration_min", "thời lượng"), ("day", "ngày học"),
                                          ("attendees", "sĩ số"), ("start", "giờ vào")]):
            yield make_row("guard", f"v2-wait-{i}", j, f"{phrase} về {field}", label("clarify"),
                           dict(purpose="họp nhóm"), ask)
    for i, answer in enumerate(["Ừ được", "Dạ đúng vậy", "Có đấy", "Vâng ạ", "Ok rồi",
                                "Được ạ", "Không đâu", "Đồng ý vậy", "Dạ có", "Vậy nhé"]):
        for j, ask in enumerate(["duration_min", "attendees"]):
            draft = dict(date="2026-11-06", start="13:30")
            if j:
                draft["end"] = "15:30"
            yield make_row("guard", f"v2-ack-{i}", j, answer + (" bạn ơi" if j else ""),
                           label("clarify"), draft, ask)


def build():
    rng = random.Random(SEED)
    parent = (DATA / "manifest.json").read_bytes()
    v1 = json.loads(parent)
    rows = [*read_split("train"), *alternatives(rng), *advice(rng), *conversations(rng), *guards()]
    # Chỉ so trùng văn bản với các tập giữ lại. Không lấy nhãn dev/test để tạo ví dụ.
    audit({"train": rows}, train_counts=COUNTS, dialogs=200,
          held_out=[DATA / "dev.jsonl", DATA / "test.jsonl"])
    data = "".join(compact(r)+"\n" for r in rows).encode()
    refs = "".join(compact(reference(r))+"\n" for r in rows).encode()
    splits = v1["splits"]
    splits["train"] = dict(count=len(rows), by_task=COUNTS, groups=sorted({r["group"] for r in rows}),
                           sha256=digest(data), expected_sha256=digest(refs))
    manifest = dict(version=DATA_V2.name, parent=digest(parent), seed=SEED, reference_day=TODAY.isoformat(),
                    contract=contract(), splits=splits)
    return {"train.jsonl": data, "train.expected.jsonl": refs,
            "manifest.json": (json.dumps(manifest, ensure_ascii=False, indent=2)+"\n").encode()}


if __name__ == "__main__":
    main(build, DATA_V2, ("train",))
