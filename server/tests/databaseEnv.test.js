import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { databaseSettings } from '../src/db/environment.js';

// Dùng bản sao riêng của src, không truyền bất kỳ đường dẫn DB đang dùng nào.
const server = fileURLToPath(new URL('../', import.meta.url));
const root = fs.mkdtempSync(path.join(server, '.s1-db-'));
const demo = path.join(root, 'data', 'demo', 'labmate.db');
const marker = path.join(root, 'marker.db');
function run(env, args = []) {
  const settings = { ...process.env };
  delete settings.APP_ENV;
  delete settings.DB_PATH;
  return spawnSync(process.execPath, ['src/db/seed.js', ...args], {
    cwd: root, encoding: 'utf8', env: { ...settings, ...env }, timeout: 10000,
  });
}
beforeAll(() => {
  fs.cpSync(path.join(server, 'src'), path.join(root, 'src'), { recursive: true });
  const db = new Database(marker);
  db.exec('CREATE TABLE sentinel (id INTEGER PRIMARY KEY); INSERT INTO sentinel VALUES (1)');
  db.close();
});
afterAll(() => {
  if (path.dirname(root) === path.resolve(server) && path.basename(root).startsWith('.s1-db-')) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
describe('PB-01 / PB-02: môi trường và seed', () => {
  it('chặn cấu hình mơ hồ và DB triển khai nằm trong vùng demo hoặc DB cũ', () => {
    const demoPath = databaseSettings({ APP_ENV: 'demo' }).file;
    expect(databaseSettings({ APP_ENV: 'test' }).file).toBe(':memory:');
    for (const env of ['staging', 'production']) {
      for (const target of [undefined, 'local.db', demoPath, path.join(server, 'data', 'labmate.db')]) {
        expect(() => databaseSettings({ APP_ENV: env, DB_PATH: target })).toThrow();
      }
    }
  });
  it.each([undefined, 'staging', 'production', 'test', 'prod', 'demo'])('chặn ghi trước khi mở DB ngoài demo (%s)', (appEnv) => {
    const before = fs.readFileSync(marker);
    const result = run({ DB_PATH: marker, ...(appEnv && { APP_ENV: appEnv }) });
    expect(result.status).toBe(1);
    expect(fs.readFileSync(marker).equals(before)).toBe(true);
  });
  it('không tự tạo bất kỳ DB nào khi thiếu APP_ENV', () => {
    expect(run({}).status).toBe(1);
    expect(fs.existsSync(path.join(root, 'data'))).toBe(false);
  });
  it('từ chối tệp đã có dữ liệu chưa gắn nhãn kể cả khi đặt đúng tên demo', () => {
    fs.mkdirSync(path.dirname(demo), { recursive: true });
    fs.copyFileSync(marker, demo);
    try {
      expect(run({ APP_ENV: 'demo' }).status).toBe(1);
      expect(fs.readFileSync(demo).equals(fs.readFileSync(marker))).toBe(true);
    } finally {
      fs.unlinkSync(demo);
    }
  });
  it('seed lặp đúng DB và không in thông tin đăng nhập, --if-new không reset', () => {
    const options = { APP_ENV: 'demo' };
    const now = new Date(2026, 10, 3);
    const counts = [];
    for (let i = 0; i < 2; i++) {
      const result = run(options);
      expect(result.status).toBe(0);
      expect(result.stdout + result.stderr).not.toMatch(/@|123456|ql\.lan/);
      const db = new Database(demo, { fileMustExist: true });
      try {
        expect(db.prepare('SELECT COUNT(*) n FROM rooms').get().n).toBe(5);
        counts.push(db.prepare('SELECT COUNT(*) n FROM bookings').get().n);
        db.prepare("UPDATE rooms SET name = ? WHERE code = 'P1'").run(now.toISOString());
      } finally {
        db.close();
      }
    }
    expect(counts[0]).toBe(counts[1]);
    expect(run(options, ['--if-new']).status).toBe(0);
    const db = new Database(demo, { readonly: true });
    expect(db.prepare("SELECT name FROM rooms WHERE code='P1'").get().name).toBe(now.toISOString());
    db.close();
  });
});
