import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { AppError } from '../src/middleware/errors.js';
import { databaseSettings, openConfiguredDb } from '../src/db/environment.js';
import { bootstrapManager } from '../src/services/bootstrapService.js';

async function credentials() {
  if (!process.stdin.isTTY) {
    let raw = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) {
      raw += chunk;
      if (raw.length > 4096) throw new Error('Input quá dài.');
    }
    return JSON.parse(raw);
  }
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  try {
    const username = await rl.question('Tên đăng nhập (3–100 ký tự a-z, 0-9, dấu chấm): ');
    const fullName = await rl.question('Họ tên: ');
    const email = await rl.question('Email: ');
    hidden = true;
    process.stdout.write('Mật khẩu tạm (8–50 ký tự, có chữ và số, nhập ẩn): ');
    const password = await rl.question('');
    process.stdout.write('\nNhập lại mật khẩu tạm: ');
    const confirm = await rl.question('');
    process.stdout.write('\n');
    if (confirm !== password) throw new AppError('MISMATCH', 400, 'Hai mật khẩu không khớp.');
    return { username, fullName, email, password };
  } finally {
    rl.close();
  }
}

let db;
try {
  const allowed = ['staging', 'production'];
  if (process.argv.length !== 2 || !allowed.includes(process.env.APP_ENV)) {
    throw new AppError('BAD_ENV', 400, 'Cần APP_ENV=staging hoặc production và DB_PATH riêng. Không truyền đối số.');
  }
  databaseSettings();
  const input = await credentials();
  db = openConfiguredDb(allowed);
  bootstrapManager(db, input);
  console.log('Đã tạo quản lý đầu tiên. Cần đổi mật khẩu ngay khi đăng nhập.');
} catch (error) {
  // Không in lỗi JSON thô vì có thể chứa nội dung mật khẩu.
  console.error(error instanceof AppError ? error.message : 'Khởi tạo thất bại. Kiểm tra DB_PATH, môi trường và dữ liệu nhập.');
  process.exitCode = 1;
} finally {
  db?.close();
}
