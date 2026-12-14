import { useState, type FormEvent } from "react";
import Icon from "../components/ui/Icon";
import { ensureSupabaseSession, supabase } from "../services/supabaseClient";
import type { View } from "../types/heist";
import "./LoginPage.css";

export default function LoginPage({ setView }: { setView: (view: View) => void }) {
  const [staff, setStaff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (!staff) {
        await ensureSupabaseSession();
        const { data, error } = await supabase.rpc("login_pentafest_member", {
          p_member_code: String(fields.get("memberCode") ?? "").trim(),
          p_mobile: String(fields.get("mobile") ?? "").trim(),
        });
        if (error) throw new Error("Member login is unavailable. Please try again.");
        if (data !== true) throw new Error("Unable to log in. Check your Member ID and mobile number, or try again later.");
        setView("member");
        return;
      }
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: String(fields.get("email") ?? "").trim(),
        password: String(fields.get("password") ?? ""),
      });
      if (authError || !data.user) throw new Error("Unable to log in. Check your email and password.");
      const role = data.user.app_metadata.role;
      if (role === "admin" || role === "volunteer") {
        setView(role);
      } else {
        await supabase.auth.signOut({ scope: "local" });
        setError("This account does not have staff access.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to log in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-route-shell">
      <header className="login-minimal-header">
        <button
          type="button"
          className="login-wordmark"
          onClick={() => setView("home")}
        >
          <span className="display">PENTAFEST&apos;27</span>
          <small>THE HEIST</small>
        </button>
        <button
          type="button"
          className="login-home-btn"
          onClick={() => setView("home")}
        >
          Home
        </button>
      </header>

      <main className="member-login">
        <section className="member-login-card" aria-labelledby="member-login-title">
          <span className="login-corner login-corner--tl" aria-hidden="true" />
          <span className="login-corner login-corner--tr" aria-hidden="true" />
          <span className="login-corner login-corner--bl" aria-hidden="true" />
          <span className="login-corner login-corner--br" aria-hidden="true" />

          <p className="login-eyebrow">PENTAFEST&apos;27 · THE HEIST</p>
          <h1 id="member-login-title" className="login-heading">
            {staff ? "STAFF" : "PARTICIPANT"} <span>LOGIN</span>
          </h1>
          <p className="login-subtitle">
            {staff
              ? "Use your admin or volunteer account."
              : "Access your PENTAFEST’27 – THE HEIST participant portal."}
          </p>

          <form className="member-login-fields" onSubmit={handleLogin}>
            {staff ? (
              <>
                <label className="login-field-group">
                  <span className="login-field-label">Staff Email</span>
                  <div className="member-login-field">
                    <input
                      aria-label="Staff email"
                      name="email"
                      type="email"
                      placeholder="Enter your staff email"
                      autoComplete="username"
                      required
                    />
                  </div>
                </label>
                <label className="login-field-group">
                  <span className="login-field-label">Password</span>
                  <div className="member-login-field">
                    <input
                      aria-label="Password"
                      name="password"
                      type="password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </label>
              </>
            ) : (
              <>
                <label className="login-field-group">
                  <span className="login-field-label">Member ID</span>
                  <div className="member-login-field">
                    <input
                      aria-label="Member ID"
                      name="memberCode"
                      type="text"
                      placeholder="PF27-001001"
                      autoComplete="username"
                      required
                    />
                  </div>
                </label>
                <label className="login-field-group">
                  <span className="login-field-label">Registered Mobile Number</span>
                  <div className="member-login-field">
                    <input
                      aria-label="Registered Mobile Number"
                      name="mobile"
                      type="password"
                      inputMode="tel"
                      placeholder="Enter your registered mobile number"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </label>
              </>
            )}

            <button className="member-login-submit display" type="submit" disabled={busy}>
              <span>{busy ? "Logging in…" : "Log In"}</span>
              <Icon name="arrow" />
            </button>
          </form>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="member-login-switch"
            type="button"
            disabled={busy}
            onClick={() => {
              setStaff(!staff);
              setError("");
            }}
          >
            {staff ? "Participant Login" : "Admin or Volunteer Login"}
          </button>
        </section>
      </main>
    </div>
  );
}
