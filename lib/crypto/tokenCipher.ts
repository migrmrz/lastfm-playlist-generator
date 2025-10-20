import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

import { serverEnv } from '@/lib/serverEnv';

const ALGORITHM = 'aes-256-gcm';
// Expect TOKENS_ENCRYPTION_KEY to be a base64-encoded 32-byte secret.
const KEY = Buffer.from(serverEnv.TOKENS_ENCRYPTION_KEY, 'base64');
const IV_LENGTH = 12;

export function encryptToken(raw: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString('base64'), encrypted.toString('base64'), authTag.toString('base64')].join('.');
}

export function decryptToken(payload: string): string {
  const [ivPart, encryptedPart, authTagPart] = payload.split('.');

  if (!ivPart || !encryptedPart || !authTagPart) {
    throw new Error('Invalid encrypted payload');
  }

  const decipher = createDecipheriv(ALGORITHM, KEY, Buffer.from(ivPart, 'base64'));
  decipher.setAuthTag(Buffer.from(authTagPart, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPart, 'base64')),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
}
