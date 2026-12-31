// Nhãn hiển thị dùng chung (A-16, trạng thái docs/02)
export const EQUIPMENT = {
  projector: 'Máy chiếu',
  pc: 'Máy tính',
  gpu: 'GPU',
  iot_kit: 'Bộ IoT',
  tv: 'Tivi',
  whiteboard: 'Bảng trắng',
};

export const STATUS = {
  PENDING: { label: 'Chờ duyệt', color: 'gold' },
  APPROVED: { label: 'Đã duyệt', color: 'green' },
  REJECTED: { label: 'Từ chối', color: 'red' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

export const ROLE = { STUDENT: 'Sinh viên', LECTURER: 'Giảng viên', MANAGER: 'Quản lý lab' };

export const fmtDate = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');
