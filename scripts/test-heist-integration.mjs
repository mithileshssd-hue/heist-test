const BASE_URL = process.env.TEST_SUPABASE_URL || "http://127.0.0.1:54321";
const ANON_KEY = process.env.TEST_SUPABASE_ANON_KEY || "";
const SERVICE_KEY = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY || "";

async function run() {
  const results = [];
  const record = (name, status, pass, detail) => {
    results.push({ name, status, pass, detail });
    console.log(`[${pass ? "PASS" : "FAIL"}] ${name} (HTTP ${status}) — ${detail}`);
  };

  // 1. Auth health
  const healthRes = await fetch(`${BASE_URL}/auth/v1/health`);
  record("Auth Health", healthRes.status, healthRes.ok, healthRes.ok ? "OK" : "Failed");

  // 2. Canonical events
  const evRes = await fetch(`${BASE_URL}/rest/v1/events?select=slug,name`, {
    headers: ANON_KEY ? { apikey: ANON_KEY } : {},
  });
  const events = await evRes.json().catch(() => []);
  record(
    "Canonical Events (5)",
    evRes.status,
    evRes.ok && Array.isArray(events) && events.length === 5,
    `Found ${Array.isArray(events) ? events.length : 0} events`,
  );

  if (!ANON_KEY || !SERVICE_KEY) {
    console.log(
      "[BLOCKED] TEST_SUPABASE_ANON_KEY and TEST_SUPABASE_SERVICE_ROLE_KEY are required to execute authenticated Edge Function and RPC tests.",
    );
    process.exit(0);
  }

  // 3. Anonymous auth session
  const authRes = await fetch(`${BASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON_KEY },
    body: JSON.stringify({}),
  });
  const authJson = await authRes.json().catch(() => ({}));
  const accessToken = authJson.access_token;
  record(
    "Anonymous Auth Session",
    authRes.status,
    authRes.ok && Boolean(accessToken),
    accessToken ? "Session created" : JSON.stringify(authJson),
  );
  if (!accessToken) process.exit(1);

  // 4. Team sizes 1-5 registration
  let testRegId = null;
  for (const teamSize of [1, 2, 3, 4, 5]) {
    const participants = Array.from({ length: teamSize }, (_, i) => ({
      full_name: `Test Member ${i + 1}`,
      college: "KPRIET",
      department: "CSE",
      year_of_study: "III Year",
      email: `test.t${teamSize}.m${i + 1}.${Date.now()}@example.com`,
      phone: `98765432${String(10 + i)}`,
    }));

    const regRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        idempotencyKey: `TEST-${teamSize}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        teamName: `Heist Squad ${teamSize}`,
        teamSize,
        eventSlugs: ["paperspark", "pixel-perfect", "tech-titans"],
        participants,
        captchaToken: "1x00000000000000000000AA",
      }),
    });
    const regJson = await regRes.json().catch(() => ({}));
    const expectedPaise = teamSize * 29900;
    const ok =
      regRes.ok &&
      Boolean(regJson.registration_id) &&
      String(regJson.registration_ref || "").startsWith("PF27-") &&
      regJson.amount_paise === expectedPaise;
    record(
      `Register Team Size ${teamSize} (${expectedPaise} paise)`,
      regRes.status,
      ok,
      ok ? `ref=${regJson.registration_ref}, amount=${regJson.amount_paise}` : JSON.stringify(regJson),
    );
    if (teamSize === 1 && regJson.registration_id) {
      testRegId = regJson.registration_id;
    }
  }

  console.log("\n[SECTION] Screenshot Upload, Payment & Admin Verification Tests");
  if (!testRegId) {
    record("Screenshot/Payment Setup", 0, false, "Missing registration_id from Team Size 1");
  } else {
    const uploadOne = async (bytes, mime, name) => {
      const form = new FormData();
      form.append("registration_id", testRegId);
      form.append("file", new Blob([bytes], { type: mime }), name);
      const r = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
        method: "POST",
        headers: { apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` },
        body: form,
      });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    };

    const u1 = await uploadOne(SYNTHETIC_PNG, "image/png", "p1.png");
    record("Upload PNG (1/4)", u1.status, u1.status === 200 && u1.json.upload_verified === true, JSON.stringify(u1.json));
    const u2 = await uploadOne(SYNTHETIC_JPEG, "image/jpeg", "p2.jpg");
    record("Upload JPEG (2/4)", u2.status, u2.status === 200 && u2.json.upload_verified === true, JSON.stringify(u2.json));
    const u3 = await uploadOne(SYNTHETIC_WEBP, "image/webp", "p3.webp");
    record("Upload WebP (3/4)", u3.status, u3.status === 200 && u3.json.upload_verified === true, JSON.stringify(u3.json));
    const u4 = await uploadOne(SYNTHETIC_PNG, "image/png", "p4.png");
    record("Upload PNG (4/4)", u4.status, u4.status === 200 && u4.json.upload_verified === true, JSON.stringify(u4.json));
    const u5 = await uploadOne(SYNTHETIC_PNG, "image/png", "p5.png");
    record("Reject 5th Screenshot", u5.status, u5.status === 409, JSON.stringify(u5.json));

    // 6. Payment submission
    const utr = `UTR${Date.now()}`;
    const payRes = await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ registration_id: testRegId, utr }),
    });
    const payJson = await payRes.json().catch(() => ({}));
    record("Submit Payment (pending)", payRes.status, payRes.ok && payJson.status === "pending", JSON.stringify(payJson));

    // 7. Non-admin verification rejection
    const nonAdminRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ registration_id: testRegId, amount_paise: 29900, bank_utr: utr }),
    });
    record("Reject Non-Admin Verification", nonAdminRes.status, nonAdminRes.status === 403, `HTTP ${nonAdminRes.status}`);

    // 8. Screenshot security: reject >1 MiB, reject invalid file, and test signed view URL
    const oversizedForm = new FormData();
    oversizedForm.append("registration_id", testRegId);
    oversizedForm.append("file", new Blob([new Uint8Array(1048577)], { type: "image/png" }), "big.png");
    const bigRes = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
      method: "POST",
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` },
      body: oversizedForm,
    });
    record("Reject >1 MiB Screenshot", bigRes.status, bigRes.status === 400, `HTTP ${bigRes.status}`);

    const badForm = new FormData();
    badForm.append("registration_id", testRegId);
    badForm.append("file", new Blob([new TextEncoder().encode("not-an-image")], { type: "image/png" }), "fake.png");
    const badRes = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
      method: "POST",
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` },
      body: badForm,
    });
    record("Reject Invalid/Disguised Image", badRes.status, badRes.status === 400, `HTTP ${badRes.status}`);

    if (u1.json.proof_id) {
      const viewRes = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ANON_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ action: "view", proof_id: u1.json.proof_id }),
      });
      const viewJson = await viewRes.json().catch(() => ({}));
      let downloadedOk = false;
      if (viewRes.ok && viewJson.view_url) {
        const dlRes = await fetch(viewJson.view_url);
        const dlBuf = new Uint8Array(await dlRes.arrayBuffer());
        downloadedOk = dlRes.ok && dlBuf.byteLength === SYNTHETIC_PNG.byteLength;
      }
      record("Authorized Signed View URL & Download", viewRes.status, viewRes.ok && downloadedOk, downloadedOk ? "Downloaded bytes match" : JSON.stringify(viewJson));
    }

    // 9. Create local test administrator & test admin-verify-payment + verify-pass
    console.log("\n[SECTION] Admin Verification & Digital Entry Pass Tests");
    const adminEmail = `admin.${Date.now()}@kpriet.ac.in`;
    const adminPassword = `HeistAdmin!${Date.now()}`;
    const createAdminRes = await fetch(`${BASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
      },
      body: JSON.stringify({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
        app_metadata: { role: "admin" },
      }),
    });
    const adminLoginRes = await fetch(`${BASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    const adminLoginJson = await adminLoginRes.json().catch(() => ({}));
    const adminToken = adminLoginJson.access_token;
    record("Local Test Admin Auth", adminLoginRes.status, createAdminRes.ok && Boolean(adminToken), adminToken ? "Admin session created" : "Admin login failed");

    if (adminToken) {
      const wrongAmtRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ registration_id: testRegId, amount_paise: 29500, bank_utr: utr }),
      });
      record("Reject Incorrect Bank Amount (29500)", wrongAmtRes.status, wrongAmtRes.status === 400, `HTTP ${wrongAmtRes.status}`);

      const wrongUtrRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ registration_id: testRegId, amount_paise: 29900, bank_utr: "WRONGUTR999" }),
      });
      record("Reject Incorrect Bank UTR", wrongUtrRes.status, wrongUtrRes.status === 400, `HTTP ${wrongUtrRes.status}`);

      const verifyRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ registration_id: testRegId, amount_paise: 29900, bank_utr: utr }),
      });
      const verifyJson = await verifyRes.json().catch(() => ({}));
      const passToken = verifyJson.pass_token;
      record(
        "Admin Verify Payment & Issue PF27-PASS",
        verifyRes.status,
        verifyRes.ok && String(passToken || "").startsWith("PF27-PASS-"),
        passToken ? `pass_token=PF27-PASS-****` : JSON.stringify(verifyJson),
      );

      // Idempotent repeated verification
      const retryVerifyRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ registration_id: testRegId, amount_paise: 29900, bank_utr: utr }),
      });
      const retryVerifyJson = await retryVerifyRes.json().catch(() => ({}));
      record(
        "Idempotent Admin Verification (No Duplicate Pass)",
        retryVerifyRes.status,
        retryVerifyRes.ok && retryVerifyJson.pass_token === passToken,
        retryVerifyJson.pass_token === passToken ? "Same pass_token returned" : "Mismatch",
      );

      if (passToken) {
        const passRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ pass_token: passToken }),
        });
        const passJson = await passRes.json().catch(() => ({}));
        record("Validate Issued PF27-PASS Token", passRes.status, passRes.ok && passJson.valid === true, `HTTP ${passRes.status}`);

        // Authorized QR check-in & duplicate check-in rejection
        const checkInRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ pass_token: passToken, action: "check_in" }),
        });
        const checkInJson = await checkInRes.json().catch(() => ({}));
        record("Authorized QR Check-In", checkInRes.status, checkInRes.ok && checkInJson.checked_in === true, `HTTP ${checkInRes.status}`);

        const dupCheckInRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ pass_token: passToken, action: "check_in" }),
        });
        record("Reject Duplicate QR Check-In", dupCheckInRes.status, dupCheckInRes.status === 409, `HTTP ${dupCheckInRes.status}`);

        const nonAdminPassRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ pass_token: passToken }),
        });
        record("Reject Non-Admin Pass Validation", nonAdminPassRes.status, nonAdminPassRes.status === 403, `HTTP ${nonAdminPassRes.status}`);

        const invalidPassRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ pass_token: "PF27-PASS-INVALID0000" }),
        });
        const invalidPassJson = await invalidPassRes.json().catch(() => ({}));
        record("Reject Invalid PF27-PASS Token", invalidPassRes.status, invalidPassRes.status === 404, invalidPassJson.error || `HTTP ${invalidPassRes.status}`);
      }
    }

    // 10. Cross-user & Registration/Payment Validation Tests (second anonymous user)
    console.log("\n[SECTION] Cross-User & Validation Security Tests");
    const otherAuthRes = await fetch(`${BASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY },
      body: JSON.stringify({}),
    });
    const otherAuthJson = await otherAuthRes.json().catch(() => ({}));
    const otherToken = otherAuthJson.access_token;
    if (otherToken) {
      const crossUploadForm = new FormData();
      crossUploadForm.append("registration_id", testRegId);
      crossUploadForm.append("file", new Blob([SYNTHETIC_PNG], { type: "image/png" }), "cross.png");
      const crossUploadRes = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
        method: "POST",
        headers: { apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
        body: crossUploadForm,
      });
      const crossUploadJson = await crossUploadRes.json().catch(() => ({}));
      record(
        "Reject Cross-User Screenshot Upload",
        crossUploadRes.status,
        (crossUploadRes.status === 409 || crossUploadRes.status === 403) &&
          String(crossUploadJson.error || "").includes("unauthorized"),
        crossUploadJson.error || `HTTP ${crossUploadRes.status}`,
      );

      const crossPayRes = await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
        body: JSON.stringify({ registration_id: testRegId, utr: `CROSS${Date.now()}` }),
      });
      const crossPayJson = await crossPayRes.json().catch(() => ({}));
      record(
        "Reject Cross-User Payment Submission",
        crossPayRes.status,
        (crossPayRes.status === 400 || crossPayRes.status === 403) &&
          String(crossPayJson.error || "").includes("unauthorized"),
        crossPayJson.error || `HTTP ${crossPayRes.status}`,
      );

      const badSizeRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
        body: JSON.stringify({
          idempotencyKey: `BAD-SIZE-${Date.now()}`,
          teamName: "Bad Size",
          teamSize: 0,
          eventSlugs: ["paperspark", "pixel-perfect", "tech-titans"],
          participants: [],
          captchaToken: "1x00000000000000000000AA",
        }),
      });
      record("Reject Invalid Team Size (0)", badSizeRes.status, badSizeRes.status === 400, `HTTP ${badSizeRes.status}`);

      const badEventsRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
        body: JSON.stringify({
          idempotencyKey: `BAD-EV-${Date.now()}`,
          teamName: "Bad Events",
          teamSize: 1,
          eventSlugs: ["paperspark", "pixel-perfect"],
          participants: [{ full_name: "Test", college: "KPRIET", department: "CSE", year_of_study: "III Year", email: `badev.${Date.now()}@example.com`, phone: "9876543210" }],
          captchaToken: "1x00000000000000000000AA",
        }),
      });
      record("Reject Fewer Than 3 Events", badEventsRes.status, badEventsRes.status === 400, `HTTP ${badEventsRes.status}`);

      // 11. Payment security: missing UTR, missing proof, duplicate UTR, and admin rejection
      const otherRegRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
        body: JSON.stringify({
          idempotencyKey: `OTHER-REG-${Date.now()}`,
          teamName: "Other Squad",
          teamSize: 1,
          eventSlugs: ["paperspark", "pixel-perfect", "tech-titans"],
          participants: [{ full_name: "Other Leader", college: "KPRIET", department: "CSE", year_of_study: "III Year", email: `other.${Date.now()}@example.com`, phone: "9876543211" }],
          captchaToken: "1x00000000000000000000AA",
        }),
      });
      const otherRegJson = await otherRegRes.json().catch(() => ({}));
      const otherRegId = otherRegJson.registration_id;
      if (otherRegId) {
        const missingUtrRes = await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
          body: JSON.stringify({ registration_id: otherRegId, utr: "" }),
        });
        record("Reject Missing UTR", missingUtrRes.status, missingUtrRes.status === 400, `HTTP ${missingUtrRes.status}`);

        const noProofRes = await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
          body: JSON.stringify({ registration_id: otherRegId, utr: `NOPROOF${Date.now()}` }),
        });
        const noProofJson = await noProofRes.json().catch(() => ({}));
        record("Reject Payment Without Proof", noProofRes.status, noProofRes.status === 400 && String(noProofJson.error || "").includes("screenshot"), noProofJson.error || `HTTP ${noProofRes.status}`);

        const pForm = new FormData();
        pForm.append("registration_id", otherRegId);
        pForm.append("file", new Blob([SYNTHETIC_PNG], { type: "image/png" }), "other.png");
        await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
          method: "POST",
          headers: { apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
          body: pForm,
        });

        const dupUtrRes = await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
          body: JSON.stringify({ registration_id: otherRegId, utr }),
        });
        const dupUtrJson = await dupUtrRes.json().catch(() => ({}));
        record("Reject Duplicate UTR Across Registrations", dupUtrRes.status, dupUtrRes.status === 400 && String(dupUtrJson.error || "").includes("already"), dupUtrJson.error || `HTTP ${dupUtrRes.status}`);

        // Submit valid UTR on otherRegId, then test admin rejection with mandatory reason
        const otherUtr = `OTHERUTR${Date.now()}`;
        await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
          body: JSON.stringify({ registration_id: otherRegId, utr: otherUtr }),
        });
        if (adminToken) {
          const rejectRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ action: "reject", registration_id: otherRegId, rejection_reason: "UTR not found in bank statement" }),
          });
          const rejectJson = await rejectRes.json().catch(() => ({}));
          record("Admin Reject Payment With Reason", rejectRes.status, rejectRes.ok && rejectJson.status === "failed", JSON.stringify(rejectJson));

          const badReasonRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ action: "reject", registration_id: otherRegId, rejection_reason: "no" }),
          });
          record("Reject Payment Rejection Without Reason", badReasonRes.status, badReasonRes.status === 400, `HTTP ${badReasonRes.status}`);

          const nonAdminRejectRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({ action: "reject", registration_id: otherRegId, rejection_reason: "Unauthorized attempt" }),
          });
          record("Reject Unauthorized Payment Rejection", nonAdminRejectRes.status, nonAdminRejectRes.status === 403, `HTTP ${nonAdminRejectRes.status}`);
        }

        // 12. Concurrent Transaction Security Tests (fresh user & registration)
        console.log("\n[SECTION] Concurrent Transaction Security Tests");
        const concAuthRes = await fetch(`${BASE_URL}/auth/v1/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: ANON_KEY },
          body: JSON.stringify({}),
        });
        const concToken = (await concAuthRes.json().catch(() => ({}))).access_token;
        if (concToken && adminToken) {
          const concRegRes = await fetch(`${BASE_URL}/functions/v1/register-participant`, {
            method: "POST",
            headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
            body: JSON.stringify({
              idempotencyKey: `CONC-REG-${Date.now()}`,
              teamName: "Concurrent Squad",
              teamSize: 1,
              eventSlugs: ["paperspark", "pixel-perfect", "tech-titans"],
              participants: [{ full_name: "Conc Leader", college: "KPRIET", department: "CSE", year_of_study: "III Year", email: `conc.${Date.now()}@example.com`, phone: "9876543212" }],
              captchaToken: "1x00000000000000000000AA",
            }),
          });
          const concRegId = (await concRegRes.json().catch(() => ({}))).registration_id;
          if (concRegId) {
            // 6 simultaneous screenshot uploads -> max 4 succeed
            const uploadResults = await Promise.all(
              Array.from({ length: 6 }, (_, i) => {
                const f = new FormData();
                f.append("registration_id", concRegId);
                f.append("file", new Blob([SYNTHETIC_PNG], { type: "image/png" }), `c${i}.png`);
                return fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
                  method: "POST",
                  headers: { apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
                  body: f,
                });
              }),
            );
            const okUploads = uploadResults.filter((r) => r.status === 200).length;
            record("Concurrent Screenshot Uploads (6 -> max 4)", 200, okUploads === 4, `${okUploads}/6 succeeded`);

            const concUtr = `CONCUTR${Date.now()}`;
            await fetch(`${BASE_URL}/functions/v1/submit-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
              body: JSON.stringify({ registration_id: concRegId, utr: concUtr }),
            });

            // 5 simultaneous admin approvals -> all return same pass_token
            const approvalPayloads = await Promise.all(
              Array.from({ length: 5 }, () =>
                fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                  body: JSON.stringify({ registration_id: concRegId, amount_paise: 29900, bank_utr: concUtr }),
                }).then((r) => r.json().catch(() => ({}))),
              ),
            );
            const tokens = approvalPayloads.map((p) => p.pass_token).filter(Boolean);
            const uniqueTokens = new Set(tokens);
            record("Concurrent Admin Approvals (5 -> 1 pass)", 200, tokens.length === 5 && uniqueTokens.size === 1, `${tokens.length}/5 ok, ${uniqueTokens.size} unique token`);

            const concPassToken = tokens[0];
            if (concPassToken) {
              // 10 simultaneous QR check-ins -> exactly 1 succeeds (200), 9 get 409
              const checkInStatuses = await Promise.all(
                Array.from({ length: 10 }, () =>
                  fetch(`${BASE_URL}/functions/v1/verify-pass`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                    body: JSON.stringify({ pass_token: concPassToken, action: "check_in" }),
                  }).then((r) => r.status),
                ),
              );
              const ci200 = checkInStatuses.filter((s) => s === 200).length;
              const ci409 = checkInStatuses.filter((s) => s === 409).length;
              record("Concurrent QR Check-In (10 -> 1x200, 9x409)", 200, ci200 === 1 && ci409 === 9, `200:${ci200}, 409:${ci409}`);

              const nonAdminCheckInRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
                body: JSON.stringify({ pass_token: concPassToken, action: "check_in" }),
              });
              record("Reject Unauthorized QR Check-In", nonAdminCheckInRes.status, nonAdminCheckInRes.status === 403, `HTTP ${nonAdminCheckInRes.status}`);

              const rejectVerifiedRes = await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                body: JSON.stringify({ action: "reject", registration_id: concRegId, rejection_reason: "Should not reject verified" }),
              });
              record("Prevent Rejection of Verified Payment", rejectVerifiedRes.status, rejectVerifiedRes.status === 409, `HTTP ${rejectVerifiedRes.status}`);

              // Revoke pass via service_role and verify revoked pass rejection
              await fetch(`${BASE_URL}/rest/v1/entry_passes?pass_token=eq.${concPassToken}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
                body: JSON.stringify({ status: "revoked", revoked_at: new Date().toISOString() }),
              });
              const revokedRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                body: JSON.stringify({ pass_token: concPassToken, action: "check_in" }),
              });
              record("Reject Revoked Pass Check-In", revokedRes.status, revokedRes.status === 403, `HTTP ${revokedRes.status}`);

              // Prevent repeated admin approval from reactivating revoked pass
              await fetch(`${BASE_URL}/functions/v1/admin-verify-payment`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                body: JSON.stringify({ registration_id: concRegId, amount_paise: 29900, bank_utr: concUtr }),
              });
              const stillRevokedRes = await fetch(`${BASE_URL}/functions/v1/verify-pass`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${adminToken}` },
                body: JSON.stringify({ pass_token: concPassToken }),
              });
              record("Prevent Revoked Pass Reactivation", stillRevokedRes.status, stillRevokedRes.status === 403, `HTTP ${stillRevokedRes.status}`);

              // Direct RPC & RLS protection
              const directRpcRes = await fetch(`${BASE_URL}/rest/v1/rpc/verify_pentafest_payment`, {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
                body: JSON.stringify({ p_registration_id: concRegId, p_amount_paise: 29900, p_admin_id: null, p_bank_utr: concUtr }),
              });
              record("Block Direct Client RPC verify_pentafest_payment", directRpcRes.status, !directRpcRes.ok, `HTTP ${directRpcRes.status}`);

              const directPatchRes = await fetch(`${BASE_URL}/rest/v1/payments?registration_id=eq.${concRegId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${concToken}` },
                body: JSON.stringify({ status: "verified" }),
              });
              record("Block Direct Client PATCH on payments", directPatchRes.status, !directPatchRes.ok, `HTTP ${directPatchRes.status}`);

              if (u1.json.proof_id) {
                const crossViewRes = await fetch(`${BASE_URL}/functions/v1/payment-proof-url`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${otherToken}` },
                  body: JSON.stringify({ action: "view", proof_id: u1.json.proof_id }),
                });
                record("Reject Cross-User Screenshot View", crossViewRes.status, crossViewRes.status === 403, `HTTP ${crossViewRes.status}`);
              }
            }
          }
        }
      }
    }
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

// Helper: minimal valid 1x1 PNG, JPEG, WebP buffers for isolated storage tests
export const SYNTHETIC_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

export const SYNTHETIC_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
export const SYNTHETIC_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
