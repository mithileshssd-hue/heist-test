import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "npm:@aws-sdk/client-s3@3.914.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.914.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE = 1048576; // 1 MiB
const URL_EXPIRATION_SECONDS = 300;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

function detectImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function extensionForType(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const r2AccountId = Deno.env.get("R2_ACCOUNT_ID") ?? "";
  const r2AccessKeyId = Deno.env.get("R2_ACCESS_KEY_ID") ?? "";
  const r2SecretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY") ?? "";
  const r2Bucket = Deno.env.get("R2_BUCKET_NAME") ?? "";

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !r2AccountId || !r2AccessKeyId || !r2SecretAccessKey || !r2Bucket) {
    return jsonResponse({ error: "Server storage configuration is incomplete" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return jsonResponse({ error: "Authentication required" }, 401);
  }

  const r2Client = new S3Client({
    region: "auto",
    endpoint: `https://${r2AccountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: r2AccessKeyId, secretAccessKey: r2SecretAccessKey },
  });

  const reqContentType = req.headers.get("content-type") ?? "";
  if (reqContentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const registrationId = form?.get("registration_id");
    const file = form?.get("file");

    if (!isUuid(registrationId) || !(file instanceof File)) {
      return jsonResponse({ error: "Valid registration_id and image file are required" }, 400);
    }
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      return jsonResponse({ error: "Payment screenshot must be between 1 byte and 1 MiB" }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detectedType = detectImageType(bytes);
    if (!detectedType || !ALLOWED_TYPES.has(detectedType)) {
      return jsonResponse({ error: "Only valid JPEG, PNG, and WebP images are permitted" }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const cutoffIso = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: expiredRows } = await adminClient
      .from("payment_proofs")
      .select("id, object_key")
      .eq("upload_verified", false)
      .lt("created_at", cutoffIso)
      .limit(10);

    // Expired objects are independent and the query caps each cleanup batch.
    await Promise.allSettled((expiredRows ?? []).map(async (row) => {
      await r2Client.send(new DeleteObjectCommand({ Bucket: r2Bucket, Key: row.object_key }));
      await adminClient.from("payment_proofs").delete().eq("id", row.id).eq("upload_verified", false);
    }));

    const objectKey = `payment-proofs/${user.id}/${registrationId}/${crypto.randomUUID()}.${extensionForType(detectedType)}`;
    const { error: reserveError } = await adminClient.rpc("reserve_payment_proof_upload", {
      p_registration_id: registrationId,
      p_owner_id: user.id,
      p_object_key: objectKey,
      p_content_type: detectedType,
      p_file_size: bytes.byteLength,
    });
    if (reserveError) {
      return jsonResponse({ error: reserveError.message }, 409);
    }

    try {
      await r2Client.send(
        new PutObjectCommand({
          Bucket: r2Bucket,
          Key: objectKey,
          Body: bytes,
          ContentType: detectedType,
          ContentLength: bytes.byteLength,
          IfNoneMatch: "*",
        }),
      );
    } catch {
      await adminClient.from("payment_proofs").delete().eq("object_key", objectKey).eq("upload_verified", false);
      return jsonResponse({ error: "Failed to store screenshot in R2" }, 502);
    }

    const { data: proofId, error: attachError } = await adminClient.rpc("attach_payment_proof", {
      p_registration_id: registrationId,
      p_owner_id: user.id,
      p_object_key: objectKey,
      p_content_type: detectedType,
      p_file_size: bytes.byteLength,
    });
    if (attachError || !proofId) {
      return jsonResponse({ error: attachError?.message || "Failed to finalize screenshot record" }, 409);
    }

    return jsonResponse({ proof_id: proofId, upload_verified: true, file_size: bytes.byteLength });
  }

  const payload = await req.json().catch(() => null);
  if (payload?.action === "view" && isUuid(payload.proof_id)) {
    const { data: proof, error: proofError } = await supabase
      .from("payment_proofs")
      .select("object_key")
      .eq("id", payload.proof_id)
      .maybeSingle();

    if (proofError || !proof) {
      return jsonResponse({ error: "Payment proof not found or not authorized" }, 403);
    }

    const viewUrl = await getSignedUrl(
      r2Client,
      new GetObjectCommand({ Bucket: r2Bucket, Key: proof.object_key }),
      { expiresIn: URL_EXPIRATION_SECONDS },
    );
    return jsonResponse({ view_url: viewUrl, expires_at: new Date(Date.now() + URL_EXPIRATION_SECONDS * 1000).toISOString() });
  }

  return jsonResponse({ error: "Unsupported request" }, 400);
});
