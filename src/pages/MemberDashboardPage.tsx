import { useEffect, useState } from "react";
import Button from "../components/ui/Button";
import { supabase } from "../services/supabaseClient";
import type { View } from "../types/heist";

type MemberPortal = {
  memberId: string;
  fullName: string;
  teamId: string;
  teamName: string;
  paymentStatus: string;
};

export default function MemberDashboardPage({ setView }: { setView: (view: View) => void }) {
  const [member, setMember] = useState<MemberPortal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase.rpc("get_pentafest_member_portal");
        if (error) throw error;
        if (active) setMember(data as MemberPortal | null);
      } catch {
        if (active) setError("Unable to load the member portal.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function logout() {
    setError("");
    const { error } = await supabase.rpc("logout_pentafest_member");
    if (error) {
      setError("Unable to sign out. Please try again.");
      return;
    }
    setView("login");
  }

  return (
    <main className="inner-page" style={{ padding: "8rem 2rem 3rem" }}>
      <h1 className="display">Participant Portal</h1>
      {loading ? <p role="status">Loading your member details…</p> : member ? (
        <>
          <h2>{member.fullName}</h2>
          <dl>
            <dt>Member ID</dt><dd>{member.memberId}</dd>
            <dt>Team ID</dt><dd>{member.teamId}</dd>
            <dt>Team</dt><dd>{member.teamName}</dd>
            <dt>Payment status</dt><dd>{member.paymentStatus}</dd>
          </dl>
          <Button onClick={() => void logout()}>Log Out</Button>
        </>
      ) : (
        <Button onClick={() => setView("login")}>Return to Login</Button>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
