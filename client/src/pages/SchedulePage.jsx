// FR-02 (lịch phòng theo ngày) + FR-03 (form đặt) + FR-06/07 (SmartBookingBox)
import { useCallback, useEffect, useState } from 'react';
import { Card, DatePicker, Button, Space, Tag, Tooltip, Alert, Spin, Empty, Typography } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { EQUIPMENT, STATUS } from '../format.js';

const OPEN = 7 * 60;
const CLOSE = 21 * 60;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const pct = (min) => `${((min - OPEN) / (CLOSE - OPEN)) * 100}%`;
const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i);

// Dòng thời gian 07:00-21:00 của 1 phòng
function Timeline({ bookings }) {
  return (
    <div style={{ position: 'relative', height: 34, background: '#F5F5F7', borderRadius: 6, overflow: 'hidden' }}>
      {HOURS.map((h) => (
        <div key={h} style={{ position: 'absolute', left: pct(h * 60), top: 0, bottom: 0, borderLeft: '1px dashed #E5E5EA' }} />
      ))}
      {bookings.map((b, index) => {
        const s = toMin(b.start);
        const e = toMin(b.end);
        const approved = b.status === 'APPROVED';
        const time = `${b.start}-${b.end}`;
        const title = [time, STATUS[b.status].label, b.user?.fullName, b.purpose].filter(Boolean).join(' · ');
        return (
          <Tooltip key={b.id ?? `${time}-${index}`} title={title}>
            <div
              aria-label={title}
              tabIndex={0}
              style={{
                position: 'absolute',
                left: pct(s),
                width: `calc(${pct(e)} - ${pct(s)})`,
                top: approved ? 3 : 18,
                height: approved ? 28 : 13,
                background: approved ? '#34C759' : '#FF9F0A',
                opacity: approved ? 0.9 : 0.75,
                borderRadius: 4,
                color: '#fff',
                fontSize: 11,
                padding: '0 4px',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                cursor: 'default',
              }}
            >
              {approved ? [time, b.user?.fullName].filter(Boolean).join(' ') : ''}
            </div>
          </Tooltip>
        );
      })}
    </div>
  );
}

export default function SchedulePage({ user, onBook, reloadKey = 0, extra }) {
  const [date, setDate] = useState(dayjs());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const canBook = user.role !== 'MANAGER';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api('/rooms', { query: { date: date.format('YYYY-MM-DD') } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      {extra}
      <Card
        title="Lịch theo ngày"
        extra={
          <Space wrap>
            <Button onClick={() => setDate(date.subtract(1, 'day'))}>‹</Button>
            <DatePicker value={date} onChange={(d) => d && setDate(d)} format="DD/MM/YYYY" allowClear={false} />
            <Button onClick={() => setDate(date.add(1, 'day'))}>›</Button>
            <Button onClick={() => setDate(dayjs())}>Hôm nay</Button>
          </Space>
        }
      >
        <Space style={{ marginBottom: 12 }}>
          <Tag color="green">Đã duyệt</Tag>
          <Tag color="gold">Chờ duyệt</Tag>
          <Typography.Text type="secondary">Giờ mở cửa 07:00-21:00</Typography.Text>
        </Space>
        {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 12 }} action={<Button onClick={load}>Thử lại</Button>} />}
        <Spin spinning={loading}>
          {!data && !error ? (
            <div style={{ height: 120 }} />
          ) : data?.rooms.length === 0 ? (
            <Empty description="Chưa có phòng" />
          ) : (
            data && (
              <div style={{ overflowX: 'auto' }}>
                <div style={{ minWidth: 720 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '230px 1fr 90px', gap: 12, marginBottom: 4 }}>
                    <div />
                    <div style={{ position: 'relative', height: 16, fontSize: 11, color: '#888' }}>
                      {HOURS.map((h) => (
                        <span key={h} style={{ position: 'absolute', left: pct(h * 60), transform: 'translateX(-50%)' }}>
                          {h}h
                        </span>
                      ))}
                    </div>
                    <div />
                  </div>
                  {data.rooms.map((r) => (
                    <div
                      key={r.id}
                      style={{ display: 'grid', gridTemplateColumns: '230px 1fr 90px', gap: 12, alignItems: 'center', padding: '8px 0', borderTop: "1px solid #EFEFF4" }}
                    >
                      <div>
                        <b>{r.code}</b> · {r.name}
                        <div style={{ fontSize: 12, color: '#666' }}>
                          {r.capacity} chỗ · {r.equipment.map((e) => EQUIPMENT[e]).join(', ')}
                        </div>
                      </div>
                      <Timeline bookings={r.bookings} />
                      <div>
                        {canBook && (
                          <Button size="small" type="primary" ghost onClick={() => onBook?.({ roomId: r.id, date: date.format('YYYY-MM-DD') })}>
                            Đặt
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </Spin>
      </Card>
    </Space>
  );
}
