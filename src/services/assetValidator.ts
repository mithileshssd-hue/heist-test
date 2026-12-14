import type {
  CharacterAssetManifest,
  CharacterAssetPurpose,
  CharacterId,
  EnvironmentId,
  EnvironmentManifest,
  PermissionStatus,
} from "../types/heist";
import { loadCharacterManifest, resolveCharacterAsset } from "./characterAssets";
import { loadEnvironmentManifest, resolveEnvironmentAsset } from "./environmentAssets";

export interface CharacterAssetValidationEntry {
  characterId: CharacterId;
  permissionStatus: PermissionStatus;
  licenseRef: string | null;
  approvedPurposes: CharacterAssetPurpose[];
  availablePurposes: CharacterAssetPurpose[];
  missingPurposes: CharacterAssetPurpose[];
  hasGlbModel: boolean;
  hasWalkMotion: boolean;
  hasIdleMotion: boolean;
  hasBreathingMotion: boolean;
  hasAcademicMotion: boolean;
  fallbackMode: "authorized" | "promotional-fallback" | "placeholder";
  notes: string;
}

export interface EnvironmentAssetValidationEntry {
  environmentId: EnvironmentId;
  permissionStatus: PermissionStatus;
  isActualKprietPhoto: boolean;
  availableOnDisk: boolean;
  fallbackActive: boolean;
  notes: string;
}

export interface AssetValidationReport {
  checkedAt: string;
  characterManifestStatus: string;
  environmentManifestStatus: string;
  supportedFormats: {
    images: readonly string[];
    video: readonly string[];
    models: readonly string[];
  };
  characters: CharacterAssetValidationEntry[];
  environments: EnvironmentAssetValidationEntry[];
  introVideos: {
    landscapeAvailable: boolean;
    mobileAvailable: boolean;
    webmUpgradePending: boolean;
  };
  readyForRealisticProduction: boolean;
  blockers: string[];
}

const VALIDATED_PURPOSES: CharacterAssetPurpose[] = [
  "portraits",
  "full-body",
  "cutouts",
  "motion/walk",
  "motion/idle",
  "motion/breathing",
  "motion/academic",
  "models",
];

const ENVIRONMENT_IDS: EnvironmentId[] = [
  "campus",
  "paper-presentation",
  "coding-lab",
  "technical-quiz",
  "hackathon",
  "project-expo",
];

async function probeMediaHead(url: string, prefix: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    return type.startsWith(prefix);
  } catch {
    return false;
  }
}

/**
 * Runtime asset validation system.
 * Checks manifest permission status, file availability, supported formats, and active fallbacks.
 * Never marks missing or unapproved assets as ready.
 */
export async function runRuntimeAssetValidation(): Promise<AssetValidationReport> {
  const [charManifest, envManifest]: [CharacterAssetManifest, EnvironmentManifest] =
    await Promise.all([loadCharacterManifest(), loadEnvironmentManifest()]);

  const characters: CharacterAssetValidationEntry[] = await Promise.all(
    (["professor", "tokyo", "berlin", "rio", "nairobi"] as CharacterId[]).map(async (id) => {
      const record = charManifest.permissions?.[id];
      const permissionStatus: PermissionStatus =
        charManifest.status === "approved" ? (record?.permissionStatus ?? "pending") : "pending";

      const resolutions = await Promise.all(
        VALIDATED_PURPOSES.map(async (purpose) => ({
          purpose,
          res: await resolveCharacterAsset(id, purpose),
        })),
      );

      const availablePurposes = resolutions
        .filter((entry) => entry.res.authorized && entry.res.state === "ready")
        .map((entry) => entry.purpose);

      const missingPurposes = VALIDATED_PURPOSES.filter(
        (purpose) => !availablePurposes.includes(purpose),
      );

      return {
        characterId: id,
        permissionStatus,
        licenseRef: record?.licenseRef ?? null,
        approvedPurposes: record?.approvedPurposes ?? [],
        availablePurposes,
        missingPurposes,
        hasGlbModel: availablePurposes.includes("models"),
        hasWalkMotion: availablePurposes.includes("motion/walk"),
        hasIdleMotion: availablePurposes.includes("motion/idle"),
        hasBreathingMotion: availablePurposes.includes("motion/breathing"),
        hasAcademicMotion: availablePurposes.includes("motion/academic"),
        fallbackMode: availablePurposes.length > 0 ? "authorized" : "promotional-fallback",
        notes:
          record?.notes ??
          "Authorized original character assets pending; fallback placeholders active.",
      };
    }),
  );

  const environments: EnvironmentAssetValidationEntry[] = await Promise.all(
    ENVIRONMENT_IDS.map(async (environmentId) => {
      const spec = envManifest.environments[environmentId];
      const res = await resolveEnvironmentAsset(environmentId);
      const permissionStatus: PermissionStatus =
        envManifest.status === "approved" ? (spec?.permissionStatus ?? "pending") : "pending";

      return {
        environmentId,
        permissionStatus,
        isActualKprietPhoto: Boolean(res.isActualKprietPhoto && res.authorized),
        availableOnDisk: res.state === "ready" && res.authorized,
        fallbackActive: res.state !== "ready" || !res.authorized,
        notes: res.note,
      };
    }),
  );

  const [landscapeAvailable, mobileAvailable, webmLandscape] = await Promise.all([
    probeMediaHead("/videos/HEIST_cinematic_intro_landscape.mp4", "video/"),
    probeMediaHead("/videos/HEIST_cinematic_intro_mobile.mp4", "video/"),
    probeMediaHead("/videos/PENTAFEST26_cinematic_intro_landscape.webm", "video/"),
  ]);

  const blockers: string[] = [];
  if (charManifest.status !== "approved") {
    blockers.push("Character asset manifest remains authorized-source-assets-pending.");
  }
  if (characters.some((c) => c.availablePurposes.length === 0)) {
    blockers.push("All 5 characters lack approved portraits, cutouts, GLB rigs, and motion clips.");
  }
  if (envManifest.status !== "approved") {
    blockers.push("KPRIET campus and event venue photography remains pending approval.");
  }
  if (!webmLandscape) {
    blockers.push("PENTAFEST'26 WebM/MP4 intro replacement videos are not yet supplied.");
  }

  return {
    checkedAt: new Date().toISOString(),
    characterManifestStatus: charManifest.status,
    environmentManifestStatus: envManifest.status,
    supportedFormats: {
      images: [".webp", ".avif", ".png"],
      video: [".webm", ".mp4"],
      models: [".glb"],
    },
    characters,
    environments,
    introVideos: {
      landscapeAvailable,
      mobileAvailable,
      webmUpgradePending: !webmLandscape,
    },
    readyForRealisticProduction:
      blockers.length === 0 &&
      characters.every((c) => c.permissionStatus === "approved" && c.hasWalkMotion),
    blockers,
  };
}
