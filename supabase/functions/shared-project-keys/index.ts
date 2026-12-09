/**
 * Returns shared-project service role keys to an active admin session.
 *
 * Secrets (Edge Function secrets on the registry project, never VITE_ vars):
 *   SHARED_PROJECT_1_SERVICE_KEY
 *   SHARED_PROJECT_2_SERVICE_KEY
 *   SHARED_PROJECT_3_SERVICE_KEY
 *
 * verify_jwt stays on (platform default). This handler still checks
 * public.is_active_admin() so a signed-in non-admin receives no keys.
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const SECRET_BY_PROJECT: Record<string, string> = {
  "project-1": "SHARED_PROJECT_1_SERVICE_KEY",
  "project-2": "SHARED_PROJECT_2_SERVICE_KEY",
  "project-3": "SHARED_PROJECT_3_SERVICE_KEY",
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return json({ error: "Missing authorization" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) {
    return json({ error: "Registry function is missing its Supabase URL or anon key" }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_active_admin");
  if (adminError || isAdmin !== true) {
    return json({ error: "Active admin access is required" }, 403);
  }

  const keys: Record<string, string> = {};
  for (const [projectId, secretName] of Object.entries(SECRET_BY_PROJECT)) {
    const value = Deno.env.get(secretName);
    if (typeof value === "string" && value.length > 0) {
      keys[projectId] = value;
    }
  }

  return json({ keys }, 200);
});
