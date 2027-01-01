import { describe, expect, it } from 'vitest';
import { createNonce, dashboardCsp } from './csp';

describe('security csp', () => {
  it('menyertakan direktif ketat berbasis nonce tanpa unsafe-eval di produksi', () => {
    const csp = dashboardCsp('test-nonce', false);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("'nonce-test-nonce'");
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it('menyertakan unsafe-eval hanya saat mode development', () => {
    expect(dashboardCsp('dev-nonce', true)).toContain("'unsafe-eval'");
  });

  it('membuat nonce unik setiap panggilan', () => {
    expect(createNonce()).not.toBe(createNonce());
  });
});
