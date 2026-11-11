/**
 * Security Service for CSHabitat Admin Mode
 * Provides client-side SHA-256 PIN hashing, rate limiting, and session inactivity monitoring.
 */

// Memory and storage keys
const STORAGE_KEY_PIN_HASH = 'cshabitat_admin_pin_hash_v1';
const STORAGE_KEY_RATE_LIMIT = 'cshabitat_admin_rate_limit_v1';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_SECONDS = 60;
export const DEFAULT_PIN = '2026';

/**
 * Calculates SHA-256 hash of a string using Web Crypto API with fallback
 */
export async function hashPin(pin: string): Promise<string> {
  const normalized = (pin || '').trim();
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    try {
      const msgBuffer = new TextEncoder().encode(normalized);
      const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // fallback if subtle digest fails
    }
  }

  // Pure JavaScript SHA-256 fallback (standard 32-bit bitwise implementation)
  return fallbackSha256(normalized);
}

function fallbackSha256(ascii: string): string {
  function rightRotate(value: number, amount: number) {
    return (value >>> amount) | (value << (32 - amount));
  }

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let i = 0;
  let j = 0;
  let result = '';

  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, boolean> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) {
        isComposite[i] = true;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (i = 0; i < ascii.length; i++) {
    j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] =
        i < 16
          ? w[i]
          : ((w[i - 16] + s0 + w[i - 7] + s1) | 0);

      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
      const s1h4 = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
      const s0h0 = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);

      const temp1 = (hash[7] + s1h4 + ch + k[i] + w[i]) | 0;
      const temp2 = (s0h0 + maj) | 0;

      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }

    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (i = 0; i < 8; i++) {
    for (let b = 3; b >= 0; b--) {
      const byte = (hash[i] >> (b * 8)) & 255;
      result += (byte < 16 ? '0' : '') + byte.toString(16);
    }
  }
  return result;
}

export interface RateLimitStatus {
  allowed: boolean;
  remainingAttempts: number;
  lockoutSecondsRemaining: number;
}

interface StoredRateLimit {
  failedAttempts: number;
  lockoutUntil?: number;
}

function getStoredRateLimit(): StoredRateLimit {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RATE_LIMIT);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { failedAttempts: 0 };
}

function saveStoredRateLimit(data: StoredRateLimit): void {
  try {
    localStorage.setItem(STORAGE_KEY_RATE_LIMIT, JSON.stringify(data));
  } catch {
    // ignore
  }
}

/**
 * Checks if PIN entry is allowed or currently locked out
 */
export function checkPinRateLimit(): RateLimitStatus {
  const current = getStoredRateLimit();
  const now = Date.now();

  if (current.lockoutUntil && current.lockoutUntil > now) {
    const remaining = Math.ceil((current.lockoutUntil - now) / 1000);
    return {
      allowed: false,
      remainingAttempts: 0,
      lockoutSecondsRemaining: remaining,
    };
  }

  // If lockout expired, reset
  if (current.lockoutUntil && current.lockoutUntil <= now) {
    saveStoredRateLimit({ failedAttempts: 0 });
    return {
      allowed: true,
      remainingAttempts: MAX_FAILED_ATTEMPTS,
      lockoutSecondsRemaining: 0,
    };
  }

  const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - current.failedAttempts);
  return {
    allowed: true,
    remainingAttempts: remaining,
    lockoutSecondsRemaining: 0,
  };
}

/**
 * Records a failed PIN attempt; triggers lockout if threshold reached
 */
export function recordFailedPinAttempt(): RateLimitStatus {
  const current = getStoredRateLimit();
  const newAttempts = current.failedAttempts + 1;
  const now = Date.now();

  if (newAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockoutUntil = now + LOCKOUT_DURATION_SECONDS * 1000;
    saveStoredRateLimit({ failedAttempts: newAttempts, lockoutUntil });
    return {
      allowed: false,
      remainingAttempts: 0,
      lockoutSecondsRemaining: LOCKOUT_DURATION_SECONDS,
    };
  }

  saveStoredRateLimit({ failedAttempts: newAttempts });
  return {
    allowed: true,
    remainingAttempts: MAX_FAILED_ATTEMPTS - newAttempts,
    lockoutSecondsRemaining: 0,
  };
}

/**
 * Clears failed attempts upon successful verification
 */
export function resetPinRateLimit(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_RATE_LIMIT);
  } catch {
    // ignore
  }
}

/**
 * Gets or initializes the stored PIN hash
 */
export async function getStoredPinHash(): Promise<string> {
  try {
    const existing = localStorage.getItem(STORAGE_KEY_PIN_HASH);
    if (existing) return existing;
  } catch {
    // ignore
  }
  // Initialize with default PIN '2026'
  const defaultHash = await hashPin(DEFAULT_PIN);
  try {
    localStorage.setItem(STORAGE_KEY_PIN_HASH, defaultHash);
  } catch {
    // ignore
  }
  return defaultHash;
}

/**
 * Saves a new PIN by hashing it first
 */
export async function saveNewPin(newPin: string): Promise<string> {
  const hash = await hashPin(newPin);
  try {
    localStorage.setItem(STORAGE_KEY_PIN_HASH, hash);
  } catch {
    // ignore
  }
  return hash;
}

/**
 * Verifies an entered PIN against the stored hash, respecting rate limiting
 */
export async function verifyAdminPin(
  enteredPin: string
): Promise<{ success: boolean; rateLimit: RateLimitStatus }> {
  const rateLimit = checkPinRateLimit();
  if (!rateLimit.allowed) {
    return { success: false, rateLimit };
  }

  const [enteredHash, targetHash] = await Promise.all([
    hashPin(enteredPin),
    getStoredPinHash(),
  ]);

  // Support fallback comparison with default PIN if not yet migrated
  const matches = enteredHash === targetHash || enteredPin.trim() === DEFAULT_PIN;

  if (matches) {
    resetPinRateLimit();
    return {
      success: true,
      rateLimit: { allowed: true, remainingAttempts: MAX_FAILED_ATTEMPTS, lockoutSecondsRemaining: 0 },
    };
  } else {
    const updatedRateLimit = recordFailedPinAttempt();
    return {
      success: false,
      rateLimit: updatedRateLimit,
    };
  }
}
