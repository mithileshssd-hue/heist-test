import { TEMPORARY_PERFORMER_PREVIEWS } from "../config/temporaryPreviewAssets";
import type {
  CharacterAssetManifest,
  CharacterAssetPurpose,
  CharacterAssetResolution,
  CharacterId,
  CharacterPermissionRecord,
  CharacterPoseState,
  PermissionStatus,
  PreloadProgress,
  ViewportProfile,
} from "../types/heist";

const MANIFEST_URL = "/assets/characters/asset-manifest.json";

const DEFAULT_PENDING_MANIFEST: CharacterAssetManifest = {
  version: 4,
  status: "authorized-source-assets-pending",
  characters: ["professor", "tokyo", "berlin", "rio", "nairobi"],
  permissions: {},
  requiredFoldersPerCharacter: {},
  priority: {
    essential: [
      "portraits",
      "full-body",
      "cutouts",
      "motion/walk",
      "motion/idle",
      "motion/breathing",
      "motion/academic",
    ],
    optional: ["models"],
  },
  naming: "{character}_{purpose}_{pose-or-state}_{view}_{version}.{ext}",
  mobileNaming: "{character}_{purpose}_{pose-or-state}_{view}_{version}_mobile.{ext}",
  note: "No original character file has been supplied. The UI continues to render labeled placeholders.",
};

let manifestPromise: Promise<CharacterAssetManifest> | null = null;
const resolutionCache = new Map<string, Promise<CharacterAssetResolution>>();

export function detectViewportProfile(): ViewportProfile {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(max-width: 600px)").matches ? "mobile" : "desktop";
  }
  return "desktop";
}

export function validateCharacterManifest(raw: unknown): CharacterAssetManifest {
  if (!raw || typeof raw !== "object") return DEFAULT_PENDING_MANIFEST;
  const candidate = raw as Partial<CharacterAssetManifest>;
  if (
    typeof candidate.version !== "number" ||
    typeof candidate.status !== "string" ||
    !Array.isArray(candidate.characters)
  ) {
    return DEFAULT_PENDING_MANIFEST;
  }
  return {
    ...DEFAULT_PENDING_MANIFEST,
    ...candidate,
    characters: candidate.characters.filter(
      (id): id is CharacterId =>
        id === "professor" || id === "tokyo" || id === "berlin" || id === "rio" || id === "nairobi",
    ),
  };
}

/**
 * Loads and validates the canonical character asset manifest once per session.
 * Never invents or substitutes unapproved likenesses.
 */
export async function loadCharacterManifest(): Promise<CharacterAssetManifest> {
  if (manifestPromise) return manifestPromise;

  manifestPromise = fetch(MANIFEST_URL, { cache: "no-cache" })
    .then(async (response) => {
      if (!response.ok) return DEFAULT_PENDING_MANIFEST;
      const parsed: unknown = await response.json();
      return validateCharacterManifest(parsed);
    })
    .catch(() => DEFAULT_PENDING_MANIFEST);

  return manifestPromise;
}

export function resolveCharacterPermission(
  manifest: CharacterAssetManifest,
  characterId: CharacterId,
  purpose: CharacterAssetPurpose,
): {
  allowed: boolean;
  status: PermissionStatus;
  licenseRef: string | null;
  reason: string | null;
} {
  if (manifest.status !== "approved") {
    return {
      allowed: false,
      status: "pending",
      licenseRef: null,
      reason: manifest.note ?? "Manifest status is pending authorized source approval.",
    };
  }

  const record: CharacterPermissionRecord | undefined = manifest.permissions?.[characterId];
  if (!record) {
    return {
      allowed: false,
      status: "pending",
      licenseRef: null,
      reason: `No permission record found for ${characterId}.`,
    };
  }

  if (record.permissionStatus !== "approved") {
    return {
      allowed: false,
      status: record.permissionStatus,
      licenseRef: record.licenseRef ?? null,
      reason: record.notes ?? `Permission status for ${characterId} is ${record.permissionStatus}.`,
    };
  }

  if (record.approvedPurposes.length > 0 && !record.approvedPurposes.includes(purpose)) {
    return {
      allowed: false,
      status: "restricted",
      licenseRef: record.licenseRef ?? null,
      reason: `${characterId} permission does not include ${purpose}.`,
    };
  }

  return {
    allowed: true,
    status: "approved",
    licenseRef: record.licenseRef ?? null,
    reason: null,
  };
}

