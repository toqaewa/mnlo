import { createClient } from '@supabase/supabase-js';
import type { Database } from './database';

export const supabase = __MNLO_SUPABASE__
  ? createClient<Database>(__MNLO_SUPABASE__.url, __MNLO_SUPABASE__.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
