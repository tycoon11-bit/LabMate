// FR-04 (xem trạng thái, người quyết định, lý do — A-23) + FR-05 (hủy)
import { useCallback, useEffect, useRef, useState } from 'react';
import { Card, Table, Tag, Button, Alert, Popconfirm, Empty, Segmented, App as AntApp } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { STATUS, fmtDate } from '../format.js';

const POLL_MS = 10000;
const fmtTime = (t) => (t ? dayjs(t).format('HH:mm DD/MM/YYYY') : '');

export default function MyBookingsPage({ reloadKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const lastStatus = useRef(null);
  const [filter, setFilter] = useState('ALL');
  const { message, notification } = AntApp.useApp();

  // silent: tự làm mới nền; báo khi QL vừa duyệt / từ chối
  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const { bookings } = await api('/bookings/mine', { background: silent });
        if (lastStatus.current) {
          bookings
            .filter((b) => lastStatus.current.get(b.id) === 'PENDING' && ['APPROVED', 'REJECTED'].includes(b.status))
            .forEach((b) => {
              const approved = b.status === 'APPROVED';
              notification[approved ? 'success' : 'warning']({
                key: `decided-${b.id}`,
                placement: 'topRight',
                title: approved ? 'Yêu cầu đã được duyệt' : 'Yêu cầu bị từ chối',
                description: `${b.room.code} ${b.start}-${b.end} ngày ${fmtDate(b.date)}${approved ? '' : ` · Lý do: ${b.reason}`}`,
              });
            });
        }
        lastStatus.current = new Map(bookings.map((b) => [b.id, b.status]));
        setRows(bookings);
      } catch (e) {
        setError(e.message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [notification],
  );

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  useEffect(() => {
    const t = setInterval(() => load(true), POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const cancel = async (b) => {
    try {
      await api(`/bookings/${b.id}/cancel`, { method: 'POST' });
      message.success('Đã hủy yêu cầu.');
    } catch (e) {
      message.error(e.message);
    }
    load(true);
  };

  const count = (s) => rows.filter((b) => b.status === s).length;
  const shown = filter === 'ALL' ? rows : rows.filter((b) => b.status === filter);
  const canCancel = (b) => ['PENDING', 'APPROVED'].includes(b.status) && dayjs(`${b.date}T${b.start}`).isAfter(dayjs()); // BR-12, B-09

  // 5 cột gọn, không cuộn ngang: thông tin phụ đặt dòng dưới màu xám
  const columns = [
    {
      title: 'Phòng · Mục đích',
      render: (_, b) => (
        <div style={{ minWidth: 0 }}>
          <b>
            {b.room.code} · {b.room.name}
          </b>
          <div style={{ color: '#6E6E73', fontSize: 13, wordBreak: 'break-word' }}>{b.purpose}</div>
        </div>
      ),
    },
    {
      title: 'Thời gian',
      width: 170,
      render: (_, b) => (
        <div>
          <div>
            {b.start}-{b.end} · {fmtDate(b.date)}
          </div>
          <div style={{ color: '#6E6E73', fontSize: 12 }}>Gửi lúc {fmtTime(b.createdAt)}</div>
        </div>
      ),
    },
    { title: 'Sĩ số', dataIndex: 'attendees', width: 70, align: 'right' },
    {
      title: 'Trạng thái · Quyết định',
      width: 300,
      render: (_, b) => (
        <div>
          <Tag color={STATUS[b.status].color}>{STATUS[b.status].label}</Tag>
          <div style={{ fontSize: 12, color: '#6E6E73', marginTop: 4 }}>
            {b.decider
              ? `${b.decider.fullName} · ${fmtTime(b.decidedAt)}`
              : b.status === 'PENDING'
                ? 'Đang chờ quản lý xử lý'
                : b.status === 'CANCELLED'
                  ? 'Bạn đã hủy'
                  : ''}
          </div>
          {b.reason && (
            <div style={{ fontSize: 13, marginTop: 2, color: b.status === 'REJECTED' ? '#D70015' : '#6E6E73', wordBreak: 'break-word' }}>
              Lý do: {b.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: '',
      width: 70,
      align: 'right',
      render: (_, b) =>
        canCancel(b) ? (
          <Popconfirm title="Hủy yêu cầu này?" okText="Hủy yêu cầu" cancelText="Không" onConfirm={() => cancel(b)}>
            <Button size="small" danger>
              Hủy
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  const FILTERS = [
    { value: 'ALL', label: `Tất cả (${rows.length})` },
    { value: 'PENDING', label: `Chờ duyệt (${count('PENDING')})` },
    { value: 'APPROVED', label: `Đã duyệt (${count('APPROVED')})` },
    { value: 'REJECTED', label: `Bị từ chối (${count('REJECTED')})` },
    { value: 'CANCELLED', label: `Đã hủy (${count('CANCELLED')})` },
  ];

  return (
    <Card title="Lịch sử yêu cầu" extra={<Button onClick={() => load()}>Tải lại</Button>}>
      <div style={{ overflowX: 'auto', marginBottom: 16 }}>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      </div>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={shown}
        tableLayout="fixed"
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        scroll={{ x: 760 }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={rows.length ? 'Không có yêu cầu nào ở mục này' : 'Bạn chưa có yêu cầu nào. Vào "Lịch phòng" để đặt.'}
            />
          ),
        }}
      />
    </Card>
  );
}
