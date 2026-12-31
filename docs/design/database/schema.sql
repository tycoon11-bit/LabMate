-- LabMate v2 | SQLite 3.53 | Chỉ tạo trên database mới, rồi nạp rules.sql.
-- Các mốc *_at là UTC ISO-8601, ngày và phút đặt là giờ Việt Nam.
PRAGMA foreign_keys = ON;
PRAGMA recursive_triggers = ON;
BEGIN IMMEDIATE;

CREATE TABLE schema_migrations (
  version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

-- 01. Danh tính và quyền. Mỗi tài khoản có đúng một vai trò.
CREATE TABLE roles (
  code TEXT PRIMARY KEY CHECK(code IN ('STUDENT','LECTURER','MANAGER','ADMIN')),
  name TEXT NOT NULL UNIQUE
) STRICT;
CREATE TABLE permissions (code TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL) STRICT;
CREATE TABLE role_permissions (
  role_code TEXT NOT NULL REFERENCES roles(code),
  permission_code TEXT NOT NULL REFERENCES permissions(code),
  PRIMARY KEY(role_code, permission_code)
) STRICT;
INSERT INTO roles VALUES ('STUDENT','Sinh viên'),('LECTURER','Giảng viên'),('MANAGER','Quản lý lab'),('ADMIN','Quản trị hệ thống');
INSERT INTO permissions VALUES
 ('schedule.read','Xem lịch phòng'),('booking.own','Đặt, xem và hủy đơn cá nhân'),
 ('booking.decide','Xét duyệt và tra lịch sử'),('room.manage','Quản lý phòng'),
 ('stats.read','Xem thống kê'),('user.manage','Quản lý tài khoản và quyền'),
 ('audit.read','Xem nhật ký'),('model.manage','Quản lý phiên bản AI');
INSERT INTO role_permissions VALUES
 ('STUDENT','schedule.read'),('LECTURER','schedule.read'),('MANAGER','schedule.read'),
 ('STUDENT','booking.own'),('LECTURER','booking.own'),('MANAGER','booking.decide'),
 ('MANAGER','room.manage'),('MANAGER','stats.read'),('ADMIN','user.manage'),
 ('ADMIN','audit.read'),('ADMIN','model.manage');

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT COLLATE NOCASE UNIQUE NOT NULL CHECK(length(username) BETWEEN 3 AND 100 AND instr(username,'@')=0),
  full_name TEXT NOT NULL CHECK(length(trim(full_name)) > 0),
  email TEXT COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL REFERENCES roles(code),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','LOCKED')),
  must_change_password INTEGER NOT NULL DEFAULT 1 CHECK(must_change_password IN (0,1))
) STRICT;
CREATE INDEX users_role ON users(role,status);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, expires_at TEXT NOT NULL,
  CHECK(created_at <= last_seen_at AND last_seen_at < expires_at)
) STRICT;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE password_reset_tokens (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  issued_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT,
  CHECK(issued_at < expires_at AND (used_at IS NULL OR (used_at >= issued_at AND used_at < expires_at)))
) STRICT;
CREATE INDEX reset_user ON password_reset_tokens(user_id,expires_at);
CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  account_key TEXT NOT NULL, network_key TEXT NOT NULL,
  succeeded INTEGER NOT NULL CHECK(succeeded IN (0,1)), attempted_at TEXT NOT NULL
) STRICT;
CREATE INDEX attempts_account ON login_attempts(account_key,attempted_at);
CREATE INDEX attempts_network ON login_attempts(network_key,attempted_at);

-- 02. Danh mục phòng, thiết bị và các khoảng khóa.
CREATE TABLE rooms (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL CHECK(length(trim(name))>0), capacity INTEGER NOT NULL CHECK(capacity>0),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE'))
) STRICT;
CREATE TABLE equipment (code TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE) STRICT;
INSERT INTO equipment VALUES ('pc','Máy tính'),('gpu','GPU'),('projector','Máy chiếu'),
 ('iot_kit','Bộ IoT'),('tv','Tivi'),('whiteboard','Bảng trắng');
CREATE TABLE room_equipment (
  room_id INTEGER NOT NULL REFERENCES rooms(id), equipment_code TEXT NOT NULL REFERENCES equipment(code),
  PRIMARY KEY(room_id,equipment_code)
) STRICT;
CREATE INDEX equipment_lookup ON room_equipment(equipment_code,room_id);
CREATE TABLE room_maintenance (
  id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id),
  date TEXT NOT NULL CHECK(date(date,'+0 days') IS date AND length(date)=10),
  start_min INTEGER NOT NULL, end_min INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 5 AND 200),
  created_by INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
  CHECK(start_min>=420 AND end_min<=1260 AND start_min<end_min AND start_min%30=0 AND end_min%30=0)
) STRICT;
CREATE INDEX maintenance_slot ON room_maintenance(room_id,date,start_min,end_min);

