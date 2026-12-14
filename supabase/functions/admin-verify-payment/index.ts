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

    const body = await req.json();
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    if (body.action === "reject") {
      const reason = typeof body.rejection_reason === "string" ? body.rejection_reason.trim() : "";
      if (reason.length < 4) {
        return jsonResponse({ error: "A rejection_reason (min 4 characters) is required" }, 400);
      }
      const { data: rejectedRow, error } = await adminClient
        .from("payments")
        .update({
          status: "failed",
          rejection_reason: reason,
          verified_by: user.id,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("registration_id", body.registration_id)
        .eq("status", "pending")
        .select("id, status")
        .maybeSingle();
      if (error) return jsonResponse({ error: error.message }, 400);
      if (!rejectedRow) {
        return jsonResponse(
          { error: "Only pending payments can be rejected; verified or non-pending payments cannot be rejected." },
          409,
        );
      }
      return jsonResponse({ status: "failed", registration_id: body.registration_id, rejection_reason: reason }, 200);
    }

    const { data, error } = await adminClient.rpc("verify_pentafest_payment", {
      p_registration_id: body.registration_id,
      p_amount_paise: body.amount_paise,
      p_admin_id: user.id,
      p_bank_utr: body.bank_utr,
    });
    if (error) return jsonResponse({ error: error.message }, 400);
    return jsonResponse(data, 200);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
