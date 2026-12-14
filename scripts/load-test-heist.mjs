const BASE_URL = process.env.TEST_SUPABASE_URL || "http://127.0.0.1:54321";
const LEVELS = [50, 100, 250, 500, 1000, 1500];

async function runLevel(concurrency) {
  const start = performance.now();
  const latencies = [];
  let errors = 0;

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}/rest/v1/events?select=slug,name`);
        if (!res.ok) errors++;
      } catch {
        errors++;
      } finally {
        latencies.push(performance.now() - t0);
      }
    }),
  );

  const totalMs = performance.now() - start;
  latencies.sort((a, b) => a - b);
  const avgMs = latencies.reduce((s, v) => s + v, 0) / latencies.length;
  const p95Ms = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];
  const rps = (concurrency / (totalMs / 1000)).toFixed(1);
  console.log(
    `Concurrency ${String(concurrency).padStart(4)}: ${rps} req/s | avg ${avgMs.toFixed(1)}ms | p95 ${p95Ms.toFixed(1)}ms | errors ${errors}`,
  );
}

// Authenticated registration load test (100 and 250 concurrent simulated students)
const ANON_KEY = process.env.TEST_SUPABASE_ANON_KEY || "";
async function runAuthRegLoad(concurrency) {
  const tStart = performance.now();
  const statusCounts = {};
  await Promise.all(
    Array.from({ length: concurrency }, async (_, idx) => {
      try {
        const authRes = await fetch(`${BASE_URL}/auth/v1/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY },
          body: JSON.stringify({}),
        });
        const authJson = await authRes.json().catch(() => ({}));
        if (!authJson.access_token) {
          const k = `auth_${authRes.status}`;
          statusCounts[k] = (statusCounts[k] || 0) + 1;
          return;
        }
        const regRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: ANON_KEY,
            Authorization: `Bearer ${authJson.access_token}`,
          },
          body: JSON.stringify({
            idempotencyKey: `LOAD-${concurrency}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            teamName: `Load Squad ${idx}`,
            teamSize: 1,
            eventSlugs: ["paperspark", "pixel-perfect", "tech-titans"],
            participants: [
              {
                full_name: `Load Student ${idx}`,
                college: "KPRIET",
                department: "CSE",
                year_of_study: "III Year",
                email: `load.${concurrency}.${Date.now()}.${idx}@example.com`,
                phone: "9876543210",
              },
            ],
            captchaToken: "1x00000000000000000000AA",
          }),
        });
        const k = `reg_${regRes.status}`;
        statusCounts[k] = (statusCounts[k] || 0) + 1;
      } catch {
        statusCounts.network_err = (statusCounts.network_err || 0) + 1;
      }
    }),
  );
  console.log(`Authenticated Registration Load (${concurrency} concurrent) in ${(performance.now() - tStart).toFixed(1)}ms:`, JSON.stringify(statusCounts));
}

if (ANON_KEY) {
  await runAuthRegLoad(100);
  await runAuthRegLoad(250);
}
