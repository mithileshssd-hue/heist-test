import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  mountVaultEntranceAnimation,
  mountVaultOpeningSequence,
  mountVaultStageTransition,
} from "../animations/timelines";
import Button from "../components/ui/Button";
import CinematicVaultDoor from "../components/ui/CinematicVaultDoor";
import { CharacterPlaceholder } from "../components/ui/CharacterSlot";
import Eyebrow from "../components/ui/Eyebrow";
import Icon from "../components/ui/Icon";
import { BRAND_CONFIG } from "../config/brand";
import { registrationFieldSpecs, yearOfStudyOptions } from "../data/heist";
import type { RegistrationSnapshot } from "../hooks/useQueryRoute";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { getRegistrationParticipants, mockHeistApi } from "../services/apiClient";
import type { RegistrationParticipant } from "../types/api";
import { getAllOperations, resolveCanonicalEventTitle } from "../services/eventService";
import { calculateFeeQuote, formatMinorInr } from "../services/feeCalculator";
import {
  getPaymentProofViewUrl,
  uploadPaymentProof,
  validatePaymentProofFile,
} from "../services/paymentProofService";
import { soundEngine } from "../services/soundEngine";
import { ensureSupabaseSession } from "../services/supabaseClient";
import type {
  EventType,
  PaymentStatus,
  RegistrationFormState,
  TeamMemberEntry,
  View,
} from "../types/heist";

const PAYMENT_QR_BY_AMOUNT = new Map([
  [29900, "/images/payment/heist_qr_1.png"],
  [59800, "/images/payment/heist_qr_2.png"],
  [89700, "/images/payment/heist_qr_3.png"],
  [119600, "/images/payment/heist_qr_4.png"],
  [149500, "/images/payment/heist_qr_5.png"],
]);

const VAULT_SESSION_KEY = "heist_seen_vault_intro";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(\+?91[-\s]?)?[6-9]\d{9}$/;

const EMPTY_TEAM_MEMBER: TeamMemberEntry = {
  fullName: "",
  college: "",
  department: "",
  yearOfStudy: "",
  email: "",
  phone: "",
};

function createEmptyTeamMember(): TeamMemberEntry {
  return { ...EMPTY_TEAM_MEMBER };
}

function participantToTeamMember(draft: RegistrationFormState): TeamMemberEntry {
  return {
    fullName: draft.fullName,
    college: draft.college,
    department: draft.department,
    yearOfStudy: draft.yearOfStudy,
    email: draft.email,
    phone: draft.phone,
  };
}

function hasMemberData(member: TeamMemberEntry): boolean {
  return Object.values(member).some((value) => value.trim().length > 0);
}

function teamMembersEqual(a: TeamMemberEntry, b: TeamMemberEntry): boolean {
  return (
    a.fullName === b.fullName &&
    a.college === b.college &&
    a.department === b.department &&
    a.yearOfStudy === b.yearOfStudy &&
    a.email === b.email &&
    a.phone === b.phone
  );
}

const REGISTRATION_STEPS = [
  { num: "01", label: "Participant" },
  { num: "02", label: "Events" },
  { num: "03", label: "Team" },
  { num: "04", label: "Review" },
  { num: "05", label: "Payment" },
  { num: "06", label: "Portal Access" },
] as const;

const PAYMENT_STATUS_META: Record<
  "created" | "pending" | "verified" | "failed" | "expired",
  {
    badge: string;
    title: string;
    detail: string;
    toneClass: string;
  }
> = {
  created: {
    badge: "AWAITING PAYMENT (DEMO)",
    title: "DEMO: AWAITING PAYMENT",
    detail:
      "Registration reference initialized. Payment has not yet been submitted. Live collection unlocks in Phase 8.",
    toneClass: "status-awaiting",
  },
  pending: {
    badge: "VERIFICATION PENDING (DEMO)",
    title: "DEMO: VERIFICATION PENDING",
    detail:
      "Simulated transaction marked for manual organizer reconciliation. Client UTR entry never auto-verifies payment.",
    toneClass: "status-pending",
  },
  verified: {
    badge: "PAYMENT VERIFIED — DEMO MODE",
    title: "DEMO: SIMULATED VERIFIED",
    detail:
      "Demonstration state only. Official financial settlement and valid entry credentials require Phase 8 backend webhooks.",
    toneClass: "status-verified",
  },
  failed: {
    badge: "PAYMENT FAILED (DEMO)",
    title: "DEMO: PAYMENT FAILED",
    detail: "Simulated failed transaction state active for testing retry and recovery behavior.",
    toneClass: "status-failed",
  },
  expired: {
    badge: "PAYMENT EXPIRED (DEMO)",
    title: "DEMO: SESSION EXPIRED",
    detail:
      "Simulated expired payment window. Re-initiate a fresh attempt in Phase 8 live mode or reset demo state below.",
    toneClass: "status-expired",
  },
};

function Field({
  id,
  label,
  placeholder,
  type = "text",
  autoComplete,
  required = true,
  value,
  error,
  readOnly = false,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  value: string;
  error?: string;
  readOnly?: boolean;
  onChange: (value: string) => void;
}) {
  const errorId = `${id}-error`;
  return (
    <label className={`field ${error ? "field-invalid" : ""}`} htmlFor={id}>
      <span>
        {label}
        {required && (
          <abbr className="field-required" title="Required">
            *
          </abbr>
        )}
      </span>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        readOnly={readOnly}
        aria-required={required ? "true" : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <small className="field-error" id={errorId} role="alert">
          {error}
        </small>
      )}
    </label>
  );
}

function FormStepHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="vault-step-panel" aria-label={title}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="display vault-step-title" tabIndex={-1}>
        {title}
      </h1>
      {subtitle && <p className="vault-step-subtitle">{subtitle}</p>}
      {children}
    </section>
  );
}

