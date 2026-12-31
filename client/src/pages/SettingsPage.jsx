// FR-11: Cài đặt và đổi mật khẩu cho cả ba vai trò.
import { Card, Descriptions, Tag, Typography, Space, App as AntApp } from 'antd';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';
import { ROLE } from '../format.js';

export default function SettingsPage({ user, onUserUpdate }) {
  const { message } = AntApp.useApp();
  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Card title="Thông tin cá nhân">
        <Descriptions
          column={1}
          styles={{ label: { width: 160, color: '#6E6E73' } }}
          items={[
            { key: 'name', label: 'Họ tên', children: <b>{user.fullName}</b> },
            { key: 'email', label: 'Email đăng nhập', children: user.email || '—' },
            { key: 'username', label: 'Mã tài khoản', children: user.username },
            { key: 'role', label: 'Vai trò', children: <Tag color={user.role === 'LECTURER' ? 'purple' : 'blue'}>{ROLE[user.role]}</Tag> },
          ]}
        />
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Thông tin do khoa cấp. Cần sửa họ tên hoặc email, vui lòng liên hệ quản lý lab.
        </Typography.Text>
      </Card>
      <Card title="Mật khẩu">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Sau khi đổi mật khẩu, các phiên đăng nhập cũ sẽ hết hiệu lực. Bạn có thể tiếp tục dùng phiên mới trên trình duyệt này.
        </Typography.Paragraph>
        <ChangePasswordForm
          onDone={(u) => {
            message.success('Đã đổi mật khẩu. Lần đăng nhập sau hãy dùng mật khẩu mới.');
            onUserUpdate(u);
          }}
        />
      </Card>
    </Space>
  );
}
