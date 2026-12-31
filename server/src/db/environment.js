import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './connection.js';

const data = fileURLToPath(new URL('../../data/', import.meta.url));
const demoFile = path.join(data, 'demo', 'labmate.db');
// PRAGMA application_id phân biệt tệp do LabMate tạo với tệp cũ và tệp sao chép nhầm.
const ids = { demo: 0x4c4d4401, staging: 0x4c4d5301, production: 0x4c4d5001 };

function checkPath(file) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const entry = fs.lstatSync(file + suffix, { throwIfNoEntry: false });
    if (entry && (!entry.isFile() || entry.nlink !== 1)) throw new Error('Tệp SQLite không an toàn.');
  }
  for (let dir = path.dirname(file); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error('Không sử dụng liên kết thư mục cho DB.');
    }
  }
}

export function databaseSettings({ APP_ENV: env, DB_PATH: supplied } = process.env) {
  if (env === 'test' && !supplied) return { env, file: ':memory:' };
  if (!Object.hasOwn(ids, env)) throw new Error('Cần APP_ENV=demo, staging hoặc production.');
  let file;
  if (env === 'demo') {
    if (supplied !== undefined && supplied !== demoFile) {
      throw new Error('Demo chỉ dùng server/data/demo/labmate.db. Hãy bỏ DB_PATH.');
    }
    file = demoFile;
  } else {
    if (!supplied || !path.isAbsolute(supplied)) throw new Error('Cần DB_PATH tuyệt đối cho môi trường này.');
    file = path.resolve(supplied);
    const rel = path.relative(data, file);
    if (rel === '' || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep))) {
      throw new Error('DB triển khai phải nằm ngoài server/data.');
    }
  }
  checkPath(file);
  return { env, file, applicationId: ids[env] };
}

export function openConfiguredDb(allowed = ['demo', 'staging', 'production', 'test']) {
  const settings = databaseSettings();
  if (!allowed.includes(settings.env)) throw new Error('Thao tác bị chặn trong môi trường này.');
  return openDb(settings.file, settings.applicationId);
}
