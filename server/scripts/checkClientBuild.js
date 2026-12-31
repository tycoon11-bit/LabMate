// Chạy sau vite build. Không đưa giá trị fixture vào log hoặc import phía client.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACCOUNTS } from '../src/db/seed.js';

const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
const files = fs.readdirSync(dist, { recursive: true }).filter((f) => /\.(js|map|html|css|json)$/i.test(f));
if (!files.some((f) => f.endsWith('.js'))) throw new Error('Chưa build client');
const denied = ['login-demo', 'DEMO_ACCOUNTS', 'Tài khoản demo'];
for (const [name, , , email, password] of ACCOUNTS) {
  denied.push(email, JSON.stringify(name), JSON.stringify(password));
  if (!/^\d+$/.test(password)) denied.push(password);
}
for (const file of files) {
  const text = fs.readFileSync(path.join(dist, file), 'utf8');
  if (denied.some((marker) => text.includes(marker))) throw new Error('Phát hiện dữ liệu mẫu trong ' + file);
}
console.log('Client build sạch dữ liệu đăng nhập mẫu trên', files.length, 'tệp.');
