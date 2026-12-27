import { DexPayload, PendingOp } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function buildHeaders(token?: string | null, hasJson = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (hasJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function parseResponse<T>(res: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response
  }
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `HTTP ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export async function fetchServerDex(): Promise<DexPayload> {
  try {
    const res = await fetch(`./api.php?action=dex&_=${Date.now()}`, {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('json')) {
        return await parseResponse<DexPayload>(res);
      }
    }
  } catch {
    // Fallback to static dex.json below (e.g. if previewed on static server without PHP)
  }
  const fallback = await fetch(`./dex.json?_=${Date.now()}`, { cache: 'no-store' });
  return parseResponse<DexPayload>(fallback);
}

export async function checkSession(token?: string | null): Promise<{ authenticated: boolean; username?: string }> {
  const res = await fetch(`./api.php?action=me&_=${Date.now()}`, {
    headers: buildHeaders(token),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  return parseResponse(res);
}

export async function login(
  username: string,
  password: string
): Promise<{ authenticated: boolean; username: string; token: string; expiresAt: string }> {
  const res = await fetch('./api.php?action=login', {
    method: 'POST',
    headers: buildHeaders(null, true),
    credentials: 'same-origin',
    body: JSON.stringify({ username, password }),
  });
  return parseResponse(res);
}

export async function logout(token?: string | null): Promise<void> {
  try {
    await fetch('./api.php?action=logout', {
      method: 'POST',
      headers: buildHeaders(token),
      credentials: 'same-origin',
    });
  } catch {
    // Best-effort server cookie clear
  }
}

export async function pushOps(ops: PendingOp[], token?: string | null): Promise<DexPayload> {
  const res = await fetch('./api.php?action=update', {
    method: 'POST',
    headers: buildHeaders(token, true),
    credentials: 'same-origin',
    body: JSON.stringify({
      ops: ops.map(({ slug, caught }) => ({ slug, caught })),
    }),
  });
  return parseResponse<DexPayload>(res);
}

export async function replaceDex(caught: string[], token?: string | null): Promise<DexPayload> {
  const res = await fetch('./api.php?action=update', {
    method: 'POST',
    headers: buildHeaders(token, true),
    credentials: 'same-origin',
    body: JSON.stringify({ caught }),
  });
  return parseResponse<DexPayload>(res);
}
