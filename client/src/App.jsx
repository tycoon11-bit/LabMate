import { useEffect, useState } from 'react';
import { Layout, Menu, Button, Tag } from 'antd';
import { api, tokenStore, TOKEN_KEY, onUnauthorized, onPasswordRequired } from './api.js';
import LoginPage from './pages/LoginPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import ApprovalPage from './pages/ApprovalPage.jsx';
import StatsPage from './pages/StatsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import ForcePasswordPage from './pages/ForcePasswordPage.jsx';
import BookingModal from './components/BookingModal.jsx';
import SmartBookingBox from './components/SmartBookingBox.jsx';
import { usePendingWatcher } from './usePendingWatcher.js';

const ROLE_LABEL = { STUDENT: 'Sinh viên', LECTURER: 'Giảng viên', MANAGER: 'Quản lý lab' };

// Tiêu đề lớn + mô tả xám cho từng trang
const PAGE_HEAD = {
  schedule: {
    title: 'Lịch phòng',
    desc: (role) =>
      role === 'MANAGER' ? 'Theo dõi lịch sử dụng 5 phòng lab theo ngày.' : 'Xem phòng trống theo ngày và gửi yêu cầu đặt phòng.',
  },
  mine: { title: 'Yêu cầu của tôi', desc: () => 'Theo dõi trạng thái duyệt và lý do nếu bị từ chối.' },
  approval: { title: 'Chờ duyệt', desc: () => 'Yêu cầu mới nhất ở trên cùng. Danh sách tự cập nhật, có thông báo khi có yêu cầu mới.' },
  history: { title: 'Lịch sử xử lý', desc: () => 'Mọi yêu cầu đã duyệt, từ chối hoặc bị hủy, mới nhất ở trên.' },
  stats: { title: 'Thống kê', desc: () => 'Tỷ lệ sử dụng từng phòng.' },
  settings: { title: 'Cài đặt', desc: () => 'Thông tin cá nhân và mật khẩu đăng nhập.' },
};

// Menu theo vai trò (BR-11)
const menuFor = (role, pendingCount = 0) =>
  role === 'MANAGER'
    ? [
        { key: 'approval', label: pendingCount ? `Chờ duyệt (${pendingCount})` : 'Chờ duyệt' },
        { key: 'history', label: 'Lịch sử xử lý' },
        { key: 'schedule', label: 'Lịch phòng' },
        // B-10: ẩn "Thống kê" cho tới khi làm FR-08
      ]
    : [
        { key: 'dashboard', label: 'Tổng quan' },
        { key: 'schedule', label: 'Lịch phòng' },
        { key: 'mine', label: 'Yêu cầu của tôi' },
      ];

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('schedule');
  const [booking, setBooking] = useState(null); // dữ liệu điền sẵn cho modal đặt phòng (FR-03)
  const [reloadKey, setReloadKey] = useState(0);
  const { pendingKey, pendingCount } = usePendingWatcher(user?.role === 'MANAGER' && !user.mustChangePassword);

  // Khôi phục phiên (FR-01); 401 ở bất kỳ đâu thì về màn đăng nhập (B-02)
  useEffect(() => {
    onUnauthorized(() => setUser(null));
    onPasswordRequired(() => setUser((u) => (u ? { ...u, mustChangePassword: true } : u))); // A-26
    // Khi tab khác đổi tài khoản, bỏ dữ liệu và quyền hiển thị của phiên cũ.
    const onStorage = (event) => {
      if (event.key === TOKEN_KEY || event.key === null) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    const token = tokenStore.get();
    if (token) {
      api('/auth/me')
        .then((d) => { if (tokenStore.get() === token) onLogin(d.user); })
        .catch(() => {});
    }
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const onLogin = (u) => {
    setBooking(null);
    setUser(u);
    setPage(u.role === 'MANAGER' ? 'approval' : 'dashboard');
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    tokenStore.set(null);
    setUser(null);
  };

  if (!user) return <LoginPage onLogin={onLogin} />;
  if (user.mustChangePassword) return <ForcePasswordPage user={user} onDone={onLogin} onLogout={logout} />;

  const pages = {
    schedule: (
      <SchedulePage
        user={user}
        onBook={setBooking}
        reloadKey={reloadKey}
        extra={user.role !== 'MANAGER' && <SmartBookingBox onPick={setBooking} />}
      />
    ),
    dashboard: <DashboardPage user={user} reloadKey={reloadKey} onBook={setBooking} onNavigate={setPage} />,
    mine: <MyBookingsPage user={user} reloadKey={reloadKey} />,
    approval: <ApprovalPage user={user} reloadKey={pendingKey} />,
    history: <HistoryPage reloadKey={pendingKey} />,
    stats: <StatsPage user={user} />,
    settings: <SettingsPage user={user} onUserUpdate={setUser} />,
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <header className="app-nav">
        <div className="app-nav-inner">
          <span className="app-brand">LabMate</span>
          <Menu mode="horizontal" selectedKeys={[page]} items={menuFor(user.role, pendingCount)} onClick={(e) => setPage(e.key)} />
          <div className="app-user">
            <span className="user-name">{user.fullName}</span>
            <Tag color="blue">{ROLE_LABEL[user.role]}</Tag>
            <Button size="small" type={page === 'settings' ? 'primary' : 'default'} onClick={() => setPage('settings')}>
              ⚙ Cài đặt
            </Button>
            <Button size="small" onClick={logout}>
              Đăng xuất
            </Button>
          </div>
        </div>
      </header>
      <main className="app-main">
        {page !== 'dashboard' && (
          <div className="page-head">
            <h1 className="page-title">{PAGE_HEAD[page].title}</h1>
            <p className="page-desc">{PAGE_HEAD[page].desc(user.role)}</p>
          </div>
        )}
        {pages[page]}
      </main>
      <BookingModal
        open={!!booking}
        initial={booking}
        onClose={() => setBooking(null)}
        onDone={() => {
          setBooking(null);
          setReloadKey((k) => k + 1);
        }}
      />
    </Layout>
  );
}
