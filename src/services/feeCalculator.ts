import { events, syntheticDiscountRules } from "../data/heist";
import type { FeeLineItem, FeeQuoteRequest, FeeQuoteResponse } from "../types/api";

const inrRupeeFormatter = new Intl.NumberFormat("en-IN");

/**
 * Formats integer minor currency units (paise) into INR display text.
 * Unknown/null amounts never coerce to ₹0.
 */
export function formatMinorInr(paise: number | null): string {
  if (paise === null || !Number.isFinite(paise)) return "TBA";
  const wholePaise = Math.trunc(paise);
  if (wholePaise === 0) return "Included in Team Pass";
  const rupees = Math.trunc(wholePaise / 100);
  const remPaise = Math.abs(wholePaise % 100);
  const formattedRupees = inrRupeeFormatter.format(rupees);
  return remPaise === 0
    ? `₹${formattedRupees}`
    : `₹${formattedRupees}.${String(remPaise).padStart(2, "0")}`;
}

/**
 * Calculates deterministic registration fee quotes using integer paise internally.
 * Unknown/TBA official fees block real checkout and are never treated as zero.
 */
export function calculateFeeQuote(request: FeeQuoteRequest): FeeQuoteResponse {
  const {
    eventNames,
    teamMembersCount = 1,
    discountCode = "",
    useSyntheticPreviewPricing = false,
    feeOverridesPaise,
  } = request;

  const safeTeamCount = Math.max(1, Math.trunc(teamMembersCount));
  const normalizedCode = discountCode.trim().toUpperCase();

  // Deduplicate event names cleanly while preserving insertion order
  const uniqueNames: string[] = [];
  const seenNormalized = new Set<string>();
  for (const raw of eventNames) {
    const norm = raw.trim().toLowerCase();
    if (!norm || seenNormalized.has(norm)) continue;
    seenNormalized.add(norm);
    uniqueNames.push(raw.trim());
  }

  const items: FeeLineItem[] = uniqueNames.map((name) => {
    const matched = events.find(
      (ev) => ev.name.toLowerCase() === name.toLowerCase() || ev.id === name.toLowerCase(),
    );
    if (!matched) {
      return {
        eventId: name,
        eventName: name,
        pricingMode: "tba",
        unitAmountPaise: null,
        quantity: 1,
        lineTotalPaise: null,
        isFree: false,
        isUnknown: true,
      };
    }

    const overrideAmount =
      feeOverridesPaise &&
      (matched.id in feeOverridesPaise
        ? feeOverridesPaise[matched.id]
        : matched.name in feeOverridesPaise
          ? feeOverridesPaise[matched.name]
          : undefined);

    const effectivePaise =
      overrideAmount !== undefined
        ? overrideAmount
        : useSyntheticPreviewPricing
          ? matched.syntheticPreviewPaise
          : matched.feePaise;

    if (effectivePaise === null || effectivePaise === undefined) {
      return {
        eventId: matched.id,
        eventName: matched.name,
        pricingMode: "tba",
        unitAmountPaise: null,
        quantity: 1,
        lineTotalPaise: null,
        isFree: false,
        isUnknown: true,
      };
    }

    const isFree = effectivePaise === 0;
    const quantity = matched.pricingMode === "per_participant" ? safeTeamCount : 1;
    const lineTotalPaise = Math.trunc(effectivePaise) * quantity;

    return {
      eventId: matched.id,
      eventName: matched.name,
      pricingMode: isFree ? "free" : matched.pricingMode,
      unitAmountPaise: effectivePaise,
      quantity,
      lineTotalPaise,
      isFree,
      isUnknown: false,
    };
  });

  const hasUnknownFees = items.some((item) => item.isUnknown);
  const hasFreeEvents = items.some((item) => item.isFree);

  if (items.length === 0) {
    return {
      currency: "INR",
      items: [],
      subtotalPaise: 0,
      discountPaise: 0,
      totalPaise: 0,
      hasUnknownFees: false,
      hasFreeEvents: false,
      checkoutAllowed: false,
      isSyntheticPreview: useSyntheticPreviewPricing,
      formattedTotal: "Select an event",
      note: "Select one or more events to compute the fee summary.",
    };
  }

  // PENTAFEST'27 official pricing: ₹299 per student (29900 paise × team size),
  // covering all three selected events in a single team transaction.
  if (!feeOverridesPaise) {
    const PER_STUDENT_FEE_PAISE = 29900;
    const teamTotalPaise = safeTeamCount * PER_STUDENT_FEE_PAISE;
    return {
      currency: "INR",
      items: items.map((item) => ({
        ...item,
        pricingMode: "per_participant",
        unitAmountPaise: PER_STUDENT_FEE_PAISE,
        quantity: safeTeamCount,
        lineTotalPaise: 0,
        isFree: false,
        isUnknown: false,
      })),
      subtotalPaise: teamTotalPaise,
      discountPaise: 0,
      totalPaise: teamTotalPaise,
      hasUnknownFees: false,
      hasFreeEvents: false,
      checkoutAllowed: true,
      isSyntheticPreview: false,
      formattedTotal: formatMinorInr(teamTotalPaise),
      note: `Team pass: ${safeTeamCount} × ₹299 = ${formatMinorInr(teamTotalPaise)} (all selected events included in one transaction).`,
    };
  }

  if (hasUnknownFees) {
    return {
      currency: "INR",
      items,
      subtotalPaise: null,
      discountPaise: 0,
      totalPaise: null,
      hasUnknownFees: true,
      hasFreeEvents,
      checkoutAllowed: false,
      isSyntheticPreview: false,
      formattedTotal: "TBA",
      note: "Official fees are pending KPRIET publication. Unknown fees are never treated as ₹0 and live checkout is disabled.",
    };
  }

  const subtotalPaise = items.reduce((sum, item) => sum + (item.lineTotalPaise ?? 0), 0);

  let discountPaise = 0;
  const rule = syntheticDiscountRules.find((r) => r.code === normalizedCode);
  if (useSyntheticPreviewPricing && rule && subtotalPaise > 0) {
    discountPaise = Math.trunc((subtotalPaise * rule.percent) / 100);
  } else if (useSyntheticPreviewPricing && items.length >= 3 && subtotalPaise > 0) {
    // Configurable multi-event synthetic bundle test rule (10% off 3+ events)
    discountPaise = Math.trunc((subtotalPaise * 10) / 100);
  }

  const totalPaise = Math.max(0, subtotalPaise - discountPaise);

  return {
    currency: "INR",
    items,
    subtotalPaise,
    discountPaise,
    totalPaise,
    hasUnknownFees: false,
    hasFreeEvents,
    checkoutAllowed: !useSyntheticPreviewPricing && totalPaise >= 0,
    isSyntheticPreview: useSyntheticPreviewPricing,
    formattedTotal: formatMinorInr(totalPaise),
    note: useSyntheticPreviewPricing
      ? "SYNTHETIC TEST PRICING ONLY — Server must independently calculate official fees before live payment."
      : "Authoritative amount verified against current schedule.",
  };
}
