import { useEffect, useState } from "react";
import Button from "../components/ui/Button";
import { supabase } from "../services/supabaseClient";
import type { View } from "../types/heist";

export default function VolunteerDashboardPage({ setView }: { setView: (view: View) => void }) {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setAuthorized(data.user?.app_metadata.role === "volunteer");
    }, () => {
      if (active) setAuthorized(false);
    });
    return () => { active = false; };
  }, []);
  return (
    <main className="inner-page" style={{ padding: "8rem 2rem 3rem" }}>
      <h1 className="display">Volunteer Dashboard</h1>
      {authorized === null && <p role="status">Checking volunteer access…</p>}
      {authorized === false && <Button onClick={() => setView("login")}>Return to Login</Button>}
      {authorized && <p>You’re signed in as a volunteer.</p>}
    </main>
  );
}
