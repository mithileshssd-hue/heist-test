import type { CharacterId } from "../types/heist";

/**
 * Separate temporary CC0 preview asset registry for Phase 4C visual integration.
 *
 * IMPORTANT:
 * - Does NOT alter `public/assets/characters/asset-manifest.json` (`authorized-source-assets-pending`)
 *   or `public/assets/environments/environment-manifest.json` (`approved-kpriet-photography-pending`).
 * - All performers here are clearly labeled temporary CC0 MPFB2 adult models for preview/staging only,
 *   never represented as authorized original Money Heist actors.
 */
export interface TemporaryPerformerPreviewAssets {
  characterId: CharacterId;
  eventTitle: string;
  license: "CC0-1.0 (MPFB2 / MakeHuman Temporary Performer)";
  isTemporaryPreview: true;
  portraitWebp: string;
  fullBodyTransparentWebp: string;
  walkWebm: string;
  walkMp4: string;
  walkPosterWebp: string;
  idleWebm: string;
  idleMp4: string;
  idlePosterWebp: string;
  academicWebm: string;
  academicMp4: string;
  academicPosterWebp: string;
  glbModel: string;
}

const makePerformerPreview = (
  id: CharacterId,
  eventTitle: string,
): TemporaryPerformerPreviewAssets => {
  const base = `/assets/preview-performers/${id}`;
  return {
    characterId: id,
    eventTitle,
    license: "CC0-1.0 (MPFB2 / MakeHuman Temporary Performer)",
    isTemporaryPreview: true,
    portraitWebp: `${base}/${id}_portrait.webp`,
    fullBodyTransparentWebp: `${base}/${id}_fullbody_transparent.webp`,
    walkWebm: `${base}/${id}_walk.webm`,
    walkMp4: `${base}/${id}_walk.mp4`,
    walkPosterWebp: `${base}/${id}_walk_poster.webp`,
    idleWebm: `${base}/${id}_idle.webm`,
    idleMp4: `${base}/${id}_idle.mp4`,
    idlePosterWebp: `${base}/${id}_idle_poster.webp`,
    academicWebm: `${base}/${id}_academic.webm`,
    academicMp4: `${base}/${id}_academic.mp4`,
    academicPosterWebp: `${base}/${id}_academic_poster.webp`,
    glbModel: `${base}/${id}.glb`,
  };
};

export const TEMPORARY_PERFORMER_PREVIEWS: Record<CharacterId, TemporaryPerformerPreviewAssets> = {
  professor: makePerformerPreview("professor", "PapersPark"),
  tokyo: makePerformerPreview("tokyo", "Pixel Perfect"),
  berlin: makePerformerPreview("berlin", "Tech Titans"),
  rio: makePerformerPreview("rio", "InnovateX"),
  nairobi: makePerformerPreview("nairobi", "TreasureByte"),
};

export const TEMPORARY_INTRO_MEDIA = {
  isTemporaryPreview: true,
  desktop: {
    webm: "/videos/preview/HEIST_campus_intro_desktop.webm",
    mp4: "/videos/preview/HEIST_campus_intro_desktop.mp4",
    poster: "/videos/preview/HEIST_campus_intro_desktop_poster.webp",
  },
  mobile: {
    webm: "/videos/preview/HEIST_campus_intro_mobile.webm",
    mp4: "/videos/preview/HEIST_campus_intro_mobile.mp4",
    poster: "/videos/preview/HEIST_campus_intro_mobile_poster.webp",
  },
  campusEstablishingPreviewWebp: "/assets/preview-performers/campus_establishing_preview.webp",
} as const;
