export type SupabaseConfig = { url: string; key: string };

function isPublicKey(key: string) {
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) return true;

  const parts = key.split('.');
  const payload = parts[1];
  if (parts.length !== 3 || !payload || !parts.every((part) => /^[\w-]+$/.test(part))) {
    return false;
  }

  try {
    // Read the legacy key's role to prevent bundling a privileged key.
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))?.role === 'anon';
  } catch {
    return false;
  }
}

export function readSupabaseConfig(env: Record<string, string | undefined>): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url && !key) return null;
  if (!url || !key) {
    throw new Error('Укажите обе переменные: VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
  if (!isPublicKey(key)) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY должен содержать публичный ключ Supabase.');
  }

  const parsed = URL.parse(url);
  const localHttp = parsed?.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (!parsed || (parsed.protocol !== 'https:' && !localHttp) ||
      parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Укажите корректный HTTPS-адрес проекта Supabase в VITE_SUPABASE_URL.');
  }

  return { url, key };
}
