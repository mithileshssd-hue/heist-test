import { ensureSupabaseSession, supabase } from "./supabaseClient";

interface PaymentProofUploadResponse {
  proof_id?: string;
  upload_verified?: boolean;
  view_url?: string;
  error?: string;
}

export function validatePaymentProofFile(file: File): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Only JPEG, PNG, and WebP images are allowed.";
  }
  if (file.size < 1 || file.size > 1048576) {
    return "Select one payment screenshot no larger than 1 MB.";
  }
  return null;
}

export async function uploadPaymentProof({
  registrationId,
  file,
}: {
  registrationId: string;
  file: File;
}) {
  const validationError = validatePaymentProofFile(file);
  if (validationError) throw new Error(validationError);

  const session = await ensureSupabaseSession();
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!supabaseUrl || !publishableKey || !session?.access_token) {
    throw new Error("Authentication session and Supabase configuration required.");
  }

  const formData = new FormData();
  formData.append("registration_id", registrationId);
  formData.append("file", file);

  const res = await fetch(`${supabaseUrl}/functions/v1/payment-proof-url`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: formData,
  });

  const payload = (await res.json().catch(() => ({}))) as PaymentProofUploadResponse;
  if (!res.ok || !payload.proof_id || payload.upload_verified !== true) {
    throw new Error(payload.error || `Payment proof upload failed (${res.status})`);
  }

  return payload.proof_id;
}

export async function getPaymentProofViewUrl(proofId: string) {
  await ensureSupabaseSession();

  const { data, error } = await supabase.functions.invoke<PaymentProofUploadResponse>(
    "payment-proof-url",
    {
      body: {
        action: "view",
        proof_id: proofId,
      },
    },
  );

  if (error) throw error;
  if (!data?.view_url) {
    throw new Error("Payment proof URL could not be generated.");
  }

  return data.view_url;
}
