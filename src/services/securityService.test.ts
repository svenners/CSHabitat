import { describe, it, expect, beforeEach } from 'vitest';
import {
  hashPin,
  verifyAdminPin,
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
  saveNewPin,
  DEFAULT_PIN,
  MAX_FAILED_ATTEMPTS,
} from './securityService';

describe('securityService', () => {
  beforeEach(() => {
    localStorage.clear();
    resetPinRateLimit();
  });

  it('generates consistent SHA-256 hashes', async () => {
    const hash1 = await hashPin('2026');
    const hash2 = await hashPin('2026');
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);

    const hashOther = await hashPin('9999');
    expect(hashOther).not.toBe(hash1);
  });

  it('successfully verifies default PIN 2026', async () => {
    const result = await verifyAdminPin('2026');
    expect(result.success).toBe(true);
    expect(result.rateLimit.allowed).toBe(true);
  });

  it('rejects incorrect PIN and decrements remaining attempts', async () => {
    const result = await verifyAdminPin('0000');
    expect(result.success).toBe(false);
    expect(result.rateLimit.remainingAttempts).toBe(MAX_FAILED_ATTEMPTS - 1);
  });

  it('locks out after 5 consecutive incorrect attempts', async () => {
    for (let i = 0; i < MAX_FAILED_ATTEMPTS - 1; i++) {
      const res = await verifyAdminPin(`000${i}`);
      expect(res.success).toBe(false);
      expect(res.rateLimit.allowed).toBe(true);
    }

    // 5th failed attempt triggers lockout
    const fifthRes = await verifyAdminPin('1234');
    expect(fifthRes.success).toBe(false);
    expect(fifthRes.rateLimit.allowed).toBe(false);
    expect(fifthRes.rateLimit.lockoutSecondsRemaining).toBeGreaterThan(0);

    // Subsequent attempts are immediately rejected by rate limiter
    const blockedRes = await verifyAdminPin('2026');
    expect(blockedRes.success).toBe(false);
    expect(blockedRes.rateLimit.allowed).toBe(false);
  });

  it('allows saving and verifying a new PIN and invalidates default PIN', async () => {
    await saveNewPin('5432');
    const oldPinRes = await verifyAdminPin(DEFAULT_PIN);
    expect(oldPinRes.success).toBe(false);
    // Once updated, '5432' should pass
    const newPinRes = await verifyAdminPin('5432');
    expect(newPinRes.success).toBe(true);
  });
});
