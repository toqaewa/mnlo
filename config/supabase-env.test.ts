import { describe, expect, it } from 'vitest';
import { readSupabaseConfig } from './supabase-env';

const url = 'https://mnlo.example';
const publishableKey = 'sb_publishable_test';

function config(key: string, projectUrl = url) {
  return readSupabaseConfig({
    VITE_SUPABASE_URL: projectUrl,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
  });
}

function legacyKey(role: string) {
  const payload = Buffer.from(JSON.stringify({ role })).toString('base64url');
  return `header.${payload}.signature`;
}

describe('Supabase build configuration', () => {
  it('accepts a publishable key and a legacy anon key', () => {
    expect(config(publishableKey)).toEqual({ url, key: publishableKey });
    const key = legacyKey('anon');
    expect(config(key)).toEqual({ url, key });
  });

  it.each(['sb_secret_fake', legacyKey('service_role'), 'invalid'])(
    'rejects a privileged or malformed key',
    (key) => expect(() => config(key)).toThrow('публичный ключ'),
  );

  it('allows a closed, unconfigured build and rejects partial config', () => {
    expect(readSupabaseConfig({})).toBeNull();
    expect(() => config('')).toThrow('обе переменные');
  });

  it('allows plain HTTP only for local development and rejects URL credentials', () => {
    expect(config(publishableKey, 'http://127.0.0.1:54321')?.url).toBe('http://127.0.0.1:54321');
    expect(() => config(publishableKey, 'http://mnlo.example')).toThrow('HTTPS');
    expect(() => config(publishableKey, 'https://user:password@mnlo.example')).toThrow('HTTPS');
  });
});
