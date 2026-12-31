// Gọi API /api (Vite proxy), tự gắn token, ném lỗi dạng {code, message} theo spec.
export const TOKEN_KEY = 'labmate_token';

let inMemoryToken;
export const tokenStore = {
  get() {
    if (inMemoryToken !== undefined) return inMemoryToken;
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(t) {
    try {
      t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
      inMemoryToken = undefined;
    } catch {
      inMemoryToken = t;
    }
  },
};

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// B-02: khi phiên hết hiệu lực (401) thì App quay về màn đăng nhập
let unauthorizedHandler = () => {};
export const onUnauthorized = (fn) => {
  unauthorizedHandler = fn;
};
let passwordRequiredHandler = () => {};
export const onPasswordRequired = (fn) => {
  passwordRequiredHandler = fn;
};

export async function api(path, { method = 'GET', body, query, background = false } = {}) {
  const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''))}` : '';
  const headers = { 'Content-Type': 'application/json' };
  if (background) headers['X-LabMate-Background'] = '1';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}${qs}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Không kết nối được máy chủ.', 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data.error || {};
    if (e.code === 'UNAUTHORIZED' && token === tokenStore.get()) {
      tokenStore.set(null);
      unauthorizedHandler();
    }
    if (e.code === 'PASSWORD_CHANGE_REQUIRED' && token === tokenStore.get()) passwordRequiredHandler(); // A-26
    throw new ApiError(e.code || 'INTERNAL_ERROR', e.message || 'Có lỗi hệ thống, vui lòng thử lại.', res.status);
  }
  return data;
}