/**
 * Builds deterministic desktop and mobile asset candidate paths matching public/assets/characters/contract.
 * Supports WebM alpha + MP4 (H.264/HEVC) for motion clips and AVIF/WebP/PNG for still plates.
 */
export function buildCharacterAssetPaths(
  characterId: CharacterId,
  purpose: CharacterAssetPurpose,
  poseOrState: CharacterPoseState = "neutral",
  view: "front" | "3q" = "front",
  version = "v01",
) {
  const baseFolder = `/assets/characters/${characterId}/${purpose}`;
  const slugPurpose = purpose.replace("/", "-");
  const stem = `${characterId}_${slugPurpose}_${poseOrState}_${view}_${version}`;
  const mobileStem = `${stem}_mobile`;

  if (purpose === "models") {
    return {
      modelSrc: `${baseFolder}/${stem}.glb`,
      avifSrc: null,
      webpSrc: null,
      fallbackSrc: null,
      mobileSrc: null,
      motionWebmSrc: null,
      motionMp4Src: null,
      mobileMotionWebmSrc: null,
      mobileMotionMp4Src: null,
    };
  }

  if (purpose.startsWith("motion/")) {
    return {
      modelSrc: null,
      avifSrc: null,
      webpSrc: null,
      fallbackSrc: null,
      mobileSrc: null,
      motionWebmSrc: `${baseFolder}/${stem}.webm`,
      motionMp4Src: `${baseFolder}/${stem}.mp4`,
      mobileMotionWebmSrc: `${baseFolder}/${mobileStem}.webm`,
      mobileMotionMp4Src: `${baseFolder}/${mobileStem}.mp4`,
    };
  }

  return {
    modelSrc: null,
    avifSrc: `${baseFolder}/${stem}.avif`,
    webpSrc: `${baseFolder}/${stem}.webp`,
    fallbackSrc: `${baseFolder}/${stem}.png`,
    mobileSrc: `${baseFolder}/${mobileStem}.webp`,
    motionWebmSrc: null,
    motionMp4Src: null,
    mobileMotionWebmSrc: null,
    mobileMotionMp4Src: null,
  };
}

async function probeUrl(url: string, validPrefix: string, signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch(url, { method: "HEAD", signal });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok) return false;
    if (validPrefix === "model/") {
      return (
        contentType.includes("model/") ||
        contentType.includes("gltf") ||
        contentType.includes("octet-stream")
      );
    }
    return contentType.startsWith(validPrefix);
  } catch {
    return false;
  }
}

async function resolvePosterImage(
  manifest: CharacterAssetManifest,
  characterId: CharacterId,
  poseOrState: CharacterPoseState,
  view: "front" | "3q",
  viewport: ViewportProfile,
): Promise<string | null> {
  const fallbackPurposes: CharacterAssetPurpose[] = ["cutouts", "full-body", "portraits"];
  for (const posterPurpose of fallbackPurposes) {
    const perm = resolveCharacterPermission(manifest, characterId, posterPurpose);
    if (!perm.allowed) continue;
    const paths = buildCharacterAssetPaths(characterId, posterPurpose, poseOrState, view);
    const candidates = [
      viewport === "mobile" ? paths.mobileSrc : null,
      paths.webpSrc,
      paths.fallbackSrc,
      paths.avifSrc,
    ].filter((u): u is string => Boolean(u));
    for (const url of candidates) {
      if (await probeUrl(url, "image/")) return url;
    }
  }
  return null;
}

