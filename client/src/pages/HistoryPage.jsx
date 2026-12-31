// FR-10: QL xem lịch sử yêu cầu đã duyệt / từ chối / hủy (A-24)
import { useCallback, useEffect, useState } from 'react';
import { Card, Table, Tag, Button, Alert, Empty, Segmented, Input } from 'antd';
import dayjs from 'dayjs';
import { api } from '../api.js';
import { ROLE, STATUS, fmtDate } from '../format.js';

const fmtTime = (t) => (t ? dayjs(t).format('HH:mm DD/MM/YYYY') : '');
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

export default function HistoryPage({ reloadKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [q, setQ] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setRows((await api('/bookings/history')).bookings);
    } catch (e) {
      setError(e.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Có duyệt/từ chối mới (danh sách chờ đổi) thì tải lại nền
  useEffect(() => {
    if (reloadKey) load(true);
  }, [reloadKey, load]);

  const count = (s) => rows.filter((b) => b.status === s).length;
  const query = norm(q.trim());
  const shown = rows
    .filter((b) => filter === 'ALL' || b.status === filter)
    .filter((b) => !query || norm(`${b.user.fullName} ${b.room.code} ${b.room.name} ${b.purpose}`).includes(query));

  const columns = [
    {
      title: 'Người đặt',
      width: 190,
      render: (_, b) => (
        <div>
          <b>{b.user.fullName}</b>
          <div>
            <Tag color={b.user.role === 'LECTURER' ? 'purple' : 'default'} style={{ marginTop: 4 }}>
              {ROLE[b.user.role]}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: 'Phòng · Mục đích',
      render: (_, b) => (
        <div>
          <b>
            {b.room.code} · {b.room.name}
          </b>
          <div style={{ color: '#6E6E73', fontSize: 13, wordBreak: 'break-word' }}>{b.purpose}</div>
        </div>
      ),
    },
    {
      title: 'Thời gian',
      width: 160,
      render: (_, b) => (
        <div>
          <div>
            {b.start}-{b.end} · {fmtDate(b.date)}
          </div>
          <div style={{ color: '#6E6E73', fontSize: 12 }}>{b.attendees} người</div>
        </div>
      ),
    },
    {
      title: 'Kết quả',
      width: 280,
      render: (_, b) => (
        <div>
          <Tag color={STATUS[b.status].color}>{STATUS[b.status].label}</Tag>
          <div style={{ fontSize: 12, color: '#6E6E73', marginTop: 4 }}>
            {b.decider ? `${b.decider.fullName} · ${fmtTime(b.decidedAt)}` : b.status === 'CANCELLED' ? 'Người đặt tự hủy' : ''}
          </div>
          {b.reason && (
            <div style={{ fontSize: 13, marginTop: 2, color: b.status === 'REJECTED' ? '#D70015' : '#6E6E73', wordBreak: 'break-word' }}>
              Lý do: {b.reason}
            </div>
          )}
        </div>
      ),
    },
  ];

  const FILTERS = [
    { value: 'ALL', label: `Tất cả (${rows.length})` },
    { value: 'APPROVED', label: `Đã duyệt (${count('APPROVED')})` },
    { value: 'REJECTED', label: `Đã từ chối (${count('REJECTED')})` },
    { value: 'CANCELLED', label: `Đã hủy (${count('CANCELLED')})` },
  ];

  return (
    <Card title="Lịch sử xử lý" extra={<Button onClick={() => load()}>Tải lại</Button>}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
          <Segmented options={FILTERS} value={filter} onChange={setFilter} />
        </div>
        <Input.Search allowClear placeholder="Tìm theo tên, phòng, mục đích" style={{ width: 280, maxWidth: '100%' }} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={shown}
        tableLayout="fixed"
        pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
        scroll={{ x: 820 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có yêu cầu nào phù hợp" /> }}
      />
    </Card>
  );
}
