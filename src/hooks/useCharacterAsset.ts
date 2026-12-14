import { useEffect, useState } from "react";
import {
  detectViewportProfile,
  normalizeCharacterId,
  resolveCharacterAsset,
} from "../services/characterAssets";
import type {
  CharacterAssetPurpose,
  CharacterAssetResolution,
  CharacterPoseState,
  ViewportProfile,
} from "../types/heist";

export function useCharacterAsset(
  nameOrId: string,
  purpose: CharacterAssetPurpose = "cutouts",
  poseOrState: CharacterPoseState = "neutral",
  view: "front" | "3q" = "front",
  fallbackPurpose?: CharacterAssetPurpose,
): CharacterAssetResolution {
  const characterId = normalizeCharacterId(nameOrId);
  const [viewport, setViewport] = useState<ViewportProfile>(() => detectViewportProfile());
  const [resolution, setResolution] = useState<CharacterAssetResolution>({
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
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 600px)");
    const onChange = () => setViewport(media.matches ? "mobile" : "desktop");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    let active = true;
    resolveCharacterAsset(characterId, purpose, poseOrState, view, viewport, fallbackPurpose).then(
      (result) => {
        if (active) setResolution(result);
      },
    );
    return () => {
      active = false;
    };
  }, [characterId, purpose, poseOrState, view, viewport, fallbackPurpose]);

  return resolution;
}