-- 03. Lịch và quyết định. Hủy sau duyệt vẫn giữ người và thời điểm duyệt.
CREATE TABLE bookings (
  id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL CHECK(date(date,'+0 days') IS date AND length(date)=10),
  start_min INTEGER NOT NULL, end_min INTEGER NOT NULL,
  attendees INTEGER NOT NULL CHECK(attendees BETWEEN 1 AND 200),
  purpose TEXT NOT NULL CHECK(length(trim(purpose)) BETWEEN 3 AND 200),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  reason TEXT, created_at TEXT NOT NULL,
  decided_by INTEGER REFERENCES users(id), decided_at TEXT, cancelled_at TEXT,
  CHECK(start_min>=420 AND end_min<=1260 AND start_min%30=0 AND end_min%30=0 AND end_min-start_min BETWEEN 30 AND 180),
  CHECK((decided_by IS NULL)=(decided_at IS NULL)),
  CHECK((status='PENDING' AND decided_by IS NULL) OR
        (status IN ('APPROVED','REJECTED') AND decided_by IS NOT NULL) OR status='CANCELLED'),
  CHECK((status='REJECTED' AND reason IS NOT NULL AND length(trim(reason)) BETWEEN 5 AND 200)
        OR (status<>'REJECTED' AND reason IS NULL)),
  CHECK(cancelled_at IS NULL OR status='CANCELLED')
) STRICT;
CREATE INDEX bookings_slot ON bookings(room_id,date,status,start_min,end_min);
CREATE INDEX bookings_owner_day ON bookings(user_id,date,status);
CREATE INDEX bookings_queue ON bookings(status,created_at DESC,id DESC);
CREATE INDEX bookings_calendar ON bookings(date,status,room_id,start_min);

CREATE TABLE booking_events (
  id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id),
  actor_id INTEGER REFERENCES users(id), kind TEXT NOT NULL CHECK(kind IN ('IMPORTED','CREATED','APPROVED','REJECTED','CANCELLED')),
  old_status TEXT, new_status TEXT NOT NULL CHECK(new_status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  reason TEXT, occurred_at TEXT NOT NULL
) STRICT;
CREATE INDEX events_booking ON booking_events(booking_id,id);
CREATE TABLE notifications (
  id INTEGER PRIMARY KEY, event_id INTEGER NOT NULL REFERENCES booking_events(id),
  user_id INTEGER NOT NULL REFERENCES users(id), read_at TEXT, UNIQUE(event_id,user_id)
) STRICT;
CREATE INDEX inbox ON notifications(user_id,read_at,id DESC);
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY, actor_id INTEGER REFERENCES users(id),
  request_id TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
  old_status TEXT, new_status TEXT, occurred_at TEXT NOT NULL
) STRICT;
CREATE INDEX audit_object ON audit_logs(entity_type,entity_id,occurred_at);
CREATE INDEX audit_trace ON audit_logs(request_id);

-- 04. Truy vết phiên bản AI mà không lưu câu hội thoại thô.
CREATE TABLE ai_model_versions (
  id INTEGER PRIMARY KEY, version TEXT NOT NULL UNIQUE, base_revision TEXT NOT NULL,
  adapter_sha256 TEXT NOT NULL CHECK(length(adapter_sha256)=64),
  manifest_sha256 TEXT NOT NULL CHECK(length(manifest_sha256)=64),
  status TEXT NOT NULL CHECK(status IN ('CANDIDATE','ACTIVE','RETIRED')), created_at TEXT NOT NULL
) STRICT;
CREATE UNIQUE INDEX one_active_model ON ai_model_versions(status) WHERE status='ACTIVE';
CREATE TABLE ai_conversations (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL CHECK(expires_at>created_at)
) STRICT;
CREATE INDEX conversations_expiry ON ai_conversations(expires_at);
CREATE TABLE ai_turns (
  id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  turn_no INTEGER NOT NULL CHECK(turn_no>0), model_id INTEGER REFERENCES ai_model_versions(id),
  source TEXT NOT NULL CHECK(source IN ('MODEL','REGEX','FORM')),
  intent TEXT NOT NULL CHECK(intent IN ('book','advise','alternative','clarify','other')),
  latency_ms INTEGER NOT NULL CHECK(latency_ms>=0), created_at TEXT NOT NULL,
  UNIQUE(conversation_id,turn_no), CHECK((source='MODEL')=(model_id IS NOT NULL))
) STRICT;
CREATE TABLE ai_feedback (
  turn_id INTEGER PRIMARY KEY REFERENCES ai_turns(id) ON DELETE CASCADE,
  helpful INTEGER NOT NULL CHECK(helpful IN (0,1)), created_at TEXT NOT NULL
) STRICT;
INSERT INTO schema_migrations(version) VALUES(1);
COMMIT;
