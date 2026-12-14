import { BRAND_CONFIG } from "../config/brand";
import { events } from "../data/heist";
import type {
  AdminDashboardResponse,
  DigitalPassResponse,
  FeeQuoteRequest,
  FeeQuoteResponse,
  HeistApiClient,
  ParticipantDashboardResponse,
  PaymentInitiateRequest,
  PaymentInitiateResponse,
  PaymentStatusResponse,
  RegistrationCreateRequest,
  RegistrationParticipant,
  RegistrationRecordResponse,
} from "../types/api";
import type { EventItem, PaymentStatus } from "../types/heist";
import { calculateFeeQuote } from "./feeCalculator";
import { ensureSupabaseSession, supabase } from "./supabaseClient";
import { submitSupabaseRegistration } from "./registrationService";

function mapRegistrationParticipants(rows: unknown): RegistrationParticipant[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row) => typeof row?.id === "string" && Number.isInteger(row.member_index) &&
      typeof row.full_name === "string" && typeof row.participant_code === "string")
    .map((row) => ({
      id: row.id,
      memberIndex: row.member_index,
      fullName: row.full_name,
      participantCode: row.participant_code,
    }))
    .sort((a, b) => a.memberIndex - b.memberIndex);
}

export async function getRegistrationParticipants(registrationRef: string): Promise<RegistrationParticipant[]> {
  await ensureSupabaseSession();
  const { data, error } = await supabase
    .from("registrations")
    .select("participants(id, member_index, full_name, participant_code)")
    .eq("registration_ref", registrationRef)
    .maybeSingle();

  if (error || !data) throw new Error("Unable to load the saved Participant IDs.");
  return mapRegistrationParticipants(data.participants);
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

const inMemoryRegistrations = new Map<string, RegistrationRecordResponse>();
const inMemoryIdempotency = new Map<string, RegistrationRecordResponse>();

/**
 * Prototype mock client matching the future FastAPI + MongoDB (/api/v1) contract.
 * Replace this implementation with fetch-based calls in Phase 7 without changing UI components.
 */
export const mockHeistApi: HeistApiClient = {
  // Future endpoint: GET /api/v1/events
  async listEvents(): Promise<EventItem[]> {
    return events;
  },

  // Future endpoint: GET /api/v1/events/:id
  async getEvent(id: string): Promise<EventItem | null> {
    return events.find((e) => e.id === id) ?? null;
  },

  // Future endpoint: POST /api/v1/registrations/quote
  async quoteFees(request: FeeQuoteRequest): Promise<FeeQuoteResponse> {
    return calculateFeeQuote(request);
  },

  // Future endpoint: POST /api/v1/registrations (enforces idempotencyKey)
  async createRegistration(
    request: RegistrationCreateRequest,
  ): Promise<RegistrationRecordResponse> {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
    if (!supabaseUrl || !publishableKey) {
      throw new Error("Supabase URL or publishable key is not configured.");
    }

    const session = await ensureSupabaseSession();
    const accessToken = session?.access_token;
    if (!accessToken) {
      throw new Error("Authentication session required before registration.");
    }

    const res = await fetch(`${supabaseUrl}/functions/v1/register-participant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: publishableKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        idempotencyKey: request.idempotencyKey,
        teamName: request.teamName,
        teamSize: request.teamMembersCount,
        eventSlugs: request.eventSlugs ?? [],
        participants: request.participants.map((p) => ({
          full_name: p.fullName,
          college: p.college,
          department: p.department,
          year_of_study: p.yearOfStudy,
          email: p.email,
          phone: p.phone,
        })),
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload?.registration_id || !payload?.registration_ref) {
      throw new Error(payload?.error || `Registration failed (${res.status})`);
    }

    let amountPaise: unknown = payload.amount_paise;
    let teamSize: unknown = payload.team_size;
    let paymentStatus = payload.payment_status;
    let registrationStatus = payload.status;

    // Older register-participant deployments return only the registration identifiers.
    if (!isPositiveSafeInteger(amountPaise) || !isPositiveSafeInteger(teamSize)) {
      const { data: stored, error } = await supabase
        .from("registrations")
        .select("status, team_size, payments(status, amount_paise)")
        .eq("id", payload.registration_id)
        .eq("registration_ref", payload.registration_ref)
        .maybeSingle();

      if (error) {
        throw new Error("The server could not load your saved checkout details. Please try again.");
      }

      if (stored) {
        const payment = Array.isArray(stored.payments) ? stored.payments[0] : stored.payments;
        amountPaise = payment?.amount_paise;
        teamSize = stored.team_size;
        paymentStatus = payment?.status ?? paymentStatus;
        registrationStatus = stored.status;
      }
    }

    if (!isPositiveSafeInteger(amountPaise) || !isPositiveSafeInteger(teamSize)) {
      throw new Error("Payment is unavailable because the server could not confirm the payable amount or team size.");
    }

    const quote = calculateFeeQuote({ eventNames: request.selectedEvents, teamMembersCount: request.teamMembersCount });
    return {
      registrationId: payload.registration_id,
      registrationRef: payload.registration_ref,
      participants: mapRegistrationParticipants(payload.participants),
      status: registrationStatus ?? "awaiting_payment",
      paymentStatus: (paymentStatus ?? "created") as RegistrationRecordResponse["paymentStatus"],
      amountPaise,
      teamSize,
      createdAt: new Date().toISOString(),
      quote,
    } as RegistrationRecordResponse;
  },

  async submitPaymentForVerification(
    registrationId: string,
    utr: string,
  ): Promise<{ payment_id: string; status: string; utr: string; amount_paise: number }> {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
    if (!supabaseUrl || !publishableKey) {
      throw new Error("Supabase URL or publishable key is not configured.");
    }
    const { ensureSupabaseSession } = await import("./supabaseClient");
    const session = await ensureSupabaseSession();
    const res = await fetch(`${supabaseUrl}/functions/v1/submit-payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: publishableKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ registration_id: registrationId, utr }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload?.error || `Payment submission failed (${res.status})`);
    }
    return payload as { payment_id: string; status: string; utr: string; amount_paise: number };
  },

  async getRegistrationStatus(registrationRef: string): Promise<RegistrationRecordResponse | null> {
    const { ensureSupabaseSession, supabase } = await import("./supabaseClient");
    await ensureSupabaseSession();
    const { data, error } = await supabase
      .from("registrations")
      .select("id, registration_ref, status, team_size, created_at, payments(status, amount_paise, utr), payment_proofs(id, upload_verified)")
      .eq("registration_ref", registrationRef)
      .maybeSingle();
    if (error) {
      throw new Error(error.message || "Unable to fetch registration status.");
    }
    if (!data) return null;
    const paymentRows = (data as { payments?: Array<{ status: string; amount_paise: number | null; utr: string | null }> | { status: string; amount_paise: number | null; utr: string | null } | null }).payments;
    const paymentRow = Array.isArray(paymentRows) ? paymentRows[0] : paymentRows;
    const paymentStatus = (paymentRow?.status ?? "created") as RegistrationRecordResponse["paymentStatus"];
    const proofRows = ((data as { payment_proofs?: Array<{ id: string; upload_verified: boolean }> }).payment_proofs ?? [])
      .filter((p) => p.upload_verified)
      .map((p) => p.id);
    return {
      registrationId: data.id,
      registrationRef: data.registration_ref,
      status: (paymentStatus === "verified" ? "confirmed" : data.status) as RegistrationRecordResponse["status"],
      paymentStatus,
      amountPaise: paymentRow?.amount_paise ?? undefined,
      teamSize: (data as { team_size?: number }).team_size,
      utr: paymentRow?.utr ?? null,
      proofIds: proofRows,
      createdAt: data.created_at,
    } as RegistrationRecordResponse;
  },

  // Future endpoint: POST /api/v1/payments/initiate
  async initiatePayment(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    const reg = inMemoryRegistrations.get(request.registrationRef);
    const isDynamic = request.method === "dynamic_upi_intent";
    return {
      paymentRef: `PAY-SIM-${request.registrationRef}`,
      registrationRef: request.registrationRef,
      mode: isDynamic ? "dynamic_upi" : "static_qr",
      qrLabel: isDynamic ? "FUTURE DYNAMIC UPI INTENT" : "KPR CHARITIES // PERMANENT STATIC QR",
      upiUriPreview: null, // Never emit live financial UPI intents during frontend prototype phase
      amountPaise: reg?.quote.totalPaise ?? null,
      status: "pending",
      supportsAutoAmount: false,
      supportsAutoVerification: false,
      instructions: [
        "1. Scan the official KPR Charities permanent UPI QR code when live registration opens.",
        "2. Static QR requires manual amount entry and server-side reconciliation (not auto-verified).",
        "3. Future FastAPI webhook integration will update payment status automatically.",
      ],
    };
  },

  // Future endpoint: GET /api/v1/payments/:paymentRef/status
  async getPaymentStatus(
    paymentRef: string,
    overrideSimulatedStatus: PaymentStatus = "pending",
  ): Promise<PaymentStatusResponse> {
    const registrationRef = paymentRef.replace("PAY-SIM-", "");
    return {
      paymentRef,
      registrationRef,
      status: overrideSimulatedStatus,
      verifiedByServer: false,
      updatedAt: new Date().toISOString(),
      note: "Simulation status only — client buttons cannot verify real financial transactions.",
    };
  },

  // Future endpoint: GET /api/v1/passes/:registrationId
  async getDigitalPass(registrationId, snapshot): Promise<DigitalPassResponse> {
    return {
      registrationId: registrationId || `${BRAND_CONFIG.registrationRefPrefix}-001`,
      participantName: snapshot?.fullName?.trim() || "YOUR NAME",
      college: snapshot?.college?.trim() || "INSTITUTION TBA",
      selectedEvents: snapshot?.selectedEvents ?? [],
      eventDate: "DATE TO BE ANNOUNCED",
      paymentStatus: snapshot?.paymentStatus ?? "pending",
      // Opaque signed token placeholder — intentionally contains ZERO personal info
      qrToken: `${BRAND_CONFIG.tokenPrefix}:${registrationId || `${BRAND_CONFIG.registrationRefPrefix}-001`}:DEMO-SIG-ONLY`,
      isDemoPass: true,
      demoBanner: "DEMO — NOT VALID FOR ENTRY",
      issuedAt: new Date().toISOString(),
      validity: "VALIDITY // EVENT DAY (SIMULATION)",
    };
  },

  // Future endpoint: GET /api/v1/dashboard/participant
  async getParticipantDashboard(snapshot): Promise<ParticipantDashboardResponse> {
    const chosen = snapshot?.selectedEvents ?? [];
    return {
      isPrototype: true,
      participant: {
        name: snapshot?.fullName?.trim() || "Demo Recruit",
        college: snapshot?.college?.trim() || "KPRIET (Demo)",
        department: snapshot?.department?.trim() || "Computer Science & Engineering",
        yearOfStudy: snapshot?.yearOfStudy?.trim() || "III Year",
        registrationId: `${BRAND_CONFIG.registrationRefPrefix}-001`,
      },
      registeredEvents: (chosen.length > 0 ? chosen : ["PapersPark"]).map((eventName) => {
        const match = events.find((e) => e.name === eventName);
        return {
          name: match?.name ?? eventName,
          type: match?.type ?? "Technical",
          schedule: match?.schedule ?? "SCHEDULE TBA",
          venue: match?.venue ?? "TBA",
          status:
            snapshot?.paymentStatus === "verified" ? "Simulated Verified" : "Awaiting Payment",
        };
      }),
      paymentStatus: snapshot?.paymentStatus ?? "pending",
      announcements: [
        {
          id: "ann-1",
          title: "Official Schedule & Venues Pending",
          body: "Confirmed symposium dates, venues, and fee tables will publish upon college sign-off.",
          date: "PROTOTYPE NOTICE",
        },
        {
          id: "ann-2",
          title: "KPR Charities UPI Integration",
          body: "Permanent KPR Charities QR preview is active in simulation mode; live reconciliation awaits FastAPI backend.",
          date: "SYSTEM",
        },
      ],
      contact: {
        email: "Official contact email TBA",
        phone: "Coordinator desk TBA",
        desk: "KPRIET Symposium Operations Desk",
      },
    };
  },

  // Future endpoint: GET /api/v1/dashboard/admin
  async getAdminDashboard(): Promise<AdminDashboardResponse> {
    return {
      isPrototype: true,
      stats: {
        totalRegistrations: "--",
        totalParticipants: "--",
        verifiedPayments: "--",
        pendingVerification: "--",
        revenueLabel: "TBA",
        checkIns: "--",
      },
      records: [
        {
          id: "REC-01",
          participant: "Sample registration",
          event: "PapersPark",
          paymentStatus: "awaiting_data",
          passStatus: "Not configured",
          updatedAt: "—",
        },
        {
          id: "REC-02",
          participant: "Event allocation",
          event: "Pixel Perfect",
          paymentStatus: "pending",
          passStatus: "Pending verification",
          updatedAt: "—",
        },
        {
          id: "REC-03",
          participant: "Payment record (Static QR)",
          event: "InnovateX",
          paymentStatus: "pending",
          passStatus: "Awaiting reconciliation",
          updatedAt: "—",
        },
        {
          id: "REC-04",
          participant: "Entry authorization",
          event: "TreasureByte",
          paymentStatus: "created",
          passStatus: "Not configured",
          updatedAt: "—",
        },
      ],
    };
  },
};