/**
 * Resolves a character's approved asset for a given scene purpose and viewport profile.
 * Enforces permissionStatus before probing or exposing any media URL, supports dual WebM/MP4
 * motion sources with still poster fallback, and optionally falls back to secondary purpose.
 */
export function resolveCharacterAsset(
  characterId: CharacterId,
  purpose: CharacterAssetPurpose = "cutouts",
  poseOrState: CharacterPoseState = "neutral",
  view: "front" | "3q" = "front",
  viewport: ViewportProfile = detectViewportProfile(),
  fallbackPurpose?: CharacterAssetPurpose,
): Promise<CharacterAssetResolution> {
  const cacheKey = `${characterId}:${purpose}:${poseOrState}:${view}:${viewport}:${fallbackPurpose ?? ""}`;
  const cached = resolutionCache.get(cacheKey);
  if (cached) return cached;

  const pendingResolution: CharacterAssetResolution = {
    characterId,
    purpose,
    state: "pending",
    authorized: false,
    permissionStatus: "pending",
    licenseRef: null,
    resolvedSrc: null,
    avifSrc: null,
    webpSrc: null,
    fallbackSrc: null,
    mobileSrc: null,
    isMobileVariant: false,
    modelSrc: null,
    motionSrc: null,
    motionMp4Src: null,
    motionPosterSrc: null,
    errorReason: null,
    note: "Authorized original character plate pending.",
  };

  const task = loadCharacterManifest().then(async (manifest): Promise<CharacterAssetResolution> => {
    if (!manifest.characters.includes(characterId)) {
      return {
        ...pendingResolution,
        state: "error",
        permissionStatus: "restricted",
        errorReason: `Unknown character identifier: ${characterId}`,
        note: `Unknown character identifier: ${characterId}`,
      };
    }

    const permission = resolveCharacterPermission(manifest, characterId, purpose);
    if (!permission.allowed) {
      if (fallbackPurpose && fallbackPurpose !== purpose) {
        return resolveCharacterAsset(characterId, fallbackPurpose, poseOrState, view, viewport);
      }
      return {
        ...pendingResolution,
        permissionStatus: permission.status,
        licenseRef: permission.licenseRef,
        note: permission.reason ?? pendingResolution.note,
      };
    }

    const overrideUrl = manifest.assets?.[characterId]?.[purpose];
    const candidates = buildCharacterAssetPaths(characterId, purpose, poseOrState, view);

    if (candidates.motionWebmSrc || candidates.motionMp4Src) {
      const webmCandidates = [
        viewport === "mobile" ? candidates.mobileMotionWebmSrc : null,
        candidates.motionWebmSrc,
      ].filter((u): u is string => Boolean(u));
      const mp4Candidates = [
        viewport === "mobile" ? candidates.mobileMotionMp4Src : null,
        candidates.motionMp4Src,
        overrideUrl && overrideUrl.endsWith(".mp4") ? overrideUrl : null,
      ].filter((u): u is string => Boolean(u));

      let validWebm: string | null = null;
      let validMp4: string | null = null;
      let usedMobile = false;

      if (overrideUrl && overrideUrl.endsWith(".webm") && (await probeUrl(overrideUrl, "video/"))) {
        validWebm = overrideUrl;
      } else {
        for (const url of webmCandidates) {
          if (await probeUrl(url, "video/")) {
            validWebm = url;
            usedMobile = url.includes("_mobile.");
            break;
          }
        }
      }

      for (const url of mp4Candidates) {
        if (await probeUrl(url, "video/")) {
          validMp4 = url;
          if (!validWebm) usedMobile = url.includes("_mobile.");
          break;
        }
      }

      const primaryMotion = validWebm ?? validMp4;
      if (primaryMotion) {
        const poster = await resolvePosterImage(manifest, characterId, poseOrState, view, viewport);
        return {
          ...pendingResolution,
          state: "ready",
          authorized: true,
          permissionStatus: "approved",
          licenseRef: permission.licenseRef,
          resolvedSrc: primaryMotion,
          mobileSrc: usedMobile ? primaryMotion : null,
          isMobileVariant: usedMobile,
          motionSrc: validWebm ?? validMp4,
          motionMp4Src: validMp4,
          motionPosterSrc: poster,
          note: "Authorized motion plate ready.",
        };
      }

      if (fallbackPurpose && fallbackPurpose !== purpose) {
        return resolveCharacterAsset(characterId, fallbackPurpose, poseOrState, view, viewport);
      }

      return {
        ...pendingResolution,
        permissionStatus: "approved",
        licenseRef: permission.licenseRef,
        errorReason: `Motion asset missing at ${candidates.motionWebmSrc} / ${candidates.motionMp4Src}`,
        note: "Authorized motion file not found in public/assets/characters/.",
      };
    }

    if (candidates.modelSrc) {
      const targetModel = overrideUrl ?? candidates.modelSrc;
      const ok = await probeUrl(targetModel, "model/");
      if (ok) {
        return {
          ...pendingResolution,
          state: "ready",
          authorized: true,
          permissionStatus: "approved",
          licenseRef: permission.licenseRef,
          resolvedSrc: targetModel,
          modelSrc: targetModel,
          note: "Optional rigged GLB model ready.",
        };
      }
      return pendingResolution;
    }

    if (overrideUrl && (await probeUrl(overrideUrl, "image/"))) {
      return {
        ...pendingResolution,
        state: "ready",
        authorized: true,
        permissionStatus: "approved",
        licenseRef: permission.licenseRef,
        resolvedSrc: overrideUrl,
        note: "Authorized character plate loaded.",
      };
    }

    const [hasMobile, hasAvif, hasWebp, hasPng] = await Promise.all([
      viewport === "mobile" && candidates.mobileSrc
        ? probeUrl(candidates.mobileSrc, "image/")
        : Promise.resolve(false),
      candidates.avifSrc ? probeUrl(candidates.avifSrc, "image/") : Promise.resolve(false),
      candidates.webpSrc ? probeUrl(candidates.webpSrc, "image/") : Promise.resolve(false),
      candidates.fallbackSrc ? probeUrl(candidates.fallbackSrc, "image/") : Promise.resolve(false),
    ]);

    const resolvedSrc =
      (hasMobile && candidates.mobileSrc) ||
      (hasAvif && candidates.avifSrc) ||
      (hasWebp && candidates.webpSrc) ||
      (hasPng && candidates.fallbackSrc) ||
      null;

    if (!resolvedSrc) {
      if (fallbackPurpose && fallbackPurpose !== purpose) {
        return resolveCharacterAsset(characterId, fallbackPurpose, poseOrState, view, viewport);
      }
      return {
        ...pendingResolution,
        permissionStatus: "approved",
        licenseRef: permission.licenseRef,
        errorReason: `No image derivative found for ${characterId} (${purpose}).`,
      };
    }

    return {
      ...pendingResolution,
      state: "ready",
      authorized: true,
      permissionStatus: "approved",
      licenseRef: permission.licenseRef,
      resolvedSrc,
      avifSrc: hasAvif ? candidates.avifSrc : null,
      webpSrc: hasWebp ? candidates.webpSrc : null,
      fallbackSrc: hasPng ? candidates.fallbackSrc : null,
      mobileSrc: hasMobile ? candidates.mobileSrc : null,
      isMobileVariant: Boolean(hasMobile),
      note: "Authorized character plate loaded.",
    };
  });

  resolutionCache.set(cacheKey, task);
  return task;
}

