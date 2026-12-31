// Tổng quan cho SV, GV: tổng hợp từ FR-02 (lịch phòng hôm nay) và FR-04 (yêu cầu của tôi). Chỉ hiển thị, không thêm nghiệp vụ.
import { useCallback, useEffect, useState } from 'react';
import { Card, Button, Tag, Empty, Alert, Skeleton } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { STATUS, fmtDate } from '../format.js';

const POLL_MS = 15000;
const OPEN = 7 * 60;
const CLOSE = 21 * 60;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const endOf = (b) => dayjs(`${b.date}T${b.end}`);
const startOf = (b) => dayjs(`${b.date}T${b.start}`);
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const greeting = () => {
  const h = dayjs().hour();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

// Phòng lúc này: đang dùng (lịch đã duyệt phủ giờ hiện tại) / trống tới lịch kế tiếp
function roomNow(room, nowMin) {
  if (nowMin < OPEN || nowMin >= CLOSE) return { state: 'closed', text: 'Ngoài giờ mở cửa (07:00 – 21:00)' };
  const approved = room.bookings.filter((b) => b.status === 'APPROVED');
  const busy = approved.find((b) => toMin(b.start) <= nowMin && toMin(b.end) > nowMin);
  if (busy) return { state: 'busy', text: `Đang dùng đến ${busy.end}` };
  const next = approved.filter((b) => toMin(b.start) > nowMin).sort((a, b) => toMin(a.start) - toMin(b.start))[0];
  return { state: 'free', text: next ? `Trống đến ${next.start}` : 'Trống đến hết ngày' };
}

export default function DashboardPage({ user, reloadKey = 0, onBook, onNavigate }) {
  const [mine, setMine] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async (background = false) => {
    setError(null);
    try {
      const [m, r] = await Promise.all([api('/bookings/mine', { background }), api('/rooms', { background, query: { date: dayjs().format('YYYY-MM-DD') } })]);
      setMine(m.bookings);
      setRooms(r.rooms);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  useEffect(() => {
    const t = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const now = dayjs();
  const nowMin = now.hour() * 60 + now.minute();
  const active = (mine || []).filter((b) => ['PENDING', 'APPROVED'].includes(b.status) && endOf(b).isAfter(now));
  const upcoming = [...active].sort((a, b) => startOf(a).valueOf() - startOf(b).valueOf());
  const week = upcoming.filter((b) => startOf(b).isBefore(now.add(7, 'day')));
  const decisions = (mine || [])
    .filter((b) => b.decidedAt && ['APPROVED', 'REJECTED'].includes(b.status))
    .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))
    .slice(0, 4);
  const next = upcoming[0];

  const stats = [
    { label: 'Đang chờ duyệt', value: active.filter((b) => b.status === 'PENDING').length, tone: 'orange', go: 'mine' },
    { label: 'Đã duyệt, sắp tới', value: active.filter((b) => b.status === 'APPROVED').length, tone: 'green', go: 'mine' },
    { label: 'Lịch trong 7 ngày', value: week.length, tone: 'blue', go: 'mine' },
    { label: 'Bị từ chối', value: (mine || []).filter((b) => b.status === 'REJECTED').length, tone: 'red', go: 'mine' },
  ];

  return (
    <div className="dash">
      {/* Lời chào + hành động chính */}
      <section className="dash-hero">
        <div>
          <p className="dash-hero-eyebrow">
            {WEEKDAY[now.day()]}, {now.format('DD/MM/YYYY')}
          </p>
          <h1 className="dash-hero-title">
            {greeting()}, {user.fullName.split(' ').slice(-1)[0]}
          </h1>
          <p className="dash-hero-desc">
            {next
              ? `Lịch gần nhất: ${next.room.code} · ${next.start}-${next.end} ${fmtDate(next.date)} (${STATUS[next.status].label.toLowerCase()})`
              : 'Bạn chưa có lịch nào sắp tới. Đặt phòng chỉ mất vài giây.'}
          </p>
        </div>
        <div className="dash-hero-actions">
          <Button type="primary" size="large" onClick={() => onBook({ date: dayjs().add(1, 'day').format('YYYY-MM-DD') })}>
            Đặt phòng
          </Button>
          <Button size="large" className="btn-on-dark" onClick={() => onNavigate('schedule')}>
            ✨ Đặt nhanh bằng câu
          </Button>
        </div>
      </section>

      {error && <Alert type="error" showIcon title={error} action={<Button onClick={load}>Thử lại</Button>} />}

      {/* Số liệu */}
      <div className="stat-grid">
        {stats.map((s) => (
          <button key={s.label} type="button" className={`stat-card stat-${s.tone}`} onClick={() => onNavigate(s.go)}>
            <span className="stat-value">{mine ? s.value : '–'}</span>
            <span className="stat-label">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="dash-grid">
        {/* Lịch sắp tới */}
        <Card title="Lịch sắp tới" extra={<Button type="link" onClick={() => onNavigate('mine')}>Xem tất cả</Button>}>
          {!mine ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : upcoming.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lịch sắp tới">
              <Button type="primary" onClick={() => onNavigate('schedule')}>
                Xem phòng trống
              </Button>
            </Empty>
          ) : (
            <div className="up-list">
              {upcoming.slice(0, 5).map((b) => (
                <div key={b.id} className="up-item">
                  <div className="date-tile">
                    <span className="date-tile-dow">{WEEKDAY[dayjs(b.date).day()]}</span>
                    <span className="date-tile-day">{b.date.slice(8, 10)}</span>
                    <span className="date-tile-mon">Th{Number(b.date.slice(5, 7))}</span>
                  </div>
                  <div className="up-body">
                    <div className="up-title">
                      {b.room.code} · {b.room.name}
                    </div>
                    <div className="up-sub">
                      {b.start} – {b.end} · {b.attendees} người · {b.purpose}
                    </div>
                  </div>
                  <Tag color={STATUS[b.status].color}>{STATUS[b.status].label}</Tag>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="dash-side">
          {/* Phòng lúc này */}
          <Card title={`Phòng lúc này · ${now.format('HH:mm')}`} extra={<Button type="link" onClick={() => onNavigate('schedule')}>Lịch phòng</Button>}>
            {!rooms ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : (
              <div className="room-now">
                {rooms.map((r) => {
                  const s = roomNow(r, nowMin);
                  return (
                    <div key={r.id} className="room-now-row">
                      <span className={`dot dot-${s.state}`} />
                      <div className="room-now-body">
                        <b>{r.code}</b> · {r.name} <span className="muted">({r.capacity} chỗ)</span>
                        <div className="muted small">{s.text}</div>
                      </div>
                      {s.state === 'free' && (
                        <Button size="small" onClick={() => onBook({ roomId: r.id, date: now.format('YYYY-MM-DD') })}>
                          Đặt
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Quyết định gần đây */}
          <Card title="Quyết định gần đây">
            {!mine ? (
              <Skeleton active paragraph={{ rows: 3 }} />
            ) : decisions.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có quyết định nào" />
            ) : (
              <div className="decision-list">
                {decisions.map((b) => (
                  <div key={b.id} className="decision">
                    <Tag color={STATUS[b.status].color}>{STATUS[b.status].label}</Tag>
                    <div>
                      <div>
                        {b.room.code} {b.start}-{b.end} · {fmtDate(b.date)}
                      </div>
                      <div className="muted small">
                        {b.decider?.fullName} · {dayjs(b.decidedAt).format('HH:mm DD/MM')}
                      </div>
                      {b.reason && <div className={b.status === 'REJECTED' ? 'reason-bad small' : 'muted small'}>Lý do: {b.reason}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
