import type { EventItem, PaymentStatus } from "./heist";

/**
 * Typed frontend-to-FastAPI/MongoDB integration contracts (v1).
 * Mock implementations live in src/services/apiClient.ts; no live network calls
 * or MongoDB connections are active in Phase 6.
 */

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

export interface FeeLineItem {
  eventId: string;
  eventName: string;
  pricingMode: EventItem["pricingMode"];
  unitAmountPaise: number | null;
  quantity: number;
  lineTotalPaise: number | null;
  isFree: boolean;
  isUnknown: boolean;
}

export interface FeeQuoteRequest {
  eventNames: string[];
  teamMembersCount?: number;
  discountCode?: string;
  useSyntheticPreviewPricing?: boolean;
  /** Optional unit amount overrides in paise for confirmed fee calculation / test fixtures */
  feeOverridesPaise?: Record<string, number | null>;
}

export interface FeeQuoteResponse {
  currency: "INR";
  items: FeeLineItem[];
  subtotalPaise: number | null;
  discountPaise: number;
  totalPaise: number | null;
  hasUnknownFees: boolean;
  hasFreeEvents: boolean;
  checkoutAllowed: boolean;
  isSyntheticPreview: boolean;
  formattedTotal: string;
  note: string;
}

export interface RegistrationCreateRequest {
  idempotencyKey: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  department?: string;
  yearOfStudy?: string;
  teamName: string;
  teamMembersCount: number;
  selectedEvents: string[];
  eventSlugs: string[];
  participants: Array<{
    fullName: string;
    college: string;
    department: string;
    yearOfStudy: string;
    email: string;
    phone: string;
  }>;
}

export interface RegistrationParticipant {
  id: string;
  memberIndex: number;
  fullName: string;
  participantCode: string;
}

export interface RegistrationRecordResponse {
  registrationId: string;
  registrationRef: string;
  status: "draft" | "awaiting_payment" | "confirmed" | "cancelled";
  paymentStatus?: PaymentStatus;
  amountPaise?: number;
  teamSize?: number;
  utr?: string | null;
  proofIds?: string[];
  participants?: RegistrationParticipant[];
  fullName: string;
  college: string;
  selectedEvents: string[];
  quote: FeeQuoteResponse;
  createdAt: string;
  isDemoRecord: boolean;
}

export interface PaymentInitiateRequest {
  registrationRef: string;
  method: "static_qr_kpr_charities" | "dynamic_upi_intent";
}

export interface PaymentInitiateResponse {
  paymentRef: string;
  registrationRef: string;
  mode: "static_qr" | "dynamic_upi";
  qrLabel: string;
  upiUriPreview: string | null;
  amountPaise: number | null;
  status: PaymentStatus;
  supportsAutoAmount: boolean;
  supportsAutoVerification: boolean;
  instructions: string[];
}

export interface PaymentStatusResponse {
  paymentRef: string;
  registrationRef: string;
  status: PaymentStatus;
  verifiedByServer: boolean;
  updatedAt: string;
  note: string;
}

export interface DigitalPassResponse {
  registrationId: string;
  participantName: string;
  college: string;
  selectedEvents: string[];
  eventDate: string;
  paymentStatus: PaymentStatus;
  qrToken: string;
  isDemoPass: boolean;
  demoBanner: string;
  issuedAt: string;
  validity: string;
}

export interface ParticipantDashboardResponse {
  isPrototype: boolean;
  participant: {
    name: string;
    college: string;
    department: string;
    yearOfStudy: string;
    registrationId: string;
  };
  registeredEvents: Array<{
    name: string;
    type: string;
    schedule: string;
    venue: string;
    status: string;
  }>;
  paymentStatus: PaymentStatus;
  announcements: Array<{ id: string; title: string; body: string; date: string }>;
  contact: { email: string; phone: string; desk: string };
}

export interface AdminDashboardResponse {
  isPrototype: boolean;
  stats: {
    totalRegistrations: string;
    totalParticipants: string;
    verifiedPayments: string;
    pendingVerification: string;
    revenueLabel: string;
    checkIns: string;
  };
  records: Array<{
    id: string;
    participant: string;
    event: string;
    paymentStatus: PaymentStatus | "awaiting_data";
    passStatus: string;
    updatedAt: string;
  }>;
}

export interface HeistApiClient {
  listEvents(): Promise<EventItem[]>;
  getEvent(id: string): Promise<EventItem | null>;
  quoteFees(request: FeeQuoteRequest): Promise<FeeQuoteResponse>;
  createRegistration(request: RegistrationCreateRequest): Promise<RegistrationRecordResponse>;
  submitPaymentForVerification(
    registrationId: string,
    utr: string,
  ): Promise<{ payment_id: string; status: string; utr: string; amount_paise: number }>;
  getRegistrationStatus(registrationRef: string): Promise<RegistrationRecordResponse | null>;
  initiatePayment(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse>;
  getPaymentStatus(
    paymentRef: string,
    overrideSimulatedStatus?: PaymentStatus,
  ): Promise<PaymentStatusResponse>;
  getDigitalPass(
    registrationId: string,
    snapshot?: {
      fullName?: string;
      college?: string;
      selectedEvents?: string[];
      paymentStatus?: PaymentStatus;
    },
  ): Promise<DigitalPassResponse>;
  getParticipantDashboard(snapshot?: {
    fullName?: string;
    college?: string;
    department?: string;
    yearOfStudy?: string;
    selectedEvents?: string[];
    paymentStatus?: PaymentStatus;
  }): Promise<ParticipantDashboardResponse>;
  getAdminDashboard(): Promise<AdminDashboardResponse>;
}
