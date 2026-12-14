import { useEffect, useState } from "react";
import type { CharacterId } from "../types/heist";
import { loadCharacterManifest } from "./characterAssets";

/**
 * Replaceable asset slot manifest for the HEIST movie-poster homepage hero.
 * Dropping authorized WebP files into these public paths automatically activates them
 * without modifying component code or emitting 404 console noise while pending.
 */
export const HERO_POSTER_SLOTS = {
  desktopPoster: "/assets/hero/pentafest-desktop.webp",
  legacyDesktopPoster: "/assets/hero/heist-desktop.webp",
  mobilePoster: "/assets/hero/pentafest-mobile.webp",
  legacyMobilePoster: "/assets/hero/heist-mobile.webp",
  characters: {
    professor: "/assets/characters/professor.webp",
    tokyo: "/assets/characters/tokyo.webp",
    berlin: "/assets/characters/berlin.webp",
    rio: "/assets/characters/rio.webp",
    nairobi: "/assets/characters/nairobi.webp",
  },
} as const satisfies {
  desktopPoster: string;
  legacyDesktopPoster: string;
  mobilePoster: string;
  legacyMobilePoster: string;
  characters: Record<CharacterId, string>;
};

const PRESENT_PUBLIC_SLOTS = import.meta.glob("/public/assets/{hero,characters}/*.webp", {
  query: "?url",
  import: "default",
});

export interface HeroPosterSlotResolution {
  isChecking: boolean;
  desktopPosterSrc: string | null;
  mobilePosterSrc: string | null;
  characterSlots: Partial<Record<CharacterId, string>>;
  hasAuthorizedPoster: boolean;
  hasAllFiveCharacterSlots: boolean;
  usingTemporaryPrototype: boolean;
}

function hasDroppedFile(publicUrl: string): boolean {
  return `/public${publicUrl}` in PRESENT_PUBLIC_SLOTS;
}

/**
 * Resolves supplied public/assets/hero/* and public/assets/characters/* slots.
 * Enforces asset-manifest permission checks before activating character directories,
 * without imposing artificial masked-only restrictions when authorized assets arrive.
 */
export function useHeroPosterSlots(): HeroPosterSlotResolution {
  const [resolution, setResolution] = useState<HeroPosterSlotResolution>(() => {
    const desktopPosterSrc = hasDroppedFile(HERO_POSTER_SLOTS.desktopPoster)
      ? HERO_POSTER_SLOTS.desktopPoster
      : hasDroppedFile(HERO_POSTER_SLOTS.legacyDesktopPoster)
        ? HERO_POSTER_SLOTS.legacyDesktopPoster
        : null;
    const mobilePosterSrc = hasDroppedFile(HERO_POSTER_SLOTS.mobilePoster)
      ? HERO_POSTER_SLOTS.mobilePoster
      : hasDroppedFile(HERO_POSTER_SLOTS.legacyMobilePoster)
        ? HERO_POSTER_SLOTS.legacyMobilePoster
        : null;
    const charIds: CharacterId[] = ["professor", "tokyo", "berlin", "rio", "nairobi"];
    const characterSlots: Partial<Record<CharacterId, string>> = {};
    for (const id of charIds) {
      if (hasDroppedFile(HERO_POSTER_SLOTS.characters[id])) {
        characterSlots[id] = HERO_POSTER_SLOTS.characters[id];
      }
    }
    const hasAllFiveCharacterSlots = charIds.every((id) => Boolean(characterSlots[id]));
    const hasAuthorizedPoster = Boolean(desktopPosterSrc || mobilePosterSrc);

    return {
      isChecking: true,
      desktopPosterSrc,
      mobilePosterSrc,
      characterSlots,
      hasAuthorizedPoster,
      hasAllFiveCharacterSlots,
      usingTemporaryPrototype: !hasAuthorizedPoster && !hasAllFiveCharacterSlots,
    };
  });

  useEffect(() => {
    let active = true;
    loadCharacterManifest().then((manifest) => {
      if (!active) return;
      if (manifest.status !== "approved") {
        setResolution((prev) => ({ ...prev, isChecking: false }));
        return;
      }

      const charIds: CharacterId[] = ["professor", "tokyo", "berlin", "rio", "nairobi"];
      setResolution((prev) => {
        const nextChars = { ...prev.characterSlots };
        for (const id of charIds) {
          const override = manifest.assets?.[id]?.cutouts ?? manifest.assets?.[id]?.portraits;
          if (override) nextChars[id] = override;
        }
        const hasAllFive = charIds.every((id) => Boolean(nextChars[id]));
        return {
          ...prev,
          isChecking: false,
          characterSlots: nextChars,
          hasAllFiveCharacterSlots: hasAllFive,
          usingTemporaryPrototype: !prev.hasAuthorizedPoster && !hasAllFive,
        };
      });
    });

    return () => {
      active = false;
    };
  }, []);

  return resolution;
}
