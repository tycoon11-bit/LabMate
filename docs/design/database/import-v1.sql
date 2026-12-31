-- DB đích trống đã có schema.sql. "legacy" là bản sao chỉ đọc V1 do công cụ triển khai gắn.
-- Chạy trước rules.sql, trong một giao dịch. Khi lỗi phải rollback và bỏ bản đích thử.
BEGIN IMMEDIATE;
INSERT INTO users(id,username,password_hash,full_name,role,email,must_change_password)
 SELECT id,username,password_hash,full_name,role,email,must_change_password FROM legacy.users;
INSERT INTO rooms(id,code,name,capacity) SELECT id,code,name,capacity FROM legacy.rooms;
INSERT INTO room_equipment(room_id,equipment_code)
 SELECT r.id, e.value FROM legacy.rooms r, json_each(r.equipment) e;
INSERT INTO bookings(id,room_id,user_id,date,start_min,end_min,attendees,purpose,status,reason,created_at,decided_by,decided_at)
 SELECT id,room_id,user_id,date,start_min,end_min,attendees,purpose,status,reason,created_at,decided_by,decided_at FROM legacy.bookings;

-- Dừng nếu có thiết bị sai cấu trúc, hai lịch đã duyệt trùng, xung đột của cùng người,
-- vượt sức chứa hoặc quá 5 lượt còn hiệu lực. Kiểm tra lịch cũ trước khi gắn trigger.
CREATE TEMP TABLE validate_import (ok INTEGER NOT NULL CHECK(ok=1));
INSERT INTO validate_import VALUES (
  NOT EXISTS (SELECT 1 FROM legacy.rooms WHERE json_type(equipment)<>'array')
  AND NOT EXISTS (SELECT 1 FROM bookings a JOIN bookings b ON a.id<b.id AND a.date=b.date
    AND a.start_min<b.end_min AND a.end_min>b.start_min
    WHERE (a.room_id=b.room_id AND a.status IN ('PENDING','APPROVED') AND b.status IN ('PENDING','APPROVED')
      AND (a.status='APPROVED' OR b.status='APPROVED')) OR
    (a.user_id=b.user_id AND a.status IN ('PENDING','APPROVED') AND b.status IN ('PENDING','APPROVED')))
  AND NOT EXISTS (SELECT 1 FROM bookings b JOIN rooms r ON r.id=b.room_id
    WHERE b.status IN ('PENDING','APPROVED') AND b.attendees>r.capacity)
  AND NOT EXISTS (SELECT 1 FROM bookings WHERE status IN ('PENDING','APPROVED')
    GROUP BY user_id,date HAVING count(*)>5)
);
DROP TABLE validate_import;
-- Một mốc nhập cho mỗi đơn. Không bịa thời điểm hủy, không gửi lại thông báo, không mang phiên cũ sang.
INSERT INTO booking_events(booking_id,kind,new_status,occurred_at)
 SELECT id,'IMPORTED',status,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM bookings;
COMMIT;
