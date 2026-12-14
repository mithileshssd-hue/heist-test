import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user || user.app_metadata?.role !== "admin") {
      return jsonResponse({ error: "Authorized administrator session required" }, 403);
    }

    const { pass_token, action } = await req.json();
    if (typeof pass_token !== "string" || !pass_token.startsWith("PF27-PASS-")) {
      return jsonResponse({ error: "Invalid PF27-PASS token format" }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: passRow, error } = await adminClient
      .from("entry_passes")
      .select("id, registration_id, status, issued_at, checked_in_at, checked_in_by, registrations(registration_ref, team_name, team_size, status)")
      .eq("pass_token", pass_token)
      .maybeSingle();

    if (error || !passRow) {
      return jsonResponse({ error: "Entry pass not found" }, 404);
    }
    if (passRow.status === "revoked") {
      return jsonResponse({ error: "Entry pass has been revoked" }, 403);
    }

    if (action === "check_in") {
      if (passRow.checked_in_at) {
        return jsonResponse({ error: "Entry pass already checked in" }, 409);
      }
      const nowIso = new Date().toISOString();
      const { data: updated, error: updateError } = await adminClient
        .from("entry_passes")
        .update({ checked_in_at: nowIso, checked_in_by: user.id })
        .eq("id", passRow.id)
        .eq("status", "issued")
        .is("checked_in_at", null)
        .select("id, checked_in_at, checked_in_by")
        .maybeSingle();

      if (updateError || !updated) {
        return jsonResponse({ error: "Duplicate or concurrent check-in rejected" }, 409);
      }
      return jsonResponse({ valid: true, checked_in: true, pass: { ...passRow, ...updated } }, 200);
    }

    return jsonResponse({ valid: true, pass: passRow }, 200);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
