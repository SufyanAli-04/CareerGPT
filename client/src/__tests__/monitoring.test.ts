import { describe, it, expect } from 'vitest';
import { scrubEvent } from '../monitoring/scrub';
import { initMonitoring, reportError } from '../monitoring';

describe('browser error reports', () => {
  it('strip the user, query strings, hash fragments, breadcrumbs and device details', () => {
    const clean = scrubEvent({
      user: { email: 'a@b.co' },
      request: { url: 'https://site.app/reset-password?token=SECRET#frag', headers: { cookie: 'x' } },
      breadcrumbs: [{ message: 'click' }],
      contexts: { device: { model: 'x' }, os: { name: 'Windows' } },
    } as any) as any;
    expect(clean.user).toBeUndefined();
    expect(clean.request).toEqual({ url: 'https://site.app/reset-password' });
    expect(JSON.stringify(clean)).not.toContain('SECRET');
    expect(clean.breadcrumbs).toEqual([]);
    expect(clean.contexts.device).toBeUndefined();
    expect(clean.contexts.os.name).toBe('Windows');
  });

  it('does nothing and never throws when no DSN is configured', () => {
    expect(() => { initMonitoring(); reportError(new Error('boom')); }).not.toThrow();
  });
});
