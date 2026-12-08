import type { VaiTro } from '../generated/prisma/client.js';

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: VaiTro;
  emailVerified: boolean;
  hasPassword: boolean;
  googleLinked: boolean;
  venueIds: number[];
};

export type SessionInfo = {
  user: AuthUser | null;
  csrfToken: string;
  googleEnabled: boolean;
};

declare module 'express-session' {
  interface SessionData {
    csrfToken?: string;
    auth?: { userId: number; version: number; expiresAt: number };
  }
}

declare global {
  namespace Express {
    interface Request {
      currentUser?: AuthUser;
    }
  }
}

export function normalizeEmail(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export function normalizePhone(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  let phone = value.replace(/[\s().-]/g, '');
  if (/^\+?84/.test(phone)) phone = '0' + phone.replace(/^\+?840?/, '');
  if (/^[35789]\d{8}$/.test(phone)) phone = '0' + phone;
  return phone;
}
