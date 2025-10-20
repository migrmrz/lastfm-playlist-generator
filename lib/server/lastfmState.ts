import crypto from 'node:crypto';

import { serverEnv } from '@/lib/serverEnv';

const STATE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function createLastfmState(userId: string): { state: string; signature: string } {
  const payload = JSON.stringify({ userId, issuedAt: Date.now() });
  const state = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', serverEnv.TOKENS_ENCRYPTION_KEY)
    .update(state)
    .digest('base64url');

  return { state, signature };
}

export function verifyLastfmState(
  state: string,
  signature: string
): { userId: string } | null {
  const expectedSignature = crypto
    .createHmac('sha256', serverEnv.TOKENS_ENCRYPTION_KEY)
    .update(state)
    .digest('base64url');

  const provided = Buffer.from(signature, 'utf8');
  const expected = Buffer.from(expectedSignature, 'utf8');

  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(state, 'base64url').toString('utf8')) as {
      userId: string;
      issuedAt: number;
    };

    if (!decoded.userId || typeof decoded.issuedAt !== 'number') {
      return null;
    }

    if (Date.now() - decoded.issuedAt > STATE_TTL_MS) {
      return null;
    }

    return { userId: decoded.userId };
  } catch (error) {
    console.error('Failed to decode Last.fm state token', error);
    return null;
  }
}
