import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? (f === '__tests__' ? [] : walk(p)) : /\.(tsx?|css)$/.test(f) ? [p] : [];
  });

const files = walk(join(__dirname, '..')).map((p) => ({ p, s: readFileSync(p, 'utf8') }));

// Guards against the mistakes this project already had once: old prices, and claims that imply real customers or revenue.
describe('site copy', () => {
  it('never shows an old price or the removed plan name', () => {
    for (const { p, s } of files) {
      expect(s, p).not.toMatch(/\$(19|49)(\b|\/)/);
      expect(s, p).not.toMatch(/\bAdvance plan\b/i);
    }
  });

  it('never claims real payments, revenue or paying customers', () => {
    for (const { p, s } of files) {
      expect(s, p).not.toMatch(/\b(paying (customers|users)|real payments?|monthly recurring|MRR)\b/i);
    }
  });

  it('has no leftover fake-statistics wording from the old landing page', () => {
    for (const { p, s } of files) {
      expect(s, p).not.toMatch(/\b300% (average )?ROI\b|\b25,000\+|\b95% (client )?satisfaction\b|SOC ?2 compliant/i);
    }
  });
});
