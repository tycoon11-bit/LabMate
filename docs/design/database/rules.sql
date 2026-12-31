-- Nạp sau khi chuyển bản sao dữ liệu. Giao dịch nghiệp vụ dùng BEGIN IMMEDIATE.
-- Quyền của người gọi, mốc hiện tại, hạn 30 ngày và audit request_id do service kiểm tra.
BEGIN IMMEDIATE;
CREATE TRIGGER validate_new_booking BEFORE INSERT ON bookings BEGIN
  SELECT RAISE(ABORT,'INVALID_STATUS') WHERE NEW.status <> 'PENDING';
  SELECT RAISE(ABORT,'FORBIDDEN') WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE id=NEW.user_id AND role IN ('STUDENT','LECTURER')
      AND status='ACTIVE' AND must_change_password=0);
  SELECT RAISE(ABORT,'ROOM_UNAVAILABLE') WHERE NOT EXISTS (
    SELECT 1 FROM rooms WHERE id=NEW.room_id AND status='ACTIVE');
  SELECT RAISE(ABORT,'EXCEEDS_CAPACITY') WHERE NEW.attendees>(SELECT capacity FROM rooms WHERE id=NEW.room_id);
  SELECT RAISE(ABORT,'MAINTENANCE') WHERE EXISTS (
    SELECT 1 FROM room_maintenance WHERE room_id=NEW.room_id AND date=NEW.date
    AND start_min<NEW.end_min AND end_min>NEW.start_min);
  SELECT RAISE(ABORT,'BOOKING_CONFLICT') WHERE EXISTS (
    SELECT 1 FROM bookings WHERE room_id=NEW.room_id AND date=NEW.date AND status='APPROVED'
    AND start_min<NEW.end_min AND end_min>NEW.start_min);
  SELECT RAISE(ABORT,'OVERLAPS_OWN_BOOKING') WHERE EXISTS (
    SELECT 1 FROM bookings WHERE user_id=NEW.user_id AND date=NEW.date AND status IN ('PENDING','APPROVED')
    AND start_min<NEW.end_min AND end_min>NEW.start_min);
  SELECT RAISE(ABORT,'DAILY_LIMIT_EXCEEDED') WHERE
    (SELECT count(*) FROM bookings WHERE user_id=NEW.user_id AND date=NEW.date AND status IN ('PENDING','APPROVED'))>=5;
END;

CREATE TRIGGER booking_created AFTER INSERT ON bookings BEGIN
  INSERT INTO booking_events(booking_id,actor_id,kind,new_status,occurred_at)
    VALUES(NEW.id,NEW.user_id,'CREATED',NEW.status,NEW.created_at);
END;
CREATE TRIGGER validate_decision BEFORE UPDATE ON bookings BEGIN
  SELECT RAISE(ABORT,'IMMUTABLE_BOOKING') WHERE OLD.id<>NEW.id OR OLD.user_id<>NEW.user_id
    OR OLD.room_id<>NEW.room_id OR OLD.date<>NEW.date OR OLD.start_min<>NEW.start_min
    OR OLD.end_min<>NEW.end_min OR OLD.attendees<>NEW.attendees OR OLD.purpose<>NEW.purpose
    OR OLD.created_at<>NEW.created_at;
  SELECT RAISE(ABORT,'INVALID_STATUS') WHERE NOT (
    (OLD.status='PENDING' AND NEW.status IN ('APPROVED','REJECTED','CANCELLED'))
    OR (OLD.status='APPROVED' AND NEW.status='CANCELLED'));
  SELECT RAISE(ABORT,'INVALID_CANCELLATION') WHERE NEW.status='CANCELLED' AND
    (NEW.cancelled_at IS NULL OR NEW.decided_by IS NOT OLD.decided_by OR NEW.decided_at IS NOT OLD.decided_at);
  SELECT RAISE(ABORT,'FORBIDDEN') WHERE NEW.status IN ('APPROVED','REJECTED') AND NOT EXISTS
    (SELECT 1 FROM users WHERE id=NEW.decided_by AND role='MANAGER' AND status='ACTIVE' AND must_change_password=0);
  SELECT RAISE(ABORT,'ROOM_UNAVAILABLE') WHERE NEW.status='APPROVED' AND NOT EXISTS
    (SELECT 1 FROM rooms WHERE id=NEW.room_id AND capacity>=NEW.attendees AND status='ACTIVE');
  SELECT RAISE(ABORT,'MAINTENANCE') WHERE NEW.status='APPROVED' AND EXISTS
    (SELECT 1 FROM room_maintenance WHERE room_id=NEW.room_id AND date=NEW.date
     AND start_min<NEW.end_min AND end_min>NEW.start_min);
  SELECT RAISE(ABORT,'BOOKING_CONFLICT') WHERE NEW.status='APPROVED' AND EXISTS
    (SELECT 1 FROM bookings WHERE room_id=NEW.room_id AND date=NEW.date AND status='APPROVED' AND id<>NEW.id
     AND start_min<NEW.end_min AND end_min>NEW.start_min);
