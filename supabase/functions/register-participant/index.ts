import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { idempotencyKey, teamName, teamSize, eventSlugs, participants } = body;

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: rateAllowed, error: rateError } = await adminClient.rpc(
      "check_registration_rate_limit",
      { p_user_id: user.id },
    );

    if (rateError) {
      return new Response(JSON.stringify({ error: "Rate limit check failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!rateAllowed) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedParticipants = Array.isArray(participants)
      ? participants.map((p: Record<string, unknown>) => ({
          full_name: String(p.full_name ?? p.fullName ?? "").trim(),
          college: String(p.college ?? "").trim(),
          department: String(p.department ?? "").trim(),
          year_of_study: String(p.year_of_study ?? p.yearOfStudy ?? "").trim(),
          email: String(p.email ?? "").trim().toLowerCase(),
          phone: String(p.phone ?? "").trim(),
        }))
      : [];

    if (
      normalizedParticipants.length !== teamSize ||
      normalizedParticipants.some(
        (p) => !p.full_name || !p.college || !p.department || !p.year_of_study || !p.email || !p.phone,
      )
    ) {
      return new Response(
        JSON.stringify({ error: "All six participant fields (full_name, college, department, year_of_study, email, phone) are required for every member." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data, error } = await adminClient.rpc("create_pentafest_registration", {
      p_owner_id: user.id,
      p_idempotency_key: idempotencyKey,
      p_team_name: teamName,
      p_team_size: teamSize,
      p_event_slugs: eventSlugs,
      p_participants: normalizedParticipants,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resolvedTeamSize =
      typeof data?.team_size === "number" ? data.team_size : null;
    let resolvedAmountPaise =
      typeof data?.amount_paise === "number" ? data.amount_paise : null;

    if (
      (resolvedTeamSize === null || resolvedAmountPaise === null) &&
      data?.registration_id
    ) {
      const { data: regRow } = await adminClient
        .from("registrations")
        .select("team_size, payments(amount_paise)")
        .eq("id", data.registration_id)
        .single();

      if (regRow) {
        if (resolvedTeamSize === null && typeof regRow.team_size === "number") {
          resolvedTeamSize = regRow.team_size;
        }
        const paymentRow = Array.isArray(regRow.payments)
          ? regRow.payments[0]
          : regRow.payments;
        if (
          resolvedAmountPaise === null &&
          typeof paymentRow?.amount_paise === "number"
        ) {
          resolvedAmountPaise = paymentRow.amount_paise;
        }
      }
    }

    if (resolvedTeamSize === null || resolvedAmountPaise === null) {
      return new Response(
        JSON.stringify({
          error:
            "Authoritative team_size or amount_paise missing from stored registration/payment records.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
        ...(data && typeof data === "object" ? data : {}),
        team_size: resolvedTeamSize,
        amount_paise: resolvedAmountPaise,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
