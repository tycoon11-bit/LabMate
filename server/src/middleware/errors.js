// Lỗi thống nhất: {"error":{"code","message"}} (CLAUDE.md, spec mục B quy ước chung)
export class AppError extends Error {
  constructor(code, status, message) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export const notImplemented = (fr) =>
  new AppError('NOT_IMPLEMENTED', 501, `Chức năng ${fr} đang được phát triển.`);

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy đường dẫn.' } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu gửi lên không đúng định dạng JSON.' } });
  }
  console.error('[INTERNAL_ERROR]', err.message); // không log body/token (NFR-02)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Có lỗi hệ thống, vui lòng thử lại.' } });
}