END;

CREATE TRIGGER booking_decided AFTER UPDATE OF status ON bookings BEGIN
  INSERT INTO booking_events(booking_id,actor_id,kind,old_status,new_status,reason,occurred_at)
    VALUES(NEW.id,CASE WHEN NEW.status='CANCELLED' THEN NEW.user_id ELSE NEW.decided_by END,
      NEW.status,OLD.status,NEW.status,NEW.reason,coalesce(NEW.cancelled_at,NEW.decided_at));
  INSERT INTO notifications(event_id,user_id)
    SELECT last_insert_rowid(),NEW.user_id WHERE NEW.status IN ('APPROVED','REJECTED');
  UPDATE bookings SET status='REJECTED',decided_by=NEW.decided_by,decided_at=NEW.decided_at,
    reason=CASE WHEN (SELECT role FROM users WHERE id=NEW.user_id)='LECTURER'
                 AND (SELECT role FROM users WHERE id=bookings.user_id)='STUDENT'
                THEN 'Ưu tiên lịch giảng dạy' ELSE 'Trùng lịch đã duyệt' END
    WHERE NEW.status='APPROVED' AND room_id=NEW.room_id AND date=NEW.date AND status='PENDING'
      AND start_min<NEW.end_min AND end_min>NEW.start_min;
END;

CREATE TRIGGER maintenance_guard BEFORE INSERT ON room_maintenance BEGIN
  SELECT RAISE(ABORT,'FORBIDDEN') WHERE NOT EXISTS
    (SELECT 1 FROM users WHERE id=NEW.created_by AND role='MANAGER' AND status='ACTIVE' AND must_change_password=0);
  SELECT RAISE(ABORT,'MAINTENANCE') WHERE EXISTS (
    SELECT 1 FROM room_maintenance WHERE room_id=NEW.room_id AND date=NEW.date
      AND start_min<NEW.end_min AND end_min>NEW.start_min);
  SELECT RAISE(ABORT,'BOOKING_CONFLICT') WHERE EXISTS (
    SELECT 1 FROM bookings WHERE room_id=NEW.room_id AND date=NEW.date AND status IN ('PENDING','APPROVED')
      AND start_min<NEW.end_min AND end_min>NEW.start_min);
END;
CREATE TRIGGER maintenance_no_edit BEFORE UPDATE ON room_maintenance BEGIN
  SELECT RAISE(ABORT,'RECREATE_MAINTENANCE');
END;
CREATE TRIGGER room_change_guard BEFORE UPDATE OF capacity,status ON rooms BEGIN
  SELECT RAISE(ABORT,'FUTURE_BOOKINGS') WHERE EXISTS (
    SELECT 1 FROM bookings WHERE room_id=OLD.id AND status IN ('PENDING','APPROVED')
    AND (date>date('now','+7 hours') OR (date=date('now','+7 hours') AND
      end_min > 60*CAST(strftime('%H','now','+7 hours') AS INTEGER)+CAST(strftime('%M','now','+7 hours') AS INTEGER)))
    AND (NEW.status='INACTIVE' OR attendees>NEW.capacity));
END;
CREATE TRIGGER revoke_after_access_change AFTER UPDATE OF status,role,password_hash ON users
WHEN NEW.status<>OLD.status OR NEW.role<>OLD.role OR NEW.password_hash<>OLD.password_hash BEGIN
  DELETE FROM sessions WHERE user_id=NEW.id;
  DELETE FROM password_reset_tokens WHERE user_id=NEW.id;
END;
CREATE TRIGGER audit_no_edit BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(ABORT,'IMMUTABLE_AUDIT'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(ABORT,'IMMUTABLE_AUDIT'); END;
CREATE TRIGGER events_no_edit BEFORE UPDATE ON booking_events BEGIN SELECT RAISE(ABORT,'IMMUTABLE_EVENT'); END;
CREATE TRIGGER events_no_delete BEFORE DELETE ON booking_events BEGIN SELECT RAISE(ABORT,'IMMUTABLE_EVENT'); END;
INSERT INTO schema_migrations(version) VALUES(2);
COMMIT;
