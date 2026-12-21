import { AppSession } from '../types';
import { ADMIN_EMAIL } from './demoStore';

const LOCAL_ACCOUNTS_KEY = 'anime_vault_accounts_v1';
const LOCAL_ACTIVE_SESSION_KEY = 'anime_vault_active_local_session_v1';
const PBKDF2_ITERATIONS = 100000;

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  saltHex: string;
  hashHex: string;
  createdAt: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const arr = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasswordHash(password: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage issues
  }
}

export function getSavedLocalAccountSession(): AppSession | null {
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppSession;
    if (parsed && parsed.uid && (parsed.role === 'user' || parsed.role === 'admin')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalAccountSession(session: AppSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(LOCAL_ACTIVE_SESSION_KEY);
      return;
    }
    localStorage.setItem(LOCAL_ACTIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage issues
  }
}

export async function registerLocalAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AppSession> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim().slice(0, 80);
  const accounts = readAccounts();

  if (accounts.some((a) => a.email === email)) {
    throw new Error('Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePasswordHash(input.password, salt);
  const role: 'user' | 'admin' =
    email === ADMIN_EMAIL.toLowerCase() ? 'admin' : 'user';

  const account: StoredAccount = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    email,
    role,
    saltHex: bytesToHex(salt),
    hashHex,
    createdAt: Date.now(),
  };

  writeAccounts([...accounts, account]);

  const session: AppSession = {
    role,
    isDemo: true,
    uid: account.id,
    displayName: account.name,
    email: account.email,
    photoURL: '',
  };
  saveLocalAccountSession(session);
  return session;
}

export async function loginLocalAccount(input: {
  email: string;
  password: string;
}): Promise<AppSession> {
  const email = input.email.trim().toLowerCase();
  const accounts = readAccounts();
  const found = accounts.find((a) => a.email === email);

  if (!found) {
    throw new Error('Email belum terdaftar. Silakan daftar akun terlebih dahulu.');
  }

  const salt = hexToBytes(found.saltHex);
  const computed = await derivePasswordHash(input.password, salt);

  if (!constantTimeEqual(computed, found.hashHex)) {
    throw new Error('Password yang Anda masukkan salah.');
  }

  const session: AppSession = {
    role: found.role,
    isDemo: true,
    uid: found.id,
    displayName: found.name,
    email: found.email,
    photoURL: '',
  };
  saveLocalAccountSession(session);
  return session;
}
