import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

// Server-only client using the service role key. Never import this in a client component.
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    // Vercel's Supabase link sets SUPABASE_SECRET_KEY. Use it first, then fall back to the service role key.
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) must be set");
    client = createClient(url, key, {
      auth: { persistSession: false },
      // Never let Next.js cache database reads, so edits in Supabase show up straight away.
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  }
  return client;
}

// Public columns only. wwcc_number, email and other private data are never selected here.
export const PUBLIC_TUTOR_COLUMNS =
  "id, slug, name, headline, bio, school, ib_score, atar_equivalent, subjects, rate_cents_per_hour, offers_online, areas, photo_url";

export type Tutor = {
  id: string;
  slug: string;
  name: string;
  headline: string | null;
  bio: string | null;
  school: string | null;
  ib_score: number | null;
  atar_equivalent: number | null;
  subjects: string[];
  rate_cents_per_hour: number;
  offers_online: boolean;
  areas: string | null;
  photo_url: string | null;
};