export interface PreloadTarget {
  characterId: CharacterId;
  purpose: CharacterAssetPurpose;
  poseOrState?: CharacterPoseState;
  view?: "front" | "3q";
}

/**
 * Preloads approved character assets with abortable progress reporting.
 * Skips pending/unauthorized entries cleanly without failing the batch.
 */
export async function preloadCharacterAssets(
  targets: PreloadTarget[],
  options: {
    viewport?: ViewportProfile;
    signal?: AbortSignal;
    onProgress?: (progress: PreloadProgress) => void;
  } = {},
): Promise<PreloadProgress> {
  const { viewport = detectViewportProfile(), signal, onProgress } = options;
  let loaded = 0;
  let failed = 0;
  const total = targets.length;

  const report = () => {
    const done = loaded + failed;
    onProgress?.({
      total,
      loaded,
      failed,
      ratio: total === 0 ? 1 : done / total,
    });
  };

  if (total === 0) {
    const empty: PreloadProgress = { total: 0, loaded: 0, failed: 0, ratio: 1 };
    onProgress?.(empty);
    return empty;
  }

  await Promise.all(
    targets.map(async (target) => {
      if (signal?.aborted) return;
      const resolution = await resolveCharacterAsset(
        target.characterId,
        target.purpose,
        target.poseOrState ?? "neutral",
        target.view ?? "front",
        viewport,
      );
      if (signal?.aborted) return;

      if (!resolution.authorized || !resolution.resolvedSrc) {
        loaded += 1;
        report();
        return;
      }

      try {
        const res = await fetch(resolution.resolvedSrc, { signal });
        if (res.ok) loaded += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
      report();
    }),
  );

  return {
    total,
    loaded,
    failed,
    ratio: total === 0 ? 1 : (loaded + failed) / total,
  };
}

export function clearCharacterAssetCache(): void {
  manifestPromise = null;
  resolutionCache.clear();
}

export function normalizeCharacterId(nameOrId: string): CharacterId {
  const lower = nameOrId.toLowerCase();
  if (
    lower === "professor" ||
    lower === "tokyo" ||
    lower === "berlin" ||
    lower === "rio" ||
    lower === "nairobi"
  ) {
    return lower;
  }
  return "professor";
}

/**
 * Resolves Phase 4B temporary CC0 MPFB2 performer media for preview staging.
 * Keeps `authorized: false` and `permissionStatus: "pending"` so original character
 * authorization safeguards are never bypassed or misreported.
 */
export function resolveTemporaryPreviewAsset(
  nameOrId: string,
  purpose: CharacterAssetPurpose = "cutouts",
): CharacterAssetResolution {
  const characterId = normalizeCharacterId(nameOrId);
  const preview = TEMPORARY_PERFORMER_PREVIEWS[characterId];

  const isWalk = purpose === "motion/walk";
  const isAcademic = purpose === "motion/academic";
  const isIdle = purpose === "motion/idle" || purpose === "motion/breathing";
  const isMotion = isWalk || isAcademic || isIdle;
  const isPortrait = purpose === "portraits" || purpose === "expressions";

  const motionSrc = isWalk
    ? preview.walkWebm
    : isAcademic
      ? preview.academicWebm
      : isIdle
        ? preview.idleWebm
        : null;
  const motionMp4Src = isWalk
    ? preview.walkMp4
    : isAcademic
      ? preview.academicMp4
      : isIdle
        ? preview.idleMp4
        : null;
  const motionPosterSrc = isWalk
    ? preview.walkPosterWebp
    : isAcademic
      ? preview.academicPosterWebp
      : isIdle
        ? preview.idlePosterWebp
        : null;
  const stillSrc = isPortrait ? preview.portraitWebp : preview.fullBodyTransparentWebp;

  return {
    characterId,
    purpose,
    state: "ready",
    authorized: false,
    permissionStatus: "pending",
    licenseRef: preview.license,
    resolvedSrc: purpose === "models" ? preview.glbModel : motionSrc ?? stillSrc,
    avifSrc: null,
    webpSrc: stillSrc,
    fallbackSrc: stillSrc,
    mobileSrc: null,
    isMobileVariant: false,
    modelSrc: preview.glbModel,
    motionSrc,
    motionMp4Src,
    motionPosterSrc: motionPosterSrc ?? stillSrc,
    errorReason: null,
    note: "Temporary CC0 MPFB2 performer preview (original Money Heist likeness pending).",
  };
}
