import { afterAll, describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db/connection.js';
import { bootstrapManager } from '../src/services/bootstrapService.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'labmate-bootstrap-'));
const file = path.join(temp, 'staging.db');
const profile = { username: 'initial.manager', fullName: 'Quản lý thử', email: 'manager@example.org', password: 'Pw1' + randomUUID() };
const cli = fileURLToPath(new URL('../scripts/bootstrapManager.js', import.meta.url));

function run(env, data = profile) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli], { windowsHide: true, env: { ...process.env, DB_PATH: file, APP_ENV: env } });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { output += chunk; });
    child.on('error', reject);
    child.stdin.on('error', (e) => { if (e.code !== 'EPIPE') reject(e); });
    child.on('close', (code) => resolve({ code, leaked: output.includes(profile.password) }));
    child.stdin.end(JSON.stringify(data));
  });
}
afterAll(() => {
  if (path.dirname(temp) === path.resolve(os.tmpdir()) && path.basename(temp).startsWith('labmate-bootstrap-')) {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
describe('PB-03: quản lý đầu tiên', () => {
  it('hai lệnh đồng thời chỉ tạo một quản lý, không in mật khẩu, không ghi chéo môi trường', async () => {
    expect(await run('demo')).toEqual({ code: 1, leaked: false });
    expect(fs.existsSync(file)).toBe(false);
    const results = await Promise.all([run('staging'), run('staging')]);
    expect(results.map(r => r.code).sort()).toEqual([0,1]);
    expect(results.some(r => r.leaked)).toBe(false);
    expect((await run('staging', { ...profile, username: 'other.manager' })).code).toBe(1);
    expect((await run('production')).code).toBe(1);
    const db = new Database(file);
    try {
      const users = db.prepare('SELECT * FROM users').all();
      expect(users).toHaveLength(1);
      expect(users[0]).toMatchObject({ username: profile.username, role: 'MANAGER', must_change_password: 1 });
      expect(users[0].password_hash === profile.password).toBe(false);
      expect(db.prepare('SELECT count(*) n FROM rooms').get().n).toBe(0);
      const app = createApp(db);
      const login = await request(app).post('/api/auth/login').send({ username: profile.email, password: profile.password }).expect(200);
      const auth = { Authorization: 'Bearer ' + login.body.token };
      await request(app).get('/api/bookings/pending').set(auth).expect(403);
      const change = await request(app).post('/api/auth/change-password').set(auth)
        .send({ currentPassword: profile.password, newPassword: 'Another1' + randomUUID() }).expect(200);
      await request(app).get('/api/bookings/pending').set(auth).expect(401);
      await request(app).get('/api/bookings/pending').set('Authorization', 'Bearer ' + change.body.token).expect(200);
    } finally {
      db.close();
    }
  });
  it('không nhận mật khẩu yếu, username hoặc email trùng, không tạo dữ liệu một phần', () => {
    const db = openDb(':memory:');
    db.prepare("INSERT INTO users (username, full_name, email, role, password_hash) VALUES (?, ?, ?, 'STUDENT', 'test')")
      .run('existing', 'Existing', 'EXISTING@example.org');
    expect(() => bootstrapManager(db, { ...profile, password: 'short' })).toThrow(/Mật khẩu/);
    expect(() => bootstrapManager(db, { ...profile, username: 'existing' })).toThrow(/đã được/);
    expect(() => bootstrapManager(db, { ...profile, email: 'existing@example.org' })).toThrow(/đã được/);
    expect(db.prepare('SELECT COUNT(*) n FROM users').get().n).toBe(1);
    db.close();
  });
});
