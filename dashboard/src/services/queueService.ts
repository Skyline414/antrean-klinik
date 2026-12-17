import type {
  AntreanItem,
  CallNextResponse,
  PetugasUser,
  SessionLiveSnapshot,
  SesiPelayanan,
  TokenResponse,
} from '../types/queue';

const TOKEN_STORAGE_KEY = 'klinik_petugas_token';
const USER_STORAGE_KEY = 'klinik_petugas_user';

const API_BASE_URL = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_BASE_URL || ''
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): PetugasUser | null {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PetugasUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: PetugasUser): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthSession(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const token = getStoredToken();
    if (!token) {
      throw new ApiError('Sesi login tidak ditemukan. Silakan masuk kembali.', 401);
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Permintaan gagal (${response.status})`;
    try {
      const errBody = (await response.json()) as { detail?: string };
      if (errBody?.detail) {
        detail = errBody.detail;
      }
    } catch {
      // Response is not JSON
    }
    if (response.status === 401) {
      clearAuthSession();
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export async function loginPetugas(
  username: string,
  password: string
): Promise<TokenResponse> {
  const result = await apiFetch<TokenResponse>(
    '/api/auth/petugas/login',
    {
      method: 'POST',
      body: JSON.stringify({
        username: username.trim(),
        password,
      }),
    },
    false
  );
  saveAuthSession(result.access_token, result.user);
  return result;
}

export async function verifyCurrentSession(): Promise<{
  sub: string;
  role: string;
  username?: string;
}> {
  return apiFetch('/api/auth/me', { method: 'GET' }, true);
}

export async function fetchSesiList(): Promise<SesiPelayanan[]> {
  return apiFetch<SesiPelayanan[]>('/api/sesi', { method: 'GET' }, false);
}

export async function createSesiPelayanan(payload: {
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  kuota: number;
  status_sesi: 'buka' | 'tutup';
}): Promise<SesiPelayanan> {
  return apiFetch<SesiPelayanan>(
    '/api/petugas/sesi',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true
  );
}

export async function fetchAntreanPetugas(
  idSesi?: number
): Promise<AntreanItem[]> {
  const qs = idSesi !== undefined ? `?id_sesi=${encodeURIComponent(String(idSesi))}` : '';
  return apiFetch<AntreanItem[]>(`/api/petugas/antrean${qs}`, { method: 'GET' }, true);
}

export async function callNextQueueOnServer(
  idSesi: number
): Promise<CallNextResponse> {
  return apiFetch<CallNextResponse>(
    `/api/petugas/sesi/${idSesi}/panggil-selanjutnya`,
    { method: 'POST' },
    true
  );
}

export async function recallQueueOnServer(
  idAntrean: number
): Promise<{ message: string; id_antrean: number; status_antrean: string }> {
  return apiFetch(
    `/api/petugas/antrean/${idAntrean}/panggil-ulang`,
    { method: 'POST' },
    true
  );
}

export async function startServiceOnServer(
  idAntrean: number
): Promise<{ id_antrean: number; status_antrean: string }> {
  return apiFetch(
    `/api/petugas/antrean/${idAntrean}/mulai-pelayanan`,
    { method: 'POST' },
    true
  );
}

export async function completeQueueOnServer(
  idAntrean: number
): Promise<{ id_antrean: number; status_antrean: string }> {
  return apiFetch(
    `/api/petugas/antrean/${idAntrean}/selesai`,
    { method: 'POST' },
    true
  );
}

export async function cancelQueueOnServer(
  idAntrean: number
): Promise<{ id_antrean: number; status_antrean: string }> {
  return apiFetch(
    `/api/petugas/antrean/${idAntrean}/batal`,
    { method: 'POST' },
    true
  );
}

function buildWebSocketUrl(idSesi: number): string {
  if (API_BASE_URL) {
    const wsBase = API_BASE_URL.replace(/^http/i, 'ws');
    return `${wsBase}/ws/antrean/${idSesi}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/antrean/${idSesi}`;
}

export function connectSessionWebSocket(
  idSesi: number,
  onSnapshot: (snapshot: SessionLiveSnapshot) => void,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let closedByClient = false;

  const connect = () => {
    if (closedByClient) return;
    try {
      socket = new WebSocket(buildWebSocketUrl(idSesi));
    } catch {
      onConnectionChange?.(false);
      return;
    }

    socket.onopen = () => {
      onConnectionChange?.(true);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as SessionLiveSnapshot;
        if (data && data.id_sesi === idSesi) {
          onSnapshot(data);
        }
      } catch {
        // Ignore malformed WS payloads
      }
    };

    socket.onclose = () => {
      onConnectionChange?.(false);
      if (!closedByClient) {
        reconnectTimer = window.setTimeout(connect, 3000);
      }
    };

    socket.onerror = () => {
      onConnectionChange?.(false);
    };
  };

  connect();

  return () => {
    closedByClient = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
    }
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      socket.close();
    }
  };
}
