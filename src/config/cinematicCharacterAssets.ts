import type { CharacterId } from "../types/heist";

export interface CinematicCharacterAssetSlots {
  portrait: string;
  fullBody: string;
  walkWebm: string;
  walkMp4: string;
  idleWebm: string;
  idleMp4: string;
  academicWebm: string;
  academicMp4: string;
  poster: string;
}

const makeCharacterSlots = (id: CharacterId): CinematicCharacterAssetSlots => {
  const base = `/assets/cinematic/characters/${id}`;
  return {
    portrait: `${base}/portrait.webp`,
    fullBody: `${base}/full-body.webp`,
    walkWebm: `${base}/walk.webm`,
    walkMp4: `${base}/walk.mp4`,
    idleWebm: `${base}/idle.webm`,
    idleMp4: `${base}/idle.mp4`,
    academicWebm: `${base}/academic.webm`,
    academicMp4: `${base}/academic.mp4`,
    poster: `${base}/poster.webp`,
  };
};

export const CINEMATIC_CHARACTER_ASSET_SLOTS: Record<CharacterId, CinematicCharacterAssetSlots> = {
  professor: makeCharacterSlots("professor"),
  tokyo: makeCharacterSlots("tokyo"),
  berlin: makeCharacterSlots("berlin"),
  rio: makeCharacterSlots("rio"),
  nairobi: makeCharacterSlots("nairobi"),
};
