import type {
  RegistrationCreateRequest,
  RegistrationRecordResponse,
} from "../types/api";
import { calculateFeeQuote } from "./feeCalculator";
import { ensureSupabaseSession, supabase } from "./supabaseClient";

interface SubmitRegistrationResponse {
  registration_id: string;
  registration_ref: string;
  status: "awaiting_payment";
}

export async function submitSupabaseRegistration(
  request: RegistrationCreateRequest,
): Promise<RegistrationRecordResponse> {
  await ensureSupabaseSession();

  const { data, error } = await supabase.rpc("submit_registration", {
    p_idempotency_key: request.idempotencyKey,
    p_team_name: request.teamName,
    p_team_size: request.teamMembersCount,
    p_participants: request.participants,
    p_event_slugs: request.eventSlugs,
  });

  if (error) throw error;

  const response = data as SubmitRegistrationResponse | null;
  if (!response?.registration_id || !response.registration_ref) {
    throw new Error("Supabase returned an invalid registration response.");
  }

  return {
    registrationId: response.registration_id,
    registrationRef: response.registration_ref,
    status: response.status,
    fullName: request.fullName,
    college: request.college,
    selectedEvents: request.selectedEvents,
    quote: calculateFeeQuote({
      eventNames: request.selectedEvents,
      teamMembersCount: request.teamMembersCount,
    }),
    createdAt: new Date().toISOString(),
    isDemoRecord: false,
  };
}
