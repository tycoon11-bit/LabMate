// FR-07 (wow): đặt nhanh bằng câu tự nhiên → gợi ý phòng (FR-06) → mở form FR-03 điền sẵn
import { useState } from 'react';
import { Card, Input, Tag, Space, Alert, Button, Typography } from 'antd';
import { api } from '../api.js';
import { EQUIPMENT, fmtDate } from '../format.js';

const EXAMPLES = ['Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu', 'Ngày mai chiều 2h 10 người cần tivi', 'Thứ 6 từ 13h đến 16h, 25 sinh viên, cần GPU'];
const FIELD = { date: 'ngày', start: 'giờ bắt đầu', end: 'giờ kết thúc', attendees: 'sĩ số' };

export default function SmartBookingBox({ onPick }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const run = async (value) => {
    const t = (value ?? text).trim();
    setText(t);
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api('/nlp/parse', { method: 'POST', body: { text: t } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const p = result?.parsed;
  const nothing = result && result.missing.length === 4;

  return (
    <Card title="✨ Đặt nhanh bằng câu tự nhiên">
      <Input.Search
        placeholder='VD: "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu"'
        enterButton="Phân tích"
        size="large"
        value={text}
        maxLength={200}
        loading={loading}
        onChange={(e) => setText(e.target.value)}
        onSearch={(v) => run(v)}
      />
      <Space wrap style={{ marginTop: 8 }}>
        <Typography.Text type="secondary">Thử:</Typography.Text>
        {EXAMPLES.map((ex) => (
          <Tag key={ex} style={{ cursor: 'pointer' }} onClick={() => run(ex)}>
            {ex}
          </Tag>
        ))}
      </Space>

      {error && <Alert type="error" showIcon title={error} style={{ marginTop: 12 }} />}

      {result && nothing && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          title="Chưa hiểu yêu cầu. Ví dụ: Thứ 5 tuần sau 8h-10h, 30 người, cần máy chiếu"
        />
      )}

      {result && !nothing && (
        <div style={{ marginTop: 12 }}>
          <Space wrap>
            <span>Hệ thống hiểu:</span>
            {p.date && <Tag color="blue">📅 {fmtDate(p.date)}</Tag>}
            {p.start && <Tag color="blue">🕗 {p.start}{p.end ? `-${p.end}` : ''}</Tag>}
            {p.attendees && <Tag color="blue">👥 {p.attendees} người</Tag>}
            {p.equipment.map((e) => (
              <Tag key={e} color="cyan">
                {EQUIPMENT[e]}
              </Tag>
            ))}
          </Space>
          {result.missing.length > 0 && (
            <Alert
              type="info"
              showIcon
              style={{ marginTop: 8 }}
              title={`Còn thiếu: ${result.missing.map((k) => FIELD[k]).join(', ')}. Bổ sung vào câu hoặc chọn "Đặt" trên lịch để nhập tay.`}
            />
          )}
          {result.missing.length === 0 && (
            <div style={{ marginTop: 8, border: '1px solid #f0f0f0', borderRadius: 8 }}>
              <div style={{ padding: '8px 12px', borderBottom: '1px solid #f0f0f0' }}>
                <b>Phòng phù hợp (vừa sức chứa nhất trước)</b>
              </div>
              {result.suggestions.length === 0 && (
                <div style={{ padding: 12, color: '#888' }}>Không có phòng phù hợp, hãy thử khung giờ khác.</div>
              )}
              {result.suggestions.map((r, i) => (
                <div
                  key={r.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '8px 12px', borderTop: i ? '1px solid #f0f0f0' : 0 }}
                >
                  <Space wrap>
                    {i === 0 && <Tag color="green">Phù hợp nhất</Tag>}
                    <b>
                      {r.code} · {r.name}
                    </b>
                    <span>{r.capacity} chỗ</span>
                    <span style={{ color: '#666' }}>{r.equipment.map((e) => EQUIPMENT[e]).join(', ')}</span>
                    {r.pendingOverlapCount > 0 && <Tag color="orange">{r.pendingOverlapCount} yêu cầu chờ cùng giờ</Tag>}
                  </Space>
                  <Button
                    type={i === 0 ? 'primary' : 'default'}
                    onClick={() => onPick({ roomId: r.id, date: p.date, start: p.start, end: p.end, attendees: p.attendees })}
                  >
                    Chọn {r.code}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