export default function RegisterVaultPage({
  setView,
  onOpenEvent,
  initialStep = 0,
  draft,
  onDraftChange,
  onVerified,
}: {
  setView: (v: View) => void;
  onOpenEvent?: (eventId: string) => void;
  initialStep?: number;
  draft: RegistrationFormState;
  onDraftChange: React.Dispatch<React.SetStateAction<RegistrationFormState>>;
  onVerified?: (snapshot: RegistrationSnapshot) => void;
}) {
  const reducedMotion = useReducedMotion();
  const initialSeenInSession =
    typeof window !== "undefined" && window.sessionStorage.getItem(VAULT_SESSION_KEY) === "1";

  const [vaultOpen, setVaultOpen] = useState<boolean>(
    initialStep > 0 || reducedMotion,
  );
  const [step, setStep] = useState<number>(initialStep > 0 ? Math.min(6, initialStep) : 1);
  const [vaultPhaseLabel, setVaultPhaseLabel] = useState<string>("CHAMBER SEALED");
  const [vaultRunKey, setVaultRunKey] = useState<number>(0);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [eventFilter, setEventFilter] = useState<"All" | EventType>("All");
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [useSyntheticPricing, setUseSyntheticPricing] = useState<boolean>(false);
  const [discountCode, setDiscountCode] = useState<string>("");
  const [reviewConfirmed, setReviewConfirmed] = useState<boolean>(false);
  const [paymentMode, setPaymentMode] = useState<"static_qr" | "dynamic_upi">("static_qr");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [registrationId, setRegistrationId] = useState<string | null>(null);
  const [confirmedAmountPaise, setConfirmedAmountPaise] = useState<number | null>(null);
  const [confirmedTeamSize, setConfirmedTeamSize] = useState<number | null>(null);
  const paymentQr = confirmedAmountPaise === null ? undefined : PAYMENT_QR_BY_AMOUNT.get(confirmedAmountPaise);
  const [registrationSubmitted, setRegistrationSubmitted] = useState<boolean>(false);
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [paymentProofId, setPaymentProofId] = useState<string | null>(null);
  const [paymentProofStatus, setPaymentProofStatus] = useState<string | null>(null);

  const [portalParticipants, setPortalParticipants] = useState<RegistrationParticipant[]>([]);
  const [participantLoadState, setParticipantLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [participantLoadAttempt, setParticipantLoadAttempt] = useState(0);

  useEffect(() => {
    if (step !== 6 || !vaultOpen) return;
    let cancelled = false;
    setParticipantLoadState("loading");
    void getRegistrationParticipants(draft.registrationRef).then((participants) => {
      if (cancelled) return;
      setPortalParticipants(participants);
      setParticipantLoadState("ready");
    }).catch(() => {
      if (!cancelled) setParticipantLoadState("error");
    });
    return () => { cancelled = true; };
  }, [step, vaultOpen, draft.registrationRef, participantLoadAttempt]);

  const idempotencyKeyRef = useRef<string>(
    `REG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  );
  const rootRef = useRef<HTMLElement | null>(null);
  const hasAutoFocusedInitialInputRef = useRef<boolean>(false);

  const operations = useMemo(() => getAllOperations(), []);

  useEffect(() => {
    onDraftChange((prev) => {
      const targetCount = Math.max(1, Math.min(5, prev.teamMembersCount));
      const currentMembers = prev.teamMembers ?? [];
      const leader = participantToTeamMember(prev);
      const nextMembers = Array.from({ length: targetCount }, (_, index) => {
        if (index === 0) return leader;
        return currentMembers[index] ?? createEmptyTeamMember();
      });

      if (
        currentMembers.length === nextMembers.length &&
        currentMembers.every((member, index) =>
          teamMembersEqual(member, nextMembers[index]),
        )
      ) {
        return prev;
      }

      return { ...prev, teamMembers: nextMembers };
    });
  }, [
    draft.fullName,
    draft.college,
    draft.department,
    draft.yearOfStudy,
    draft.email,
    draft.phone,
    draft.teamMembersCount,
    onDraftChange,
  ]);

  const markVaultOpened = useCallback(() => {
    try {
      window.sessionStorage.setItem(VAULT_SESSION_KEY, "1");
    } catch {
      // Ignore storage quota errors in private browsing contexts
    }
    setVaultOpen(true);
  }, []);

  // CSS vault swing in CinematicVaultDoor controls the reveal
  useEffect(() => {
    if (vaultOpen) return;
    if (reducedMotion) {
      markVaultOpened();
      return;
    }
    soundEngine.playBeatCue("vault");
  }, [vaultOpen, vaultRunKey, reducedMotion, markVaultOpened]);

  // Vault workspace entrance once opened
  useEffect(() => {
    if (!vaultOpen) return;
    return mountVaultEntranceAnimation(rootRef.current);
  }, [vaultOpen]);

  // Stage transitions are handled via lightweight CSS opacity/transform animation on .vault-step-panel

  // Scroll immediately to the top of the registration workspace when switching stages
  useEffect(() => {
    if (!vaultOpen) return;
    const workspace =
      rootRef.current?.querySelector<HTMLElement>(".vault-workspace-shell") ?? rootRef.current;
    if (!workspace) return;
    const nav = document.querySelector<HTMLElement>("header.site-header, nav.navbar");
    const navHeight = nav ? nav.getBoundingClientRect().height : 76;
    const targetTop = Math.max(0, window.scrollY + workspace.getBoundingClientRect().top - navHeight - 12);
    window.scrollTo({ top: targetTop, behavior: "auto" });
  }, [step, vaultOpen]);

  // Automatic Stage 05 registration & payment recovery on page refresh
  useEffect(() => {
    if (step !== 5 || !vaultOpen || !draft.registrationRef || registrationId) return;
    let cancelled = false;
    void mockHeistApi
      .getRegistrationStatus(draft.registrationRef)
      .then((latest) => {
        if (cancelled) return;
        if (!latest) {
          setStatusMessage("Your saved registration could not be found.");
          return;
        }
        setStatusMessage(null);
        setRegistrationId(latest.registrationId);
        setRegistrationSubmitted(true);
        if (typeof latest.amountPaise === "number") setConfirmedAmountPaise(latest.amountPaise);
        if (typeof latest.teamSize === "number") setConfirmedTeamSize(latest.teamSize);
        setPaymentProofId(latest.proofIds?.[0] ?? null);
        onDraftChange((prev) => ({
          ...prev,
          payment: latest.paymentStatus ?? prev.payment,
          txReference: latest.utr ?? prev.txReference,
        }));
        if (latest.paymentStatus === "pending" || latest.paymentStatus === "verified") setStep(6);
      })
      .catch(() => {
        if (!cancelled) setStatusMessage("Unable to load your saved registration. Refresh the page to retry.");
      });
    return () => {
      cancelled = true;
    };
  }, [step, vaultOpen, draft.registrationRef, registrationId, onDraftChange]);

  // Focus first required input upon first reveal on Step 1; focus heading on subsequent step transitions
  useEffect(() => {
    if (!vaultOpen) return;
    const id = window.setTimeout(() => {
      if (step === 1 && !hasAutoFocusedInitialInputRef.current && initialStep === 0) {
        hasAutoFocusedInitialInputRef.current = true;
        const firstInput = rootRef.current?.querySelector<HTMLInputElement>("#reg-fullname");
        if (firstInput) {
          firstInput.focus({ preventScroll: true });
          return;
        }
      }
      const heading = rootRef.current?.querySelector<HTMLElement>(".vault-step-title");
      heading?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(id);
  }, [step, vaultOpen, initialStep]);

  const handleSkipVault = useCallback(() => {
    markVaultOpened();
  }, [markVaultOpened]);

  const handleReplayVault = useCallback(() => {
    setVaultPhaseLabel("CHAMBER SEALED");
    setVaultOpen(false);
    setVaultRunKey((k) => k + 1);
  }, []);

  const updateField = <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K],
  ) => {
    onDraftChange((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleOperation = (eventTitle: string) => {
    const canonical = resolveCanonicalEventTitle(eventTitle) ?? eventTitle;
    const exists = draft.selectedEvents.some(
      (item) => item.toLowerCase() === canonical.toLowerCase(),
    );
    if (!exists && draft.selectedEvents.length >= 3) {
      setErrors({
        selectedEvents: "Select exactly three events. Remove one before adding another.",
      });
      return;
    }

    onDraftChange((prev) => {
      const currentExists = prev.selectedEvents.some(
        (item) => item.toLowerCase() === canonical.toLowerCase(),
      );
      const nextSelected = currentExists
        ? prev.selectedEvents.filter((item) => item.toLowerCase() !== canonical.toLowerCase())
        : [...prev.selectedEvents, canonical];
      return { ...prev, selectedEvents: nextSelected };
    });
    setReviewConfirmed(false);
    setErrors((prev) => {
      if (!prev.selectedEvents) return prev;
      const next = { ...prev };
      delete next.selectedEvents;
      return next;
    });
  };

  const selectedOperations = useMemo(
    () =>
      operations.filter((op) =>
        draft.selectedEvents.some((sel) => sel.toLowerCase() === op.eventTitle.toLowerCase()),
      ),
    [operations, draft.selectedEvents],
  );

  const visibleOperations = useMemo(
    () => (eventFilter === "All" ? operations : operations.filter((op) => op.type === eventFilter)),
    [operations, eventFilter],
  );

  const deferredDraft = useDeferredValue(draft);

  const quote = useMemo(
    () =>
      calculateFeeQuote({
        eventNames: deferredDraft.selectedEvents,
        teamMembersCount: deferredDraft.teamMembersCount,
        discountCode,
        useSyntheticPreviewPricing: useSyntheticPricing,
      }),
    [deferredDraft.selectedEvents, deferredDraft.teamMembersCount, discountCode, useSyntheticPricing],
  );

  const teamMembers = draft.teamMembers ?? [];
  const effectiveLeaderName = draft.fullName.trim();

  const handleTeamSizeChange = (nextSize: number) => {
    const safeSize = Math.max(1, Math.min(5, nextSize));
    if (safeSize < draft.teamMembersCount) {
      const discardedData = teamMembers.slice(safeSize).some(hasMemberData);
      if (
        discardedData &&
        !window.confirm(
          "Reducing the team size will discard populated member details. Continue?",
        )
      ) {
        return;
      }
    }

    onDraftChange((prev) => ({
      ...prev,
      teamMembersCount: safeSize,
      teamMembers: (prev.teamMembers ?? []).slice(0, safeSize),
    }));
  };

  const handleUpdateTeamMember = (
    idx: number,
    field: keyof TeamMemberEntry,
    val: string,
  ) => {
    const nextList = teamMembers.map((member, i) =>
      i === idx ? { ...member, [field]: val } : member,
    );
    onDraftChange((prev) => ({ ...prev, teamMembers: nextList }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[`member_${idx}_${field}`];
      delete next.teamRoster;
      return next;
    });
  };

  const validateDetailsStep = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (registrationFieldSpecs.fullName.required && draft.fullName.trim().length < 2) {
      nextErrors.fullName = "Please enter the participant's full name (minimum 2 characters).";
    }
    if (registrationFieldSpecs.college.required && draft.college.trim().length < 2) {
      nextErrors.college = "Please enter your college or institution name.";
    }
    if (registrationFieldSpecs.department.required && draft.department.trim().length < 2) {
      nextErrors.department = "Please enter your academic department.";
    }
    if (registrationFieldSpecs.yearOfStudy.required && !draft.yearOfStudy.trim()) {
      nextErrors.yearOfStudy = "Please select your current year of study.";
    }

    if (registrationFieldSpecs.email.required && !EMAIL_PATTERN.test(draft.email.trim())) {
      nextErrors.email = "Enter a valid email address (for example: student@college.edu).";
    }

    const phoneRegex = new RegExp(
      registrationFieldSpecs.phone.validationPattern ?? "^(\\+?91[-\\s]?)?[6-9]\\d{9}$",
    );
    if (registrationFieldSpecs.phone.required && !phoneRegex.test(draft.phone.trim())) {
      nextErrors.phone = "Enter a valid 10-digit Indian mobile number (starts with 6-9).";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateEventsStep = (): boolean => {
    const uniqueEvents = new Set(
      draft.selectedEvents.map((eventName) => eventName.toLowerCase()),
    );
    if (draft.selectedEvents.length !== 3 || uniqueEvents.size !== 3) {
      setErrors({
        selectedEvents: "Select exactly three distinct PENTAFEST'27 events to proceed.",
      });
      return false;
    }
    setErrors({});
    return true;
  };

  const validateTeamStep = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const seenEmails = new Set<string>();

    if (draft.teamName.trim().length < 2) {
      nextErrors.teamName = "Enter a team name (minimum 2 characters).";
    }

    if (draft.teamMembersCount < 1 || draft.teamMembersCount > 5) {
      nextErrors.teamMembersCount = "Select a team size between 1 and 5.";
    }

    if (teamMembers.length !== draft.teamMembersCount) {
      nextErrors.teamRoster = "The number of member forms must match the selected team size.";
    }

    teamMembers.forEach((member, idx) => {
      const memberPrefix = `member_${idx}`;
      if (member.fullName.trim().length < 2) {
        nextErrors[`${memberPrefix}_fullName`] = "Enter a full name (minimum 2 characters).";
      }
      if (member.college.trim().length < 2) {
        nextErrors[`${memberPrefix}_college`] = "Enter a college name.";
      }
      if (member.department.trim().length < 2) {
        nextErrors[`${memberPrefix}_department`] = "Enter a department.";
      }
      if (!member.yearOfStudy) {
        nextErrors[`${memberPrefix}_yearOfStudy`] = "Select a year of study.";
      }
      const normalizedEmail = member.email.trim().toLowerCase();
      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        nextErrors[`${memberPrefix}_email`] = "Enter a valid email address.";
      } else if (seenEmails.has(normalizedEmail)) {
        nextErrors[`${memberPrefix}_email`] =
          "Each team member must use a unique email address.";
      } else {
        seenEmails.add(normalizedEmail);
      }
      if (!PHONE_PATTERN.test(member.phone.trim())) {
        nextErrors[`${memberPrefix}_phone`] =
          "Enter a valid 10-digit Indian mobile number.";
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      nextErrors.teamRoster = "Resolve duplicate or incomplete member entries to continue.";
      setErrors(nextErrors);
      return false;
    }

    setErrors({});
    return true;
  };

  const syncVerifiedSnapshot = useCallback(
    (refId: string, nextStatus: PaymentStatus = draft.payment) => {
      onVerified?.({
        registrationId: refId,
        fullName: draft.fullName.trim() || "DEMO PARTICIPANT",
        college: draft.college.trim() || "INSTITUTION TBA",
        department: draft.department.trim(),
        yearOfStudy: draft.yearOfStudy,
        selectedEvents: draft.selectedEvents,
        paymentStatus: nextStatus,
      });
    },
    [draft, onVerified],
  );

  const handleOpenPaymentStage = async (allowTbaDemoPreview = false) => {
    if (!reviewConfirmed) {
      setErrors({
        reviewConfirm: "Confirm that you have reviewed your details and festival conditions above.",
      });
      return;
    }
    if (isSubmitting) return;
    if (quote.hasUnknownFees && !allowTbaDemoPreview) return;

    // An existing registration can resume checkout without creating another one.
    if (registrationId || /^PF27-[A-F0-9]{8}$/i.test(draft.registrationRef)) {
      setErrors({});
      const paymentSubmitted = draft.payment === "pending" || draft.payment === "verified";
      setStatusMessage(registrationId ? null : "Loading your saved registration...");
      setStep(registrationId && paymentSubmitted ? 6 : 5);
      return;
    }

    setIsSubmitting(true);
    setErrors({});
    try {
      const record = await mockHeistApi.createRegistration({
        idempotencyKey: idempotencyKeyRef.current,
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        college: draft.college.trim(),
        department: draft.department.trim(),
        yearOfStudy: draft.yearOfStudy,
        teamName: draft.teamName.trim(),
        teamMembersCount: draft.teamMembersCount,
        selectedEvents: draft.selectedEvents,
        eventSlugs: selectedOperations.map((operation) => operation.id),
        participants: teamMembers.map((member) => ({
          fullName: member.fullName.trim(),
          college: member.college.trim(),
          department: member.department.trim(),
          yearOfStudy: member.yearOfStudy,
          email: member.email.trim(),
          phone: member.phone.trim(),
        })),
      });
      const initialPaymentState: PaymentStatus = record.paymentStatus ?? "created";
      onDraftChange((prev) => ({
        ...prev,
        registrationRef: record.registrationRef,
        payment: initialPaymentState,
      }));
      setRegistrationId(record.registrationId);
      setConfirmedAmountPaise(record.amountPaise ?? null);
      setConfirmedTeamSize(record.teamSize ?? null);
      setRegistrationSubmitted(true);
      syncVerifiedSnapshot(record.registrationRef, initialPaymentState);
      setStatusMessage(
        quote.hasUnknownFees
          ? "Prototype payment boundary opened (OFFICIAL FEES TBA — live payment blocked until Phase 8)."
          : "Registration confirmed. Enter your UTR and select your payment screenshot.",
      );
      setStep(initialPaymentState === "pending" || initialPaymentState === "verified" ? 6 : 5);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Registration submission failed.";
      setStatusMessage(msg);
      setErrors({ submit: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitPayment = async () => {
    const utr = draft.txReference.trim();
    if (
      !registrationId || !utr || (!paymentProofId && !paymentProofFile) ||
      isSubmitting || draft.payment === "pending" || draft.payment === "verified" ||
      draft.payment === "refunded"
    ) return;

    setIsSubmitting(true);
    setStatusMessage(paymentProofId ? "Sending UTR for verification…" : "Uploading payment screenshot…");
    setPaymentProofStatus(null);
    try {
      if (!paymentProofId && paymentProofFile) {
        const proofId = await uploadPaymentProof({ registrationId, file: paymentProofFile });
        setPaymentProofId(proofId);
        setPaymentProofFile(null);
      }

      setStatusMessage("Sending UTR for verification…");
      await mockHeistApi.submitPaymentForVerification(registrationId, utr);
      setStatusMessage(null);
      onDraftChange((prev) => ({ ...prev, payment: "pending" }));
      setStep(6);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Payment submission failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewPaymentProof = async () => {
    if (!paymentProofId) return;
    try {
      const url = await getPaymentProofViewUrl(paymentProofId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setPaymentProofStatus(
        error instanceof Error ? error.message : "Payment proof view failed.",
      );
    }
  };

  const hasConfirmedNumericTotal = !quote.hasUnknownFees && draft.selectedEvents.length > 0;
  const activePaymentKey =
    draft.payment === "refunded" ? "created" : (draft.payment as keyof typeof PAYMENT_STATUS_META);
  const paymentMeta = PAYMENT_STATUS_META[activePaymentKey];

  const canOpenPortal = Boolean(registrationId) &&
    (draft.payment === "pending" || draft.payment === "verified");

  const handleStepperClick = (targetStep: number) => {
    if (targetStep < step || (targetStep === 6 && canOpenPortal)) {
      setErrors({});
      setStep(targetStep);
    }
  };

  return (
    <main
      ref={rootRef}
      className="vault-page inner-page"
      data-vault-state={vaultOpen ? "open" : "opening"}
      data-active-step={step}
    >
      <div className="vault-ambient" aria-hidden="true" />

      {!vaultOpen ? (
        <div className="vault-stage-shell">
          <CinematicVaultDoor
            queuedEvents={draft.selectedEvents}
            phaseLabel={vaultPhaseLabel}
            onSkip={handleSkipVault}
            onMediaEnded={markVaultOpened}
          />
        </div>
      ) : (
        <div className="vault-workspace-shell" data-testid="vault-workspace">
          {/* Header Utility Strip */}
          <div className="vault-topbar">
            <div>
              <span className="vault-topbar-kicker">
                {BRAND_CONFIG.fullTitle} // REGISTRATION VAULT
              </span>
            </div>
            <div className="vault-topbar-actions">
              <Button
                tone="ghost"
                className="vault-replay-btn"
                onClick={handleReplayVault}
                aria-label="Replay Blender vault opening animation"
              >
                Replay Vault
              </Button>
            </div>
          </div>

          {/* 6-Stage Animated Stepper */}
          <nav className="vault-stepper vault-stepper-6" aria-label="Six-stage registration steps">
            {REGISTRATION_STEPS.map((item, idx) => {
              const stepNum = idx + 1;
              const isActive = step === stepNum;
              const isCompleted = step > stepNum;
              const isClickable = stepNum < step || (stepNum === 6 && canOpenPortal);
              return (
                <button
                  type="button"
                  key={item.num}
                  onClick={() => handleStepperClick(stepNum)}
                  disabled={!isClickable && !isActive}
                  className={`vault-stepper-item ${isActive ? "active" : ""} ${
                    isCompleted ? "completed clickable" : isClickable && !isActive ? "clickable" : ""
                  }`}
                  aria-current={isActive ? "step" : undefined}
                >
                  <span className="vault-stepper-num">{item.num}</span>
                  <span className="vault-stepper-label">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Responsive Workspace Grid */}
          <div
            className="vault-layout-grid vault-layout-focused"
          >
            <div className="vault-primary-column">
              {/* STAGE 1: PARTICIPANT DETAILS */}
              {step === 1 && (
                <FormStepHeader
                  eyebrow=" PARTICIPANT IDENTIFICATION"
                  title="PARTICIPANT DETAILS"
                  subtitle={`Provide accurate student details for ${BRAND_CONFIG.institutionShort} ${BRAND_CONFIG.festivalName} coordination. `}
                >
                  <div className="field-pair">
                    <Field
                      id="reg-fullname"
                      label={registrationFieldSpecs.fullName.label}
                      placeholder={registrationFieldSpecs.fullName.placeholder}
                      autoComplete="name"
                      value={draft.fullName}
                      error={errors.fullName}
                      onChange={(value) => updateField("fullName", value)}
                    />
                    <Field
                      id="reg-college"
                      label={registrationFieldSpecs.college.label}
                      placeholder={registrationFieldSpecs.college.placeholder}
                      autoComplete="organization"
                      value={draft.college}
                      error={errors.college}
                      onChange={(value) => updateField("college", value)}
                    />
                  </div>

                  <div className="field-pair">
                    <Field
                      id="reg-department"
                      label={registrationFieldSpecs.department.label}
                      placeholder={registrationFieldSpecs.department.placeholder}
                      value={draft.department}
                      error={errors.department}
                      onChange={(value) => updateField("department", value)}
                    />
                    <label
                      className={`field ${errors.yearOfStudy ? "field-invalid" : ""}`}
                      htmlFor="reg-year"
                    >
                      <span>
                        {registrationFieldSpecs.yearOfStudy.label}
                        <abbr className="field-required" title="Required">
                          *
                        </abbr>
                      </span>
                      <select
                        id="reg-year"
                        value={draft.yearOfStudy}
                        aria-required="true"
                        aria-invalid={Boolean(errors.yearOfStudy)}
                        aria-describedby={errors.yearOfStudy ? "reg-year-error" : undefined}
                        onChange={(event) => updateField("yearOfStudy", event.target.value)}
                      >
                        <option value="">{registrationFieldSpecs.yearOfStudy.placeholder}</option>
                        {yearOfStudyOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {errors.yearOfStudy && (
                        <small className="field-error" id="reg-year-error" role="alert">
                          {errors.yearOfStudy}
                        </small>
                      )}
                    </label>
                  </div>

                  <div className="field-pair">
                    <Field
                      id="reg-email"
                      label={registrationFieldSpecs.email.label}
                      placeholder={registrationFieldSpecs.email.placeholder}
                      type="email"
                      autoComplete="email"
                      value={draft.email}
                      error={errors.email}
                      onChange={(value) => updateField("email", value)}
                    />
                    <Field
                      id="reg-phone"
                      label={registrationFieldSpecs.phone.label}
                      placeholder="10-digit Indian mobile (e.g. 9876543210)"
                      type="tel"
                      autoComplete="tel"
                      value={draft.phone}
                      error={errors.phone}
                      onChange={(value) => updateField("phone", value)}
                    />
                  </div>

                  <div className="button-row vault-btn-row">
                    <Button tone="outline" onClick={() => setView("events")}>
                      Back to Events
                    </Button>
                    <Button
                      onClick={() => {
                        if (validateDetailsStep()) setStep(2);
                      }}
                    >
                      <span>Continue to Events</span>
                      <Icon name="arrow" />
                    </Button>
                  </div>
                </FormStepHeader>
              )}

              {/* STAGE 2: INTERACTIVE EVENT SELECTION */}
              {step === 2 && (
                <FormStepHeader
                  eyebrow=" FIVE SYNCHRONIZED OPERATIONS"
                  title="SELECT EVENTS"
                  subtitle={`Choose any three  events from the canonical ${BRAND_CONFIG.fullTitle} catalog. Duplicate selections are blocked automatically.`}
                >
                  <div
                    className={`vault-selection-counter ${
                      draft.selectedEvents.length === 3 ? "is-complete" : ""
                    }`}
                    aria-live="polite"
                  >
                    <span>Selected events</span>
                    <strong>{draft.selectedEvents.length}/3</strong>
                  </div>

                  {draft.selectedEvents.length > 0 && (
                    <div className="selected-chips" aria-label="Currently selected events">
                      {draft.selectedEvents.map((title) => (
                        <span className="selected-chip" key={title}>
                          <span>{title}</span>
                          <button
                            type="button"
                            onClick={() => toggleOperation(title)}
                            aria-label={`Remove ${title}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="vault-event-grid">
                    {visibleOperations.map((op) => {
                      const isSelected = draft.selectedEvents.some(
                        (s) => s.toLowerCase() === op.eventTitle.toLowerCase(),
                      );
                      const isExpanded = expandedEventId === op.id;
                      const feeLabel = useSyntheticPricing
                        ? `${formatMinorInr(op.syntheticPreviewPaise)} (Fixture)`
                        : `Fee: ${op.entryFee}`;

                      return (
                        <article
                          key={op.id}
                          className={`vault-event-card ${isSelected ? "selected" : ""}`}
                          data-vault-event={op.id}
                        >
                          <div className="vault-event-card-main">
                            <div className="vault-event-portrait">
                              {op.promotionalAssetSrc ? (
                                <img
                                  src={op.promotionalAssetSrc}
                                  alt={`${op.performerName} — ${op.eventTitle}`}
                                  width={88}
                                  height={116}
                                  loading="lazy"
                                />
                              ) : (
                                <CharacterPlaceholder
                                  name={op.performerName}
                                  roleLabel={op.personaTitle}
                                />
                              )}
                            </div>

                            <div className="vault-event-body">
                              <div className="vault-event-meta">
                                <span>
                                  {op.code} · {op.performerName}
                                </span>
                              </div>
                              <h2 className="display vault-event-title">{op.eventTitle}</h2>
                              <p className="vault-event-discipline">
                                {op.type} · {op.discipline}
                              </p>
                              <div className="vault-event-actions">
                                <button
                                  type="button"
                                  className={`vault-select-btn ${isSelected ? "selected" : ""}`}
                                  aria-pressed={isSelected}
                                  onClick={() => toggleOperation(op.eventTitle)}
                                >
                                  {isSelected ? (
                                    <>
                                      <Icon name="check" />
                                      <span>Selected · Remove</span>
                                    </>
                                  ) : (
                                    <span>Add Mission</span>
                                  )}
                                </button>

                                {onOpenEvent && (
                                  <button
                                    type="button"
                                    className="vault-rules-btn"
                                    onClick={() => onOpenEvent(op.id)}
                                  >
                                    View Details
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="vault-event-details">
                              <span>PERSONA: {op.personaTitle}</span>
                              <span>ELIGIBILITY: {op.eligibility}</span>
                              <span>SCHEDULE &amp; VENUE: {op.scheduleAndVenue}</span>
                              <span>RULES: {op.rulesGuidelines[0]}</span>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {errors.selectedEvents && (
                    <small className="field-error vault-selection-error" role="alert">
                      {errors.selectedEvents}
                    </small>
                  )}

                  {useSyntheticPricing && (
                    <div className="vault-fixture-panel">
                      <label className="field" htmlFor="reg-discount">
                        <span>Test Fixture Discount Code (SYNTH10 or KPRIET20)</span>
                        <input
                          id="reg-discount"
                          type="text"
                          placeholder="Optional synthetic fixture code"
                          value={discountCode}
                          onChange={(event) => setDiscountCode(event.target.value)}
                        />
                      </label>
                    </div>
                  )}

                  <div className="button-row vault-btn-row">
                    <Button tone="outline" onClick={() => setStep(1)}>
                      Back to Participant
                    </Button>
                    <Button
                      disabled={draft.selectedEvents.length !== 3}
                      aria-disabled={draft.selectedEvents.length !== 3}
                      onClick={() => {
                        if (validateEventsStep()) setStep(3);
                      }}
                    >
                      <span>Continue to Team Info</span>
                      <Icon name="arrow" />
                    </Button>
                  </div>
                </FormStepHeader>
              )}

              {/* STAGE 3: TEAM INFORMATION */}
              {step === 3 && (
                <FormStepHeader
                  eyebrow="TEAM COORDINATION"
                  title="TEAM INFORMATION"
                >
                  <div className="vault-team-panel" data-testid="team-roster-panel">
                    <div className="field-pair team-pair">
                      <Field
                        id="reg-team-name"
                        label={registrationFieldSpecs.teamName.label}
                        placeholder={registrationFieldSpecs.teamName.placeholder}
                        required={true}
                        value={draft.teamName}
                        error={errors.teamName}
                        onChange={(val) => updateField("teamName", val)}
                      />
                      <Field
                        id="reg-team-leader"
                        label="Team Leader"
                        placeholder="Participant name"
                        required={false}
                        value={effectiveLeaderName}
                        readOnly={true}
                        onChange={() => undefined}
                      />
                    </div>

                    <label
                      className={`field ${errors.teamMembersCount ? "field-invalid" : ""}`}
                      htmlFor="reg-team-count"
                    >
                      <span>
                        {registrationFieldSpecs.teamMembersCount.label}
                        <abbr className="field-required" title="Required">
                          *
                        </abbr>
                      </span>
                      <select
                        id="reg-team-count"
                        value={draft.teamMembersCount}
                        aria-required="true"
                        aria-invalid={Boolean(errors.teamMembersCount)}
                        onChange={(event) =>
                          handleTeamSizeChange(Number(event.target.value))
                        }
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? "Member" : "Members"}
                          </option>
                        ))}
                      </select>
                      {errors.teamMembersCount && (
                        <small className="field-error" role="alert">
                          {errors.teamMembersCount}
                        </small>
                      )}
                    </label>

                    <div className="vault-member-list">
                      {teamMembers.map((member, idx) => {
                        const isLeader = idx === 0;
                        const memberPrefix = `member_${idx}`;
                        return (
                          <div className="vault-member-row" key={idx}>
                            <div className="vault-member-head">
                              <span>
                                Member {String(idx + 1).padStart(2, "0")}
                                {isLeader ? " — Team Leader" : ""}
                              </span>
                              {isLeader && (
                                <small>Populated from participant details</small>
                              )}
                            </div>
                            <div className="vault-member-fields">
                              <Field
                                id={`reg-${memberPrefix}-full-name`}
                                label="Full name"
                                placeholder="Member full name"
                                value={member.fullName}
                                readOnly={isLeader}
                                error={errors[`${memberPrefix}_fullName`]}
                                onChange={(value) =>
                                  handleUpdateTeamMember(idx, "fullName", value)
                                }
                              />
                              <Field
                                id={`reg-${memberPrefix}-college`}
                                label="College name"
                                placeholder="Institution name"
                                value={member.college}
                                readOnly={isLeader}
                                error={errors[`${memberPrefix}_college`]}
                                onChange={(value) =>
                                  handleUpdateTeamMember(idx, "college", value)
                                }
                              />
                              <Field
                                id={`reg-${memberPrefix}-department`}
                                label="Department"
                                placeholder="Department"
                                value={member.department}
                                readOnly={isLeader}
                                error={errors[`${memberPrefix}_department`]}
                                onChange={(value) =>
                                  handleUpdateTeamMember(idx, "department", value)
                                }
                              />
                              <label
                                className={`field ${
                                  errors[`${memberPrefix}_yearOfStudy`] ? "field-invalid" : ""
                                }`}
                                htmlFor={`reg-${memberPrefix}-year`}
                              >
                                <span>
                                  Year of study
                                  <abbr className="field-required" title="Required">
                                    *
                                  </abbr>
                                </span>
                                {isLeader ? (
                                  <input
                                    id={`reg-${memberPrefix}-year`}
                                    value={member.yearOfStudy}
                                    readOnly={true}
                                    aria-required="true"
                                  />
                                ) : (
                                  <select
                                    id={`reg-${memberPrefix}-year`}
                                    value={member.yearOfStudy}
                                    aria-required="true"
                                    aria-invalid={Boolean(
                                      errors[`${memberPrefix}_yearOfStudy`],
                                    )}
                                    onChange={(event) =>
                                      handleUpdateTeamMember(
                                        idx,
                                        "yearOfStudy",
                                        event.target.value,
                                      )
                                    }
                                  >
                                    <option value="">Select year</option>
                                    {yearOfStudyOptions.map((option) => (
                                      <option key={option} value={option}>
                                        {option}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                {errors[`${memberPrefix}_yearOfStudy`] && (
                                  <small className="field-error" role="alert">
                                    {errors[`${memberPrefix}_yearOfStudy`]}
                                  </small>
                                )}
                              </label>
                              <Field
                                id={`reg-${memberPrefix}-email`}
                                label="Email address"
                                placeholder="member@college.edu"
                                type="email"
                                value={member.email}
                                readOnly={isLeader}
                                error={errors[`${memberPrefix}_email`]}
                                onChange={(value) =>
                                  handleUpdateTeamMember(idx, "email", value)
                                }
                              />
                              <Field
                                id={`reg-${memberPrefix}-phone`}
                                label="Mobile number"
                                placeholder="10-digit mobile number"
                                type="tel"
                                value={member.phone}
                                readOnly={isLeader}
                                error={errors[`${memberPrefix}_phone`]}
                                onChange={(value) =>
                                  handleUpdateTeamMember(idx, "phone", value)
                                }
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {errors.teamRoster && (
                      <small className="field-error vault-selection-error" role="alert">
                        {errors.teamRoster}
                      </small>
                    )}
                  </div>

                  <div className="button-row vault-btn-row">
                    <Button tone="outline" onClick={() => setStep(2)}>
                      Back to Events
                    </Button>
                    <Button
                      onClick={() => {
                        if (!validateTeamStep()) return;
                        // Prepare first-time authentication while the student reviews their details.
                        void ensureSupabaseSession().catch(() => {
                          // Checkout retries authentication and displays any error.
                        });
                        setStep(4);
                      }}
                    >
                      <span>Continue to Review</span>
                      <Icon name="arrow" />
                    </Button>
                  </div>
                </FormStepHeader>
              )}

              {/* STAGE 4: REGISTRATION REVIEW & EXPLICIT CONFIRMATION */}
              {step === 4 && (
                <FormStepHeader
                  eyebrow=" REVIEW & VERIFY"
                  title="REGISTRATION REVIEW"
                  
                >
                  <div className="vault-summary-grid">
                    {/* Participant Card */}
                    <div className="vault-summary-card">
                      <div className="vault-summary-card-head">
                        <h3>PARTICIPANT INFORMATION</h3>
                        <Button
                          tone="outline"
                          className="vault-edit-btn"
                          onClick={() => setStep(1)}
                        >
                          Edit Details
                        </Button>
                      </div>
                      <dl className="vault-summary-dl">
                        <div>
                          <dt>Full Name</dt>
                          <dd>{draft.fullName.trim() || "—"}</dd>
                        </div>
                        <div>
                          <dt>College</dt>
                          <dd>{draft.college.trim() || "—"}</dd>
                        </div>
                        <div>
                          <dt>Department &amp; Year</dt>
                          <dd>
                            {draft.department.trim() || "—"} · {draft.yearOfStudy || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Email Address</dt>
                          <dd>{draft.email.trim() || "—"}</dd>
                        </div>
                        <div>
                          <dt>Mobile Number</dt>
                          <dd>{draft.phone.trim() || "—"}</dd>
                        </div>
                      </dl>
                    </div>

                    {/* Selected Events & Fees Card */}
                    <div className="vault-summary-card">
                      <div className="vault-summary-card-head">
                        <h3>SELECTED EVENTS ({selectedOperations.length})</h3>
                        <Button
                          tone="outline"
                          className="vault-edit-btn"
                          onClick={() => setStep(2)}
                        >
                          Edit Events
                        </Button>
                      </div>
                      <ul className="vault-summary-events">
                        {selectedOperations.map((op) => {
                          const lineItem = quote.items.find((i) => i.eventId === op.id);
                          const isConfirmedPrice = lineItem && !lineItem.isUnknown;
                          const priceDisplay = isConfirmedPrice
                            ? formatMinorInr(lineItem.lineTotalPaise)
                            : "TBA";

                          return (
                            <li key={op.id} className="vault-summary-event-row">
                              <div>
                                <strong>{op.eventTitle}</strong>
                                <small>
                                  {op.performerName} · {op.type} · Team Size: {op.teamSize}
                                </small>
                              </div>
                              <div className="vault-summary-fee-col">
                                
                                <strong>{priceDisplay}</strong>
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="vault-summary-team">
                        <div className="vault-summary-team-head">
                          
                          <strong>
                            Team Name: {draft.teamName.trim() || "Pending"} · Team Leader:{" "}
                            {effectiveLeaderName || "Pending"} · Team Size:{" "}
                            {draft.teamMembersCount}
                          </strong>
                        </div>
                        <ul className="vault-summary-member-list">
                          {teamMembers.map((member, idx) => (
                            <li key={idx}>
                              <strong>
                                Member {String(idx + 1).padStart(2, "0")}
                                {idx === 0 ? " — Team Leader" : ""}
                              </strong>
                              <span>
                                {member.fullName || "Pending"} · {member.college || "Pending"} ·{" "}
                                {member.department || "Pending"} ·{" "}
                                {member.yearOfStudy || "Pending"} · {member.email || "Pending"} ·{" "}
                                {member.phone || "Pending"}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="vault-summary-status">
                          <span>Payment Status: {draft.payment.toUpperCase()}</span>
                          {registrationSubmitted && (
                            <span>Registration ID: {draft.registrationRef}</span>
                          )}
                        </div>
                        <Button
                          tone="outline"
                          className="vault-edit-btn"
                          onClick={() => setStep(3)}
                        >
                          Edit Team
                        </Button>
                      </div>
                    </div>

                    {/* Conditions & Total Card */}
                    <div className="vault-total-card">
                      <div className="vault-total-row">
                        <div>
                          <span className="vault-total-kicker">
                            {hasConfirmedNumericTotal
                              ? "CALCULATED TOTAL (SYNTHETIC TEST FIXTURE)"
                              : "OFFICIAL FEE STATUS (PENDING KPRIET PUBLICATION)"}
                          </span>
                          <p className="vault-total-note">{quote.note}</p>
                        </div>
                        <div className="vault-total-amount" data-testid="summary-total-amount">
                          {quote.formattedTotal}
                        </div>
                      </div>

                      {quote.discountPaise > 0 && (
                        <div className="vault-discount-line">
                          <span>Fixture Subtotal: {formatMinorInr(quote.subtotalPaise)}</span>
                          <span>Fixture Discount: −{formatMinorInr(quote.discountPaise)}</span>
                        </div>
                      )}

                      

                      {quote.hasUnknownFees && (
                        <div className="vault-gating-alert" role="status">
                          <strong>Production Payment Blocked:</strong> Official event fees are TBA.
                          Unknown fees never coerce to ₹0, and real financial collection is blocked.
                        </div>
                      )}

                      <label className="vault-confirm-check" htmlFor="reg-review-confirm">
                        <input
                          id="reg-review-confirm"
                          type="checkbox"
                          checked={reviewConfirmed}
                          onChange={(e) => {
                            setReviewConfirmed(e.target.checked);
                            if (errors.reviewConfirm) {
                              setErrors((prev) => {
                                const next = { ...prev };
                                delete next.reviewConfirm;
                                return next;
                              });
                            }
                          }}
                        />
                        <span>
                          I confirm that the participant details, event choices, and applicable TBA
                          conditions above are accurate. (Submitting never marks payment as
                          verified.)
                        </span>
                      </label>
                      {errors.reviewConfirm && (
                        <small className="field-error" role="alert">
                          {errors.reviewConfirm}
                        </small>
                      )}
                    </div>
                  </div>

                  {errors.submit && (
                    <small className="field-error" role="alert" style={{ display: "block", marginBottom: "0.75rem" }}>
                      {errors.submit}
                    </small>
                  )}

                  <div className="button-row vault-btn-row">
                    <Button tone="outline" onClick={() => setStep(3)}>
                      Back to Team
                    </Button>
                    <Button
                      onClick={() => void handleOpenPaymentStage(false)}
                      disabled={quote.hasUnknownFees || isSubmitting || !reviewConfirmed}
                      aria-disabled={quote.hasUnknownFees || isSubmitting || !reviewConfirmed}
                      title={
                        quote.hasUnknownFees
                          ? "Production checkout disabled while required event fees are TBA"
                          : "Open Payment Boundary"
                      }
                    >
                      <span>
                        {isSubmitting
                          ? "Creating registration..."
                          : quote.hasUnknownFees
                            ? "Proceed to Payment (Blocked: Fees TBA)"
                            : "Proceed to Payment"}
                      </span>
                      <Icon name="arrow" />
                    </Button>
                    {quote.hasUnknownFees && (
                      <Button
                        tone="outline"
                        onClick={() => void handleOpenPaymentStage(true)}
                        disabled={!reviewConfirmed || isSubmitting}
                        aria-disabled={!reviewConfirmed || isSubmitting}
                      >
                        Inspect Payment UI (Demo Mode)
                      </Button>
                    )}
                  </div>
                </FormStepHeader>
              )}

              {/* STAGE 5: PAYMENT (MODE A STATIC QR & MODE B PHASE 8 GATEWAY + 5 DEMO STATES) */}
              {step === 5 && (
                <FormStepHeader
                  eyebrow=" PAYMENT INTERFACE"
                  title="KPR CHARITIES PAYMENT CHAMBER"
                >
                  <div
                    className={`payment-state ${paymentMeta.toneClass}`}
                    data-payment-status={draft.payment}
                  >
                    <div className="payment-qr-column">
                      {!registrationId || !paymentQr || draft.payment === "pending" || draft.payment === "verified" || draft.payment === "refunded" ? (
                        <div className="qr-approval-box" style={{ padding: "24px", textAlign: "center" }}>
                          <strong>
                            {draft.payment === "pending" || draft.payment === "verified"
                              ? `PAYMENT ${draft.payment.toUpperCase()}`
                              : "CONFIRMATION REQUIRED"}
                          </strong>
                          <p>
                            {draft.payment === "pending"
                              ? "Payment submitted. Verification Pending by KPRIET administrator."
                              : draft.payment === "verified"
                                ? "Payment verified. Official entry pass issued."
                                : registrationId && confirmedAmountPaise && !paymentQr
                                  ? "A QR code is unavailable for this confirmed amount."
                                  : "Complete registration submission to unlock the official KPR Charities QR."}
                          </p>
                        </div>
                      ) : (
                        <>
                      <div
                        className="qr-approval-box"
                        aria-label="Official KPR Charities QR"
                        style={{
                          width: "100%",
                          maxWidth: "280px",
                          aspectRatio: "1 / 1",
                          background: "#ffffff",
                          color: "#111111",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "12px",
                          borderRadius: "6px",
                          margin: "0 auto",
                          textAlign: "center",
                        }}
                      >
                        <img
                          src={paymentQr}
                          alt={`KPR Charities UPI QR for ${formatMinorInr(confirmedAmountPaise)}`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                            display: "block",
                          }}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                            if (fallback) fallback.style.display = "flex";
                          }}
                        />
                        <div
                          style={{
                            display: "none",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                          }}
                        >
                          <strong style={{ fontSize: "14px", letterSpacing: "0.06em" }}>
                            KPR CHARITIES QR
                          </strong>
                          <span style={{ fontSize: "12px", color: "#555555" }}>
                            Could not load the QR code. Refresh the page to try again.
                          </span>
                        </div>
                      </div>
                      <div
                        style={{
                          marginTop: "12px",
                          textAlign: "center",
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                        }}
                      >
                        <strong style={{ color: "#d4af37", fontSize: "1.35rem", letterSpacing: "0.04em" }}>
                          {formatMinorInr(confirmedAmountPaise ?? null)}
                        </strong>
                        <span style={{ fontSize: "0.85rem", color: "#d4d4d8" }}>
                          Team Size: {confirmedTeamSize ?? draft.teamMembersCount} × ₹299 · Ref: {draft.registrationRef}
                        </span>
                      </div>
                        </>
                      )}
                    </div>

                    <div className="payment-detail-column">
                      <div className={`payment-status-pill ${paymentMeta.toneClass}`}>
                        {draft.payment === "pending"
                          ? "VERIFICATION PENDING"
                          : draft.payment === "verified"
                            ? "VERIFIED"
                            : "AWAITING PAYMENT"}
                      </div>

                      <div className="payment-summary-meta">
                        <span>
                          REF: <b>{draft.registrationRef}</b>
                        </span>
                        <span>
                          TEAM SIZE: <b>{confirmedTeamSize ?? draft.teamMembersCount} × ₹299</b>
                        </span>
                        <span>
                          EVENTS: <b>{draft.selectedEvents.join(", ") || "None"}</b>
                        </span>
                        <span>
                          TOTAL PAYABLE: <b>{formatMinorInr(confirmedAmountPaise ?? null)}</b>
                        </span>
                      </div>

                      <label className="field tx-ref-field" htmlFor="reg-utr-ref">
                        <span>UPI Transaction ID / UTR *</span>
                        <input
                          id="reg-utr-ref"
                          type="text"
                          required
                          readOnly={isSubmitting || draft.payment === "pending" || draft.payment === "verified"}
                          placeholder="Enter 12-digit UPI UTR / Transaction ID"
                          value={draft.txReference}
                          onChange={(event) => updateField("txReference", event.target.value)}
                        />
                      </label>

                      <div className="payment-proof-upload">
                        {paymentProofId ? (
                          <div className="payment-proof-actions">
                            <p role="status">Payment screenshot uploaded.</p>
                            <Button tone="outline" onClick={() => void handleViewPaymentProof()}>
                              View Uploaded Proof
                            </Button>
                          </div>
                        ) : draft.payment === "pending" || draft.payment === "verified" || draft.payment === "refunded" ? (
                          <p role="status">Payment already submitted.</p>
                        ) : (
                          <label className="field" htmlFor="reg-payment-proof">
                            <span>Payment Screenshot (one JPEG, PNG, or WebP · max 1 MB)</span>
                            <input
                              id="reg-payment-proof"
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={isSubmitting}
                              onChange={(event) => {
                                const file = event.currentTarget.files?.[0] ?? null;
                                const error = file ? validatePaymentProofFile(file) : null;
                                setPaymentProofStatus(error);
                                setPaymentProofFile(error ? null : file);
                                if (error) event.currentTarget.value = "";
                              }}
                            />
                          </label>
                        )}
                        {paymentProofStatus && (
                          <small className="payment-status-note" role="status">
                            {paymentProofStatus}
                          </small>
                        )}
                      </div>

                      <div className="payment-action-row">
                        {canOpenPortal ? (
                          <Button tone="primary" onClick={() => handleStepperClick(6)}>
                            Continue to Portal Access
                          </Button>
                        ) : (
                          <Button
                            tone="primary"
                            disabled={!draft.txReference.trim() || !registrationId || (!paymentProofId && !paymentProofFile) || draft.payment === "pending" || draft.payment === "verified" || draft.payment === "refunded" || isSubmitting}
                            onClick={() => void handleSubmitPayment()}
                          >
                            {isSubmitting ? "Submitting..." : "Submit Payment for Verification"}
                          </Button>
                        )}
                        <Button tone="ghost" disabled={isSubmitting} onClick={() => setStep(4)}>
                          Back to Review
                        </Button>
                      </div>

                      {statusMessage && (
                        <small className="payment-status-note" role="status">
                          {statusMessage}
                        </small>
                      )}
                    </div>
                  </div>
                </FormStepHeader>
              )}

              {/* STAGE 6: PORTAL ACCESS */}
              {step === 6 && (
                <FormStepHeader eyebrow="PORTAL ACCESS" title="Portal Access Credentials">
                  <div className="vault-boundary-banner" role="status">
                    <strong>
                      {draft.payment === "verified"
                        ? "Team payment verified."
                        : "Team payment verification pending."}
                    </strong>
                    <p>
                      {draft.payment === "verified"
                        ? "Your payment has been verified. Each member can use their permanent Participant ID to access the portal."
                        : "You will receive a pass notification after your payment is verified."}
                    </p>
                    <p>
                      Team ID: <strong>{draft.registrationRef}</strong>
                    </p>
                  </div>

                  <div style={{ marginTop: "18px", display: "grid", gap: "10px" }}>
                    {participantLoadState === "loading" && <p role="status">Loading Participant IDs…</p>}
                    {participantLoadState === "error" && (
                      <div role="alert">Unable to load Participant IDs. <Button tone="outline" onClick={() => setParticipantLoadAttempt((attempt) => attempt + 1)}>Retry</Button></div>
                    )}
                    {participantLoadState === "ready" && portalParticipants.length === 0 && <p>Participant IDs are not yet available.</p>}
                    {participantLoadState === "ready" && portalParticipants.map((member) => {
                      const { participantCode } = member;
                      return (
                        <div
                          key={member.id}
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            padding: "12px 14px",
                            border: "1px solid rgba(255, 255, 255, 0.14)",
                            background: "rgba(12, 12, 16, 0.72)",
                            borderRadius: "4px",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, color: "#ffffff" }}>
                              {member.fullName || `Member ${member.memberIndex + 1}`}
                            </div>
                            <div style={{ fontSize: "13px", color: "#d4af37", letterSpacing: "0.06em" }}>
                              Member ID: {participantCode}
                            </div>
                          </div>
                          {participantCode && (
                            <Button
                              type="button"
                              tone="outline"
                              onClick={() => navigator.clipboard?.writeText(participantCode)}
                            >
                              <span>Copy ID</span>
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </FormStepHeader>
              )}
            </div>

          </div>
        </div>
      )}
    </main>
  );
}
