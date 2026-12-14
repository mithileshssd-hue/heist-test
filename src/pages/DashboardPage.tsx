import { useEffect, useState } from "react";
import Button from "../components/ui/Button";
import Eyebrow from "../components/ui/Eyebrow";
import { BRAND_CONFIG } from "../config/brand";
import type { RegistrationSnapshot } from "../hooks/useQueryRoute";
import { mockHeistApi } from "../services/apiClient";
import { getPaymentProofViewUrl } from "../services/paymentProofService";
import { supabase } from "../services/supabaseClient";
import type { AdminDashboardResponse, ParticipantDashboardResponse } from "../types/api";
import type { View } from "../types/heist";

const ADMIN_MENU = [
  "Overview",
  "Events",
  "Participants",
  "Registrations",
  "Payments",
  "Pending verification",
  "Schedule",
  "QR Check-in",
  "Reports",
  "Settings",
] as const;

const PARTICIPANT_MENU = [
  "Registration summary",
  "Registered events",
  "Payment status",
  "Digital entry pass",
  "Schedule",
  "Venue information",
  "Profile",
  "Announcements",
  "Help & contact",
] as const;

export default function DashboardPage({
  admin = false,
  setView,
  registration,
}: {
  admin?: boolean;
  setView: (v: View) => void;
  registration?: RegistrationSnapshot | null;
}) {
  const menu = admin ? ADMIN_MENU : PARTICIPANT_MENU;
  const [active, setActive] = useState<string>(menu[0]);
  const [participantData, setParticipantData] = useState<ParticipantDashboardResponse | null>(null);
  const [adminData, setAdminData] = useState<AdminDashboardResponse | null>(null);
  const [qrTokenInput, setQrTokenInput] = useState<string>("");
  const [checkInStatus, setCheckInStatus] = useState<string | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState<boolean>(false);
  const [adminRegId, setAdminRegId] = useState<string>("");
  const [adminAmountRupees, setAdminAmountRupees] = useState<string>("");
  const [adminBankUtr, setAdminBankUtr] = useState<string>("");
  const [selectedSubmittedUtr, setSelectedSubmittedUtr] = useState<string>("");
  const [selectedExpectedRupees, setSelectedExpectedRupees] = useState<number | null>(null);
  const [adminRejectReason, setAdminRejectReason] = useState<string>("");
  const [adminActionStatus, setAdminActionStatus] = useState<string | null>(null);
  const [adminStatusFilter, setAdminStatusFilter] = useState<string>("all");
  const [selectedProofUrls, setSelectedProofUrls] = useState<string[]>([]);

  const refreshAdminRows = async () => {
    const { data: rows } = await supabase
      .from("registrations")
      .select("id, registration_ref, team_name, team_size, status, payments(status, amount_paise, utr), payment_proofs(id, upload_verified)")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!rows) return;
    setLiveAdminRows(
      rows.map((r: any) => {
        const p = Array.isArray(r.payments) ? r.payments[0] : r.payments;
        const proofs = (r.payment_proofs ?? []).filter((x: any) => x.upload_verified);
        return {
          id: r.id,
          registration_ref: r.registration_ref,
          team_name: r.team_name,
          team_size: r.team_size,
          status: r.status,
          payment_status: p?.status ?? "created",
          amount_paise: p?.amount_paise ?? r.team_size * 29900,
          utr: p?.utr ?? "",
          proof_ids: proofs.map((x: any) => x.id),
        };
      }),
    );
  };
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [liveAdminRows, setLiveAdminRows] = useState<Array<{
    id: string;
    registration_ref: string;
    team_name: string;
    team_size: number;
    status: string;
    payment_status: string;
    amount_paise: number;
    utr: string;
    proof_ids?: string[];
  }>>([]);
  const [adminSearch, setAdminSearch] = useState<string>("");

  useEffect(() => {
    if (!admin) {
      setIsAuthorizedAdmin(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      const ok = data.user?.app_metadata?.role === "admin";
      setIsAuthorizedAdmin(ok);
      if (ok) {
        supabase
          .from("registrations")
          .select("id, registration_ref, team_name, team_size, status, payments(status, amount_paise, utr)")
          .order("created_at", { ascending: false })
          .limit(50)
          .then(({ data: rows }) => {
            if (!rows) return;
            setLiveAdminRows(
              rows.map((r: any) => {
                const p = Array.isArray(r.payments) ? r.payments[0] : r.payments;
                return {
                  id: r.id,
                  registration_ref: r.registration_ref,
                  team_name: r.team_name,
                  team_size: r.team_size,
                  status: r.status,
                  payment_status: p?.status ?? "created",
                  amount_paise: p?.amount_paise ?? r.team_size * 29900,
                  utr: p?.utr ?? "",
                };
              }),
            );
          });
      }
    });
  }, [admin]);

  useEffect(() => {
    setActive(menu[0]);
  }, [admin, menu]);

  useEffect(() => {
    let activeFlag = true;
    if (admin) {
      mockHeistApi.getAdminDashboard().then((data) => {
        if (activeFlag) setAdminData(data);
      });
    } else {
      mockHeistApi
        .getParticipantDashboard({
          fullName: registration?.fullName,
          college: registration?.college,
          department: registration?.department,
          yearOfStudy: registration?.yearOfStudy,
          selectedEvents: registration?.selectedEvents,
          paymentStatus: registration?.paymentStatus,
        })
        .then((data) => {
          if (activeFlag) setParticipantData(data);
        });
    }
    return () => {
      activeFlag = false;
    };
  }, [admin, registration]);

  const metrics = admin
    ? [
        [adminData?.stats.totalRegistrations ?? "--", "Registrations"],
        [adminData?.stats.totalParticipants ?? "--", "Participants"],
        [adminData?.stats.revenueLabel ?? "TBA", "Revenue"],
        [adminData?.stats.checkIns ?? "--", "Check-ins"],
      ]
    : [
        [participantData?.participant.registrationId ?? "DEMO", "Crew pass ID"],
        [
          String(participantData?.registeredEvents.length ?? 0).padStart(2, "0"),
          "Registered events",
        ],
        [(participantData?.paymentStatus ?? "pending").toUpperCase(), "Payment"],
        [
          participantData?.paymentStatus === "verified" ? "Demo Active" : "Inactive",
          "Digital pass",
        ],
      ];

  const rows = admin
    ? (adminData?.records ?? []).map((rec, idx) => ({
        index: idx + 1,
        title: `${rec.participant} — ${rec.event}`,
        status:
          rec.paymentStatus === "awaiting_data"
            ? "Awaiting data"
            : `${rec.paymentStatus} · ${rec.passStatus}`,
        updated: rec.updatedAt,
        highlight: rec.paymentStatus === "awaiting_data" || rec.paymentStatus === "pending",
      }))
    : active === "Announcements"
      ? (participantData?.announcements ?? []).map((ann, idx) => ({
          index: idx + 1,
          title: `${ann.title}: ${ann.body}`,
          status: ann.date,
          updated: "KPRIET",
          highlight: idx === 0,
        }))
      : active === "Profile"
        ? [
            {
              index: 1,
              title: `Name: ${participantData?.participant.name ?? "Demo Recruit"}`,
              status: "DEMO PROFILE",
              updated: "Read-only",
              highlight: false,
            },
            {
              index: 2,
              title: `College: ${participantData?.participant.college ?? "KPRIET"}`,
              status: participantData?.participant.department ?? "Department",
              updated: participantData?.participant.yearOfStudy ?? "Year",
              highlight: false,
            },
          ]
        : active === "Help & contact"
          ? [
              {
                index: 1,
                title: participantData?.contact.desk ?? "KPRIET Symposium Operations Desk",
                status: participantData?.contact.email ?? "TBA",
                updated: participantData?.contact.phone ?? "TBA",
                highlight: false,
              },
            ]
          : (participantData?.registeredEvents ?? []).map((ev, idx) => ({
              index: idx + 1,
              title: `${ev.name} (${ev.type}) — Venue: ${ev.venue}`,
              status: ev.status,
              updated: ev.schedule,
              highlight: ev.status.includes("Awaiting"),
            }));

  return (
    <main className="dashboard-page">
      <aside>
        <div className="brand display">
          {BRAND_CONFIG.festivalName}
          <span>{admin ? "CONTROL" : "PARTICIPANT"}</span>
        </div>
        <div className="dash-menu">
          {menu.map((item) => (
            <button
              className={active === item ? "active" : ""}
              onClick={() => setActive(item)}
              key={item}
            >
              {item}
            </button>
          ))}
        </div>
        <Button tone="ghost" onClick={() => setView("home")}>
          Exit dashboard
        </Button>
      </aside>
      <div className="dash-content">
        <div className="dash-head">
          <div>
            <Eyebrow>
              {admin ? "OPERATIONS CONTROL // READ-ONLY UI" : "CREW ACCESS // NO AUTH ACTIVE"}
            </Eyebrow>
            <div className="display section-heading">{active}</div>
          </div>
          <span>{admin ? "ADMIN OPERATIONS" : "PARTICIPANT PORTAL"}</span>
        </div>
        <div className="metric-grid">
          {metrics.map(([value, label]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
              <i />
            </div>
          ))}
        </div>
        {admin && !isAuthorizedAdmin && (
          <div className="dash-panel" style={{ marginBottom: "1rem", padding: "1rem", color: "#f87171" }}>
            <strong>ADMIN AUTHORIZATION REQUIRED:</strong> Sign in with an authorized administrator account to perform payment verification or QR check-in.
          </div>
        )}

        {admin && isAuthorizedAdmin && (active === "Pending verification" || active === "Payments") && (
          <div className="dash-panel" style={{ marginBottom: "1rem" }}>
            <div className="panel-head">
              <strong>ADMIN PAYMENT VERIFICATION &amp; REJECTION</strong>
            </div>
            <div style={{ padding: "0 1rem 0.75rem" }}>
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
                <input
                  type="text"
                  placeholder="Search by ref, team name, or UTR..."
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  style={{ flex: "1 1 220px", padding: "0.55rem 0.75rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.3)" }}
                />
                <select
                  value={adminStatusFilter}
                  onChange={(e) => setAdminStatusFilter(e.target.value)}
                  style={{ padding: "0.55rem 0.75rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.3)" }}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="verified">Verified</option>
                  <option value="failed">Rejected / Failed</option>
                  <option value="created">Awaiting Payment</option>
                </select>
              </div>
              <div style={{ maxHeight: "180px", overflowY: "auto", display: "grid", gap: "0.35rem" }}>
                {liveAdminRows
                  .filter((r) => {
                    if (adminStatusFilter !== "all" && r.payment_status !== adminStatusFilter) return false;
                    const q = adminSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      r.registration_ref.toLowerCase().includes(q) ||
                      r.team_name.toLowerCase().includes(q) ||
                      r.utr.toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 10)
                  .map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setAdminRegId(r.id);
                        setSelectedExpectedRupees(Math.trunc(r.amount_paise / 100));
                        setSelectedSubmittedUtr(r.utr);
                        setAdminAmountRupees("");
                        setAdminBankUtr("");
                        setSelectedProofUrls([]);
                        if (r.proof_ids && r.proof_ids.length > 0) {
                          void Promise.all(
                            r.proof_ids.map((id) => getPaymentProofViewUrl(id).catch(() => null)),
                          ).then((urls) =>
                            setSelectedProofUrls(urls.filter((u): u is string => Boolean(u))),
                          );
                        }
                      }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "0.45rem 0.65rem",
                        background: adminRegId === r.id ? "rgba(212,175,55,0.18)" : "#141416",
                        color: "#f5f5f5",
                        border: "1px solid rgba(255,255,255,0.1)",
                        cursor: "pointer",
                        textAlign: "left",
                      }}
                    >
                      <span>{r.registration_ref} · {r.team_name}</span>
                      <span>₹{Math.trunc(r.amount_paise / 100)} · {r.payment_status.toUpperCase()}</span>
                    </button>
                  ))}
              </div>
            </div>
            {adminRegId && (
              <div style={{ padding: "0 1rem 0.5rem", fontSize: "0.85rem", color: "#d4af37" }}>
                Expected Amount: <strong>₹{selectedExpectedRupees ?? "—"}</strong> · Submitted UTR: <strong>{selectedSubmittedUtr || "None"}</strong>
                {selectedProofUrls.length > 0 && (
                  <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                    {selectedProofUrls.map((url, idx) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer" style={{ color: "#fff", textDecoration: "underline" }}>
                        <img
                          src={url}
                          alt={`Payment proof ${idx + 1}`}
                          style={{ maxHeight: "100px", borderRadius: "4px", border: "1px solid rgba(212,175,55,0.4)", display: "block" }}
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div style={{ display: "grid", gap: "0.65rem", padding: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
              <input
                type="text"
                placeholder="Registration UUID"
                value={adminRegId}
                onChange={(e) => setAdminRegId(e.target.value)}
                style={{ padding: "0.6rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.35)" }}
              />
              <input
                type="number"
                placeholder="Bank-Confirmed Amount (₹)"
                value={adminAmountRupees}
                onChange={(e) => setAdminAmountRupees(e.target.value)}
                style={{ padding: "0.6rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.35)" }}
              />
              <input
                type="text"
                placeholder="Bank-Confirmed UTR"
                value={adminBankUtr}
                onChange={(e) => setAdminBankUtr(e.target.value)}
                style={{ padding: "0.6rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.35)" }}
              />
              <input
                type="text"
                placeholder="Rejection Reason (if rejecting)"
                value={adminRejectReason}
                onChange={(e) => setAdminRejectReason(e.target.value)}
                style={{ padding: "0.6rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.35)" }}
              />
            </div>
            <div style={{ display: "flex", gap: "0.75rem", padding: "0 1rem 1rem", flexWrap: "wrap" }}>
              <Button
                tone="primary"
                disabled={!adminRegId.trim() || !adminBankUtr.trim() || !/^\d+(\.\d{1,2})?$/.test(adminAmountRupees.trim()) || Number(adminAmountRupees) <= 0}
                onClick={async () => {
                  setAdminActionStatus(null);
                  try {
                    const { data, error } = await supabase.functions.invoke("admin-verify-payment", {
                      body: {
                        registration_id: adminRegId.trim(),
                        amount_paise: Math.round(Number(adminAmountRupees) * 100),
                        bank_utr: adminBankUtr.trim(),
                      },
                    });
                    if (error) throw error;
                    setAdminActionStatus(`VERIFIED · Pass: ${data?.pass_token ?? "Issued"}`);
                    await refreshAdminRows();
                  } catch (err) {
                    setAdminActionStatus(err instanceof Error ? err.message : "Verification failed");
                  }
                }}
              >
                Approve &amp; Issue Pass
              </Button>
              <Button
                tone="outline"
                disabled={!adminRegId.trim() || adminRejectReason.trim().length < 4}
                onClick={async () => {
                  setAdminActionStatus(null);
                  try {
                    const { error } = await supabase.functions.invoke("admin-verify-payment", {
                      body: {
                        action: "reject",
                        registration_id: adminRegId.trim(),
                        rejection_reason: adminRejectReason.trim(),
                      },
                    });
                    if (error) throw error;
                    setAdminActionStatus("PAYMENT REJECTED");
                    await refreshAdminRows();
                  } catch (err) {
                    setAdminActionStatus(err instanceof Error ? err.message : "Rejection failed");
                  }
                }}
              >
                Reject Payment
              </Button>
            </div>
            {adminActionStatus && (
              <p role="status" style={{ padding: "0 1rem 1rem", color: "#d4af37", fontWeight: 600 }}>
                {adminActionStatus}
              </p>
            )}
          </div>
        )}

        {admin && isAuthorizedAdmin && active === "QR Check-in" && (
          <div className="dash-panel" style={{ marginBottom: "1rem" }}>
            <div className="panel-head">
              <strong>QR ENTRY PASS CHECK-IN</strong>
            </div>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", padding: "1rem" }}>
              <input
                type="text"
                placeholder="Enter or scan PF27-PASS- token"
                value={qrTokenInput}
                onChange={(e) => setQrTokenInput(e.target.value)}
                style={{ flex: "1 1 260px", padding: "0.65rem 0.85rem", background: "#111", color: "#fff", border: "1px solid rgba(212,175,55,0.4)" }}
              />
              <Button
                tone="primary"
                disabled={!qrTokenInput.trim() || isCheckingIn}
                onClick={async () => {
                  setIsCheckingIn(true);
                  setCheckInStatus(null);
                  try {
                    const { data, error } = await supabase.functions.invoke("verify-pass", {
                      body: { pass_token: qrTokenInput.trim(), action: "check_in" },
                    });
                    if (error) throw error;
                    setCheckInStatus(data?.checked_in ? "CHECK-IN CONFIRMED" : "VALID PASS");
                  } catch (err) {
                    setCheckInStatus(err instanceof Error ? err.message : "Check-in failed");
                  } finally {
                    setIsCheckingIn(false);
                  }
                }}
              >
                {isCheckingIn ? "Verifying..." : "Verify & Check In"}
              </Button>
            </div>
            {checkInStatus && (
              <p role="status" style={{ padding: "0 1rem 1rem", color: "#d4af37", fontWeight: 600 }}>
                {checkInStatus}
              </p>
            )}
          </div>
        )}

        <div className="dash-panel">
          <div className="panel-head">
            <strong>{active.toUpperCase()}</strong>
            {!admin && active === "Digital entry pass" ? (
              <Button tone="primary" onClick={() => setView("pass")}>
                Open full pass
              </Button>
            ) : (
              <Button tone="outline" onClick={() => setView(admin ? "events" : "register")}>
                {admin ? "Preview catalog" : "Update registration"}
              </Button>
            )}
          </div>
          <div className="table-head">
            <span>RECORD</span>
            <span>STATUS</span>
            <span>SCHEDULE / UPDATED</span>
          </div>
          {rows.map((row) => (
            <div className="table-row" key={`${row.index}-${row.title}`}>
              <span>
                <b>0{row.index}</b>
                {row.title}
              </span>
              <span className={row.highlight ? "status-red" : ""}>{row.status}</span>
              <span>{row.updated}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
