import fallbackCampusImage from "../assets/cinematic-campus.webp";
import { TEMPORARY_INTRO_MEDIA } from "../config/temporaryPreviewAssets";
import type {
  EnvironmentAssetResolution,
  EnvironmentId,
  EnvironmentManifest,
  ViewportProfile,
} from "../types/heist";
import { detectViewportProfile } from "./characterAssets";

const ENV_MANIFEST_URL = "/assets/environments/environment-manifest.json";

const DEFAULT_ENV_MANIFEST: EnvironmentManifest = {
  version: 4,
  status: "approved-kpriet-photography-pending",
  environments: {
    campus: {
      wide: "/assets/environments/kpriet-campus-wide-4k.avif",
      midground: "/assets/environments/kpriet-campus-mid-4k.webp",
      foreground: "/assets/environments/kpriet-campus-foreground-4k.webp",
      contactShadow: "/assets/environments/kpriet-campus-contact-shadow.png",
      mobile: "/assets/environments/kpriet-campus-mobile-2k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
    "paper-presentation": {
      wide: "/assets/environments/paper-presentation-room-4k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
    "coding-lab": {
      wide: "/assets/environments/coding-lab-4k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
    "technical-quiz": {
      wide: "/assets/environments/technical-quiz-hall-4k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
    hackathon: {
      wide: "/assets/environments/hackathon-lab-4k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
    "project-expo": {
      wide: "/assets/environments/project-expo-floor-4k.avif",
      permissionStatus: "pending",
      isActualKprietPhoto: false,
    },
  },
  note: "Atmospheric previs placeholder; approved KPRIET photography is pending.",
};

let envManifestPromise: Promise<EnvironmentManifest> | null = null;
const envCache = new Map<string, Promise<EnvironmentAssetResolution>>();

export function validateEnvironmentManifest(raw: unknown): EnvironmentManifest {
  if (!raw || typeof raw !== "object") return DEFAULT_ENV_MANIFEST;
  const candidate = raw as Partial<EnvironmentManifest>;
  if (
    typeof candidate.version !== "number" ||
    typeof candidate.status !== "string" ||
    !candidate.environments
  ) {
    return DEFAULT_ENV_MANIFEST;
  }
  return {
    ...DEFAULT_ENV_MANIFEST,
    ...candidate,
    environments: {
      ...DEFAULT_ENV_MANIFEST.environments,
      ...candidate.environments,
    },
  };
}

export async function loadEnvironmentManifest(): Promise<EnvironmentManifest> {
  if (envManifestPromise) return envManifestPromise;

  envManifestPromise = fetch(ENV_MANIFEST_URL, { cache: "no-cache" })
    .then(async (response) => {
      if (!response.ok) return DEFAULT_ENV_MANIFEST;
      const parsed: unknown = await response.json();
      return validateEnvironmentManifest(parsed);
    })
    .catch(() => DEFAULT_ENV_MANIFEST);

  return envManifestPromise;
}

async function probeImage(url?: string): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { method: "HEAD" });
    const contentType = response.headers.get("content-type") ?? "";
    return response.ok && contentType.startsWith("image/") ? url : null;
  } catch {
    return null;
  }
}

/**
 * Resolves layered environment plates for KPRIET campus and the five academic venues.
 * Never represents the atmospheric previs image as an actual KPRIET photograph.
 */
export function resolveEnvironmentAsset(
  environmentId: EnvironmentId,
  viewport: ViewportProfile = detectViewportProfile(),
): Promise<EnvironmentAssetResolution> {
  const key = `${environmentId}:${viewport}`;
  const existing = envCache.get(key);
  if (existing) return existing;

  const placeholderBg =
    environmentId === "campus"
      ? TEMPORARY_INTRO_MEDIA.campusEstablishingPreviewWebp
      : fallbackCampusImage;

  const placeholderResult: EnvironmentAssetResolution = {
    environmentId,
    state: "placeholder",
    authorized: false,
    isActualKprietPhoto: false,
    backgroundSrc: placeholderBg,
    midgroundSrc: null,
    foregroundSrc: null,
    contactShadowSrc: null,
    mobileSrc: null,
    note:
      environmentId === "campus"
        ? "Temporary architectural campus preview; approved KPRIET photography is pending."
        : "Atmospheric previs placeholder; approved KPRIET photography is pending.",
  };

  const task = loadEnvironmentManifest().then(
    async (manifest): Promise<EnvironmentAssetResolution> => {
      const spec = manifest.environments[environmentId];
      if (!spec || manifest.status !== "approved" || spec.permissionStatus !== "approved") {
        return placeholderResult;
      }

      const [wide, midground, foreground, contactShadow, mobile] = await Promise.all([
        probeImage(spec.wide),
        probeImage(spec.midground),
        probeImage(spec.foreground),
        probeImage(spec.contactShadow),
        viewport === "mobile" ? probeImage(spec.mobile) : Promise.resolve(null),
      ]);

      const selectedBg = (viewport === "mobile" && mobile) || wide;
      if (!selectedBg) {
        return placeholderResult;
      }

      return {
        environmentId,
        state: "ready",
        authorized: true,
        isActualKprietPhoto: Boolean(spec.isActualKprietPhoto),
        backgroundSrc: selectedBg,
        midgroundSrc: midground,
        foregroundSrc: foreground,
        contactShadowSrc: contactShadow,
        mobileSrc: mobile,
        note: spec.isActualKprietPhoto
          ? "Approved KPRIET environment plate loaded."
          : "Approved stylized environment plate loaded.",
      };
    },
  );

  envCache.set(key, task);
  return task;
}

export function clearEnvironmentAssetCache(): void {
  envManifestPromise = null;
  envCache.clear();
}
