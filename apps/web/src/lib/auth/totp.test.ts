import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, generateSecret, hotp, otpauthUri, totp, verifyTotp } from './totp';

// RFC 6238 appendix B, SHA-1, secret "12345678901234567890".
const RFC_SECRET = base32Encode(new TextEncoder().encode('12345678901234567890'));

describe('totp', () => {
  it('matches the RFC 6238 test vectors (8 digits)', async () => {
    const key = new TextEncoder().encode('12345678901234567890');
    expect(await hotp(key, Math.floor(59 / 30), 8)).toBe('94287082');
    expect(await hotp(key, Math.floor(1111111109 / 30), 8)).toBe('07081804');
    expect(await hotp(key, Math.floor(1234567890 / 30), 8)).toBe('89005924');
  });
  it('produces the 6-digit code for the same instants', async () => {
    expect(await totp(RFC_SECRET, 59_000)).toBe('287082');
    expect(await totp(RFC_SECRET, 1234567890_000)).toBe('005924');
  });
  it('round-trips base32', () => {
    const s = generateSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(s))).toBe(s);
    expect(() => base32Decode('abc!')).toThrow();
  });
  it('accepts one step of drift but not more, and rejects junk', async () => {
    const t = 1234567890_000;
    const code = await totp(RFC_SECRET, t);
    expect(await verifyTotp(RFC_SECRET, code, t)).toBe(true);
    expect(await verifyTotp(RFC_SECRET, code, t + 30_000)).toBe(true);
    expect(await verifyTotp(RFC_SECRET, code, t + 90_000)).toBe(false);
    expect(await verifyTotp(RFC_SECRET, '12345', t)).toBe(false);
    expect(await verifyTotp(RFC_SECRET, 'abcdef', t)).toBe(false);
  });
  it('builds an otpauth URI authenticator apps understand', () => {
    const u = otpauthUri('JBSWY3DPEHPK3PXP', '+2348012345678');
    expect(u).toBe('otpauth://totp/Fisusu:%2B2348012345678?secret=JBSWY3DPEHPK3PXP&issuer=Fisusu&algorithm=SHA1&digits=6&period=30');
  });
});
