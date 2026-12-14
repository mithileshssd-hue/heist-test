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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: "Authentication required" }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: rateAllowed, error: rateError } = await adminClient.rpc(
      "check_payment_rate_limit",
      { p_user_id: user.id },
    );
    if (rateError) {
      return jsonResponse({ error: "Rate limit check failed" }, 500);
    }
    if (!rateAllowed) {
      return jsonResponse({ error: "Too many payment submission attempts. Please try again later." }, 429);
    }

    const body = await req.json();
    const { data, error } = await adminClient.rpc("submit_pentafest_payment", {
      p_registration_id: body.registration_id,
      p_owner_id: user.id,
      p_utr: body.utr,
    });
    if (error) {
      return jsonResponse({ error: error.message }, 400);
    }

    return jsonResponse(data, 200);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
