// FR-03: form gửi yêu cầu đặt phòng (lỗi hiển thị đúng message từ server) + FR-06 gợi ý phòng
import { useEffect, useRef, useState } from 'react';
import { Modal, Form, Select, DatePicker, InputNumber, Input, Alert, Space, Button, Tag, Typography, App as AntApp } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { EQUIPMENT } from '../format.js';

// 07:00 → 21:00, bước 30 phút (BR-01)
const SLOTS = Array.from({ length: 29 }, (_, i) => {
  const m = 7 * 60 + i * 30;
  const v = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return { value: v, label: v };
});
const SLOT_FIELDS = ['date', 'start', 'end', 'attendees'];

export default function BookingModal({ open, initial, onClose, onDone }) {
  const [form] = Form.useForm();
  const roomId = Form.useWatch('roomId', form);
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [equipment, setEquipment] = useState([]);
  const [suggestions, setSuggestions] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState(null);
  const errorRef = useRef(null);
  const { message } = AntApp.useApp();

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuggestions(null);
    setSuggestError(null);
    setEquipment([]);
    form.resetFields();
    form.setFieldsValue({
      start: '08:00',
      end: '10:00',
      ...initial,
      date: initial?.date ? dayjs(initial.date) : dayjs().add(1, 'day'),
    });
    api('/rooms')
      .then((d) => setRooms(d.rooms))
      .catch((e) => setError(e.message));
  }, [open, initial, form]);

  // FR-06: cần đủ ngày, giờ, sĩ số; lỗi hiện ngay cạnh nút
  const suggest = async () => {
    setSuggestError(null);
    try {
      await form.validateFields(SLOT_FIELDS);
    } catch {
      setSuggestError('Nhập ngày, giờ và sĩ số trước khi gợi ý phòng.');
      return;
    }
    const v = form.getFieldsValue();
    setSuggesting(true);
    try {
      const d = await api('/suggestions', {
        query: { date: v.date.format('YYYY-MM-DD'), start: v.start, end: v.end, attendees: v.attendees, equipment: equipment.join(',') },
      });
      setSuggestions(d.rooms);
      if (d.rooms[0]) form.setFieldsValue({ roomId: d.rooms[0].id });
    } catch (e) {
      setSuggestions(null);
      setSuggestError(e.message);
    } finally {
      setSuggesting(false);
    }
  };

  const submit = async () => {
    const v = await form.validateFields();
    setLoading(true);
    setError(null);
    try {
      const d = await api('/bookings', {
        method: 'POST',
        body: { ...v, date: v.date.format('YYYY-MM-DD') },
      });
      message.success(`Đã gửi yêu cầu ${d.booking.room.code} ${d.booking.start}-${d.booking.end}, chờ quản lý duyệt.`);
      if (d.pendingOverlapCount > 0) message.warning(`Đang có ${d.pendingOverlapCount} yêu cầu chờ cùng khung giờ.`); // BR-05
      onDone?.(d.booking);
    } catch (e) {
      setError(e.message);
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Gửi yêu cầu đặt phòng" open={open} onCancel={onClose} onOk={submit} okText="Gửi yêu cầu" cancelText="Đóng" confirmLoading={loading} destroyOnHidden width={560}>
      <div ref={errorRef}>{error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}</div>
      <Form
        form={form}
        layout="vertical"
        onValuesChange={(changed) => {
          // Đổi ngày/giờ/sĩ số thì gợi ý cũ không còn đúng
          if (SLOT_FIELDS.some((k) => k in changed)) setSuggestions(null);
        }}
      >
        <Form.Item name="date" label="Ngày" rules={[{ required: true, message: 'Chọn ngày' }]}>
          <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} disabledDate={(d) => d.isBefore(dayjs(), 'day')} />
        </Form.Item>
        <Space style={{ display: 'flex' }} align="start" wrap>
          <Form.Item name="start" label="Từ" rules={[{ required: true, message: 'Chọn giờ' }]}>
            <Select options={SLOTS} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="end" label="Đến" rules={[{ required: true, message: 'Chọn giờ' }]}>
            <Select options={SLOTS} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="attendees" label="Sĩ số" rules={[{ required: true, message: 'Nhập sĩ số' }]}>
            <InputNumber min={1} max={200} precision={0} style={{ width: 110 }} placeholder="VD 30" />
          </Form.Item>
        </Space>

        {/* FR-06: gợi ý phòng trống theo sĩ số + thiết bị */}
        <div style={{ background: '#F5F5F7', borderRadius: 12, padding: 12, marginBottom: 16 }}>
          <Typography.Text strong>Chưa biết chọn phòng nào?</Typography.Text>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13, marginBottom: 8 }}>
            Chọn thiết bị cần dùng, hệ thống tìm phòng còn trống, đủ chỗ, vừa sức chứa nhất.
          </Typography.Text>
          <Space.Compact style={{ width: '100%' }}>
            <Select
              mode="multiple"
              allowClear
              placeholder="Thiết bị cần (không bắt buộc)"
              style={{ width: '100%' }}
              value={equipment}
              onChange={(v) => {
                setEquipment(v);
                setSuggestions(null);
              }}
              options={Object.entries(EQUIPMENT).map(([value, label]) => ({ value, label }))}
            />
            <Button type="primary" ghost onClick={suggest} loading={suggesting}>
              Gợi ý phòng
            </Button>
          </Space.Compact>
          {suggestError && <Alert type="warning" showIcon title={suggestError} style={{ marginTop: 8 }} />}
          {suggestions && suggestions.length === 0 && (
            <Alert type="info" showIcon title="Không có phòng phù hợp, hãy thử khung giờ khác." style={{ marginTop: 8 }} />
          )}
          {suggestions && suggestions.length > 0 && (
            <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
              {suggestions.map((r, i) => {
                const selected = roomId === r.id;
                return (
                  <div
                    key={r.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => form.setFieldsValue({ roomId: r.id })}
                    onKeyDown={(e) => e.key === 'Enter' && form.setFieldsValue({ roomId: r.id })}
                    style={{
                      background: '#fff',
                      borderRadius: 10,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      border: `1.5px solid ${selected ? '#0071E3' : 'transparent'}`,
                      transition: 'border-color 150ms ease',
                    }}
                  >
                    <Space wrap size={6}>
                      <b>
                        {r.code} · {r.name}
                      </b>
                      {i === 0 && <Tag color="green">Phù hợp nhất</Tag>}
                      {selected && <Tag color="blue">Đã chọn</Tag>}
                      {r.pendingOverlapCount > 0 && <Tag color="orange">{r.pendingOverlapCount} yêu cầu chờ cùng giờ</Tag>}
                    </Space>
                    <div style={{ fontSize: 12, color: '#6E6E73' }}>
                      {r.capacity} chỗ · {r.equipment.map((e) => EQUIPMENT[e]).join(', ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <Form.Item name="roomId" label="Phòng" rules={[{ required: true, message: 'Chọn phòng (hoặc bấm Gợi ý phòng)' }]}>
          <Select
            placeholder="Chọn phòng"
            options={rooms.map((r) => ({ value: r.id, label: `${r.code} · ${r.name} (${r.capacity} chỗ)` }))}
          />
        </Form.Item>
        <Form.Item
          name="purpose"
          label="Mục đích"
          rules={[{ required: true, whitespace: true, min: 3, max: 200, message: 'Mục đích từ 3 đến 200 ký tự' }]}
        >
          <Input placeholder="VD: Thực hành Mạng máy tính – lớp 22CT1" maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
