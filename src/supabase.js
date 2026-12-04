import { createClient } from '@supabase/supabase-js'

// Publishable key: safe in the browser, access is enforced by row level security.
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY)
