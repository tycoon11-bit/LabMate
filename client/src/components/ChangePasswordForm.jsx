// FR-11: form đổi mật khẩu (A-27). Ô mật khẩu có nút hiện/ẩn ký tự đang gõ.
import { useState } from 'react';
import { Form, Input, Button, Alert } from 'antd';
import { api, tokenStore } from '../api.js';

export default function ChangePasswordForm({ submitText = 'Đổi mật khẩu', onDone }) {
  const [form] = Form.useForm();
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async ({ currentPassword, newPassword }) => {
    setLoading(true);
    setError(null);
    try {
      const d = await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
      tokenStore.set(d.token);
      form.resetFields();
      onDone?.(d.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form form={form} layout="vertical" onFinish={submit} requiredMark={false} style={{ maxWidth: 420 }}>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Form.Item name="currentPassword" label="Mật khẩu hiện tại" rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}>
        <Input.Password autoComplete="current-password" />
      </Form.Item>
      <Form.Item
        name="newPassword"
        label="Mật khẩu mới"
        extra="8-50 ký tự, có cả chữ và số."
        rules={[
          { required: true, message: 'Nhập mật khẩu mới' },
          { min: 8, max: 50, message: 'Mật khẩu mới phải 8-50 ký tự' },
          { pattern: /(?=.*[A-Za-z])(?=.*\d)/, message: 'Mật khẩu mới phải có cả chữ và số' },
          ({ getFieldValue }) => ({
            validator: (_, v) =>
              v && v === getFieldValue('currentPassword')
                ? Promise.reject(new Error('Mật khẩu mới phải khác mật khẩu hiện tại'))
                : Promise.resolve(),
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="confirm"
        label="Nhập lại mật khẩu mới"
        dependencies={['newPassword']}
        rules={[
          { required: true, message: 'Nhập lại mật khẩu mới' },
          ({ getFieldValue }) => ({
            validator: (_, v) =>
              !v || v === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={loading}>
        {submitText}
      </Button>
    </Form>
  );
}
