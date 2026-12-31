// FR-04: QL duyệt / từ chối kèm lý do (BR-07, BR-08 mới nhất lên đầu, BR-09)
import { useCallback, useEffect, useState } from 'react';
import { Card, Table, Button, Space, Tag, Modal, Input, Alert, Popconfirm, Empty, Typography, App as AntApp } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { ROLE, fmtDate } from '../format.js';

const QUICK_REASONS = ['Phòng đang bảo trì thiết bị', 'Ưu tiên lịch giảng dạy của khoa', 'Sĩ số không phù hợp với phòng', 'Mục đích sử dụng chưa rõ ràng'];
const isNew = (b) => dayjs().diff(dayjs(b.createdAt), 'minute') < 10;

export default function ApprovalPage({ reloadKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [rejectError, setRejectError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { message } = AntApp.useApp();

  // silent: tự làm mới nền, không hiện vòng xoay (A-22)
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setRows((await api('/bookings/pending', { background: silent })).bookings);
    } catch (e) {
      setError(e.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (reloadKey) load(true);
  }, [reloadKey, load]);

  const approve = async (b) => {
    try {
      const d = await api(`/bookings/${b.id}/approve`, { method: 'POST' });
      message.success(`Đã duyệt ${d.booking.room.code} ${d.booking.start}-${d.booking.end} cho ${d.booking.user.fullName}.`);
      if (d.autoRejected.length) {
        message.info(`Tự động từ chối ${d.autoRejected.length} yêu cầu trùng giờ (${d.autoRejected[0].reason}).`, 5);
      }
    } catch (e) {
      message.error(e.message);
    }
    load(true);
  };

  const openReject = (b) => {
    setRejecting(b);
    setReason('');
    setRejectError(null);
  };

  const trimmed = reason.trim();
  const reasonInvalid = trimmed.length < 5;

  const submitReject = async () => {
    // BR-07: kiểm tra ngay tại chỗ, server vẫn kiểm lại
    if (reasonInvalid) {
      setRejectError('Vui lòng nhập lý do từ chối (5-200 ký tự).');
      return;
    }
    setSubmitting(true);
    setRejectError(null);
    try {
      await api(`/bookings/${rejecting.id}/reject`, { method: 'POST', body: { reason: trimmed } });
      message.success(`Đã từ chối yêu cầu của ${rejecting.user.fullName}. Người đặt sẽ thấy lý do.`);
      setRejecting(null);
      load(true);
    } catch (e) {
      // Yêu cầu đã được xử lý / không còn: đóng hộp thoại và cập nhật danh sách
      if (['INVALID_STATUS', 'BOOKING_NOT_FOUND'].includes(e.code)) {
        message.warning(e.message);
        setRejecting(null);
        load(true);
      } else {
        setRejectError(e.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Người đặt',
      render: (_, b) => (
        <Space orientation="vertical" size={2}>
          <Space size={6}>
            <b>{b.user.fullName}</b>
            {isNew(b) && <Tag color="blue">Mới</Tag>}
          </Space>
          <Tag color={b.user.role === 'LECTURER' ? 'purple' : 'default'}>{ROLE[b.user.role]}</Tag>
        </Space>
      ),
    },
    { title: 'Phòng', render: (_, b) => `${b.room.code} · ${b.room.name}` },
    { title: 'Ngày', dataIndex: 'date', render: fmtDate },
    { title: 'Giờ', render: (_, b) => `${b.start}-${b.end}` },
    { title: 'Sĩ số', dataIndex: 'attendees', align: 'right' },
    { title: 'Mục đích', dataIndex: 'purpose' },
    { title: 'Gửi lúc', dataIndex: 'createdAt', render: (t) => <Typography.Text type="secondary">{dayjs(t).format('HH:mm DD/MM')}</Typography.Text> },
    {
      title: 'Trùng giờ',
      dataIndex: 'overlapCount',
      render: (n) => (n ? <Tag color="orange">{n} yêu cầu chờ</Tag> : <Tag>Không</Tag>),
    },
    {
      title: 'Thao tác',
      fixed: 'right',
      render: (_, b) => (
        <Space>
          <Popconfirm
            title="Duyệt yêu cầu này?"
            description={b.overlapCount ? 'Các yêu cầu chờ trùng giờ sẽ tự động bị từ chối.' : undefined}
            okText="Duyệt"
            cancelText="Hủy"
            onConfirm={() => approve(b)}
          >
            <Button type="primary" size="small">
              Duyệt
            </Button>
          </Popconfirm>
          <Button danger size="small" onClick={() => openReject(b)}>
            Từ chối
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title={`Danh sách yêu cầu (${rows.length})`} extra={<Button onClick={() => load()}>Tải lại</Button>}>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ x: 1000 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có yêu cầu nào đang chờ duyệt" /> }}
      />
      <Modal
        title={rejecting ? `Từ chối yêu cầu ${rejecting.room.code} ${rejecting.start}-${rejecting.end} của ${rejecting.user.fullName}` : ''}
        open={!!rejecting}
        onCancel={() => setRejecting(null)}
        onOk={submitReject}
        okText="Gửi từ chối"
        okButtonProps={{ danger: true, disabled: reasonInvalid }}
        confirmLoading={submitting}
        cancelText="Đóng"
      >
        {rejectError && <Alert type="error" showIcon title={rejectError} style={{ marginBottom: 12 }} />}
        <Input.TextArea
          rows={3}
          maxLength={200}
          showCount
          autoFocus
          status={rejectError && reasonInvalid ? 'error' : undefined}
          placeholder="Lý do từ chối (5-200 ký tự), người đặt sẽ thấy lý do này"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setRejectError(null);
          }}
        />
        <div style={{ marginTop: 10 }}>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            Chọn nhanh:
          </Typography.Text>
          <Space wrap size={6} style={{ marginTop: 6 }}>
            {QUICK_REASONS.map((r) => (
              <Tag key={r} style={{ cursor: 'pointer' }} onClick={() => setReason(r)}>
                {r}
              </Tag>
            ))}
          </Space>
        </div>
        {reasonInvalid && (
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
            Cần ít nhất 5 ký tự ({trimmed.length}/5).
          </Typography.Text>
        )}
      </Modal>
    </Card>
  );
}
