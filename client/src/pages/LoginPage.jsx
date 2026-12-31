// FR-01, FR-11: màn đăng nhập (email hoặc tài khoản)
import { useEffect, useState } from 'react';
import { Form, Input, Button, Alert, Typography } from 'antd';
import { api, tokenStore } from '../api.js';

// Minh họa lịch phòng ở khối thương hiệu (chỉ trang trí)
const PREVIEW = [
  ['P1', [[7, 14, 'ok'], [64, 14, 'ok']]],
  ['P2', [[43, 21, 'ok']]],
  ['P3', [[43, 14, 'wait']]],
  ['P4', [[7, 14, 'ok']]],
  ['P5', [[57, 14, 'wait']]],
];

export default function LoginPage({ onLogin }) {
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api('/health')
      .then(() => setHealth(true))
      .catch(() => setHealth(false));
  }, []);

  const submit = async (values) => {
    setLoading(true);
    setError(null);
    try {
      const d = await api('/auth/login', { method: 'POST', body: values });
      tokenStore.set(d.token);
      onLogin(d.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split">
      <aside className="login-brand">
        <div className="login-brand-top">
          <span className="login-logo">LM</span>
          <span className="login-brand-name">LabMate</span>
        </div>
        <div>
          <h1 className="login-brand-title">Đặt phòng lab không trùng lịch.</h1>
          <p className="login-brand-desc">Một lịch chung cho 5 phòng lab Khoa CNTT. Gửi yêu cầu, quản lý duyệt, hệ thống tự chặn trùng giờ.</p>
        </div>
        <div className="login-preview" aria-hidden="true">
          <div className="login-preview-head">Lịch ngày mai · 07:00 – 21:00</div>
          {PREVIEW.map(([code, segs]) => (
            <div key={code} className="login-preview-row">
              <span>{code}</span>
              <div className="login-preview-track">
                {segs.map(([left, width, kind]) => (
                  <i key={left} className={`seg seg-${kind}`} style={{ left: `${left}%`, width: `${width}%` }} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <ul className="login-points">
          <li>Chặn trùng lịch tự động</li>
          <li>Đặt nhanh bằng câu tiếng Việt</li>
          <li>Thông báo ngay khi được duyệt</li>
        </ul>
      </aside>

      <main className="login-panel">
        <div className="login-card">
          <h2 className="login-title">Đăng nhập</h2>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 24 }}>
            Nhập email hoặc tên tài khoản do trường cấp.
          </Typography.Paragraph>
          {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
          <Form layout="vertical" onFinish={submit} requiredMark={false}>
            <Form.Item name="username" label="Email hoặc tài khoản" rules={[{ required: true, message: 'Nhập email hoặc tài khoản' }]}>
              <Input size="large" placeholder="Nhập email hoặc tên tài khoản" autoFocus autoComplete="username" />
            </Form.Item>
            <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
              <Input.Password size="large" placeholder="Mật khẩu" autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block size="large" loading={loading}>
              Đăng nhập
            </Button>
          </Form>

          <div className="login-health">
            <span className={`dot ${health === null ? 'dot-closed' : health ? 'dot-free' : 'dot-busy'}`} />
            Máy chủ {health === null ? 'đang kiểm tra' : health ? 'hoạt động' : 'không kết nối'}
          </div>
        </div>
      </main>
    </div>
  );
}
