import { useEffect, useRef, useState } from "react";
import { mountPassRevealAnimation } from "../animations/timelines";
import Button from "../components/ui/Button";
import Eyebrow from "../components/ui/Eyebrow";
import Icon from "../components/ui/Icon";
import { BRAND_CONFIG } from "../config/brand";
import type { RegistrationSnapshot } from "../hooks/useQueryRoute";
import { mockHeistApi } from "../services/apiClient";
import { supabase } from "../services/supabaseClient";
import type { DigitalPassResponse } from "../types/api";
import type { PaymentStatus, View } from "../types/heist";

function resolvePassPaymentLabel(status: PaymentStatus | undefined): string {
  switch (status) {
    case "verified":
      return "PAYMENT VERIFIED";
    case "failed":
      return "PAYMENT REJECTED";
    case "expired":
      return "PAYMENT EXPIRED";
    case "created":
      return "AWAITING PAYMENT";
    default:
      return "VERIFICATION PENDING";
  }
}

export default function PassPage({
  registration,
  setView,
}: {
  registration?: RegistrationSnapshot | null;
  setView?: (v: View) => void;
}) {
  const rootRef = useRef<HTMLElement | null>(null);
  const [passData, setPassData] = useState<DigitalPassResponse | null>(null);

  useEffect(() => {
    return mountPassRevealAnimation(rootRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: regRow } = await supabase
        .from("registrations")
        .select(
          "id, registration_ref, team_name, team_size, status, payments(status, amount_paise), entry_passes(pass_token, status, issued_at)",
        )
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (active && regRow) {
        const payRow = Array.isArray(regRow.payments) ? regRow.payments[0] : regRow.payments;
        const passRow = Array.isArray(regRow.entry_passes) ? regRow.entry_passes[0] : regRow.entry_passes;

        if (passRow?.pass_token && passRow.status === "issued" && payRow?.status === "verified") {
          setPassData({
            registrationId: regRow.id,
            qrToken: passRow.pass_token,
            registrationRef: regRow.registration_ref,
            participantName: registration?.fullName || regRow.team_name,
            college: registration?.college || BRAND_CONFIG.institutionShort,
            selectedEvents: registration?.selectedEvents ?? [],
            paymentStatus: "verified",
            eventDate: "February 6, 2027",
            isDemoPass: false,
          } as unknown as DigitalPassResponse);
          return;
        }
      }

      const fallback = await mockHeistApi.getDigitalPass(
        registration?.registrationId ?? `${BRAND_CONFIG.registrationRefPrefix}-001`,
        {
          fullName: registration?.fullName,
          college: registration?.college,
          selectedEvents: registration?.selectedEvents,
          paymentStatus: registration?.paymentStatus ?? "pending",
        },
      );
      if (active) setPassData(fallback);
    })();
    return () => {
      active = false;
    };
  }, [registration]);

  const displayName = passData?.participantName ?? (registration?.fullName?.trim() || "YOUR NAME");
  const collegeName = passData?.college ?? (registration?.college?.trim() || "INSTITUTION TBA");
  const registrationId =
    passData?.registrationId ??
    (registration?.registrationId || `${BRAND_CONFIG.registrationRefPrefix}-001`);
  const selectedList = passData?.selectedEvents ?? registration?.selectedEvents ?? [];
  const selectedLabel =
    selectedList.length > 0 ? selectedList.join(" · ") : "EVENTS APPEAR AFTER REGISTRATION";
  const resolvedPayment = passData?.paymentStatus ?? registration?.paymentStatus ?? "pending";
  const paymentLabel = resolvePassPaymentLabel(resolvedPayment);

  const handleDownloadPass = () => {
    if (!passData) return;
    const summaryText = [
      `${BRAND_CONFIG.institutionShort} ${BRAND_CONFIG.fullTitle} — DIGITAL ENTRY PASS (DEMO — NOT VALID FOR ENTRY)`,
      `Institution: ${BRAND_CONFIG.institution}`,
      `Registration ID: ${passData.registrationId}`,
      `Participant: ${passData.participantName}`,
      `College: ${passData.college}`,
      `Selected Events: ${selectedLabel}`,
      `Event Date: ${passData.eventDate}`,
      `Payment Status: ${paymentLabel}`,
      `QR Verification Token (No PII): ${passData.qrToken}`,
    ].join("\n");

    const blob = new Blob([summaryText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${passData.registrationId.toLowerCase()}-demo-pass.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main ref={rootRef} className="inner-page pass-page">
      <div className="pass-wrap">
        <div className="pass-demo-banner" role="note">
          {passData?.demoBanner ?? "DEMO — NOT VALID FOR ENTRY"}
        </div>

        <div className="pass-card" data-testid="digital-pass-card">
          <div className="pass-watermark" aria-hidden="true">
            DEMO — NOT VALID FOR ENTRY
          </div>
          <div className="pass-top">
            <div className="brand display">
              {BRAND_CONFIG.festivalName}
              <span>
                {BRAND_CONFIG.themeName} · {BRAND_CONFIG.institutionShort}
              </span>
            </div>
            <span className="pass-top-status">DIGITAL ACCESS // {paymentLabel}</span>
          </div>

          <div className="pass-body">
            <div>
              <Eyebrow>{BRAND_CONFIG.institution}</Eyebrow>
              <div className="display pass-name">{displayName}</div>
              <span className="pass-id">
                REGISTRATION REF // {registrationId} · {collegeName}
              </span>
              <div className="pass-meta-strip">
                <div>
                  <span>EVENT DATE</span>
                  <strong>{passData?.eventDate ?? "DATE TO BE ANNOUNCED"}</strong>
                </div>
                <div>
                  <span>PAYMENT STATUS</span>
                  <strong>{paymentLabel}</strong>
                </div>
                <div>
                  <span>AUTHORIZATION</span>
                  <strong>PHASE 8 PENDING</strong>
                </div>
              </div>
              <div className="pass-events">
                <span>SELECTED OPERATIONS</span>
                <strong>{selectedLabel}</strong>
              </div>
            </div>

            <div className="qr-placeholder" aria-label="Entry QR preview with opaque token only">
              <div />
              <span>DEMO ENTRY QR (NO PII)</span>
              <small className="qr-token-label">{passData?.qrToken ?? "DEMO-TOKEN"}</small>
            </div>
          </div>

          <div className="pass-bottom">
            <span>{BRAND_CONFIG.institutionShort} SYMPOSIUM ACCESS PREVIEW · DEMO ONLY</span>
            <span>DEMO — NOT VALID FOR ENTRY</span>
          </div>
        </div>

        <div className="pass-actions-row">
          <Button onClick={handleDownloadPass}>
            <Icon name="download" /> Download Demo Pass
          </Button>
          <Button tone="outline" onClick={() => window.print()}>
            Print Preview
          </Button>
          {setView && (
            <Button tone="ghost" onClick={() => setView("register")}>
              Back to Registration Vault
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
