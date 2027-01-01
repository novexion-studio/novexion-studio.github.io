/**
 * NOVEXION - Supabase Client
 * Authentication connection
 */

import { createClient } from
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Supabase project settings
const SUPABASE_URL = "https://dioaprlfeojpkjwylqjk.supabase.co/";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_a3Q4Z8oJp72g7XJrJ-GCVA_FmO8JatR";

// Initialize Supabase
export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);