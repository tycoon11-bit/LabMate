// FR-11, A-26: bắt đổi mật khẩu ở lần đăng nhập đầu
import { Card, Button, Typography, App as AntApp } from 'antd';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';

export default function ForcePasswordPage({ user, onDone, onLogout }) {
  const { message } = AntApp.useApp();
  return (
    <div className="login-wrap">
      <Card style={{ width: '100%', maxWidth: 460 }} styles={{ body: { padding: 32 } }}>
        <h1 className="login-title" style={{ fontSize: 26 }}>
          Đổi mật khẩu lần đầu
        </h1>
        <Typography.Paragraph type="secondary">
          Xin chào {user.fullName} ({user.email}). Vì lý do bảo mật, hãy đặt mật khẩu mới trước khi sử dụng hệ thống.
        </Typography.Paragraph>
        <ChangePasswordForm
          submitText="Lưu mật khẩu và tiếp tục"
          onDone={(u) => {
            message.success('Đã đổi mật khẩu thành công.');
            onDone(u);
          }}
        />
        <Button type="link" onClick={onLogout} style={{ paddingInline: 0, marginTop: 12 }}>
          Đăng xuất
        </Button>
      </Card>
    </div>
  );
}
