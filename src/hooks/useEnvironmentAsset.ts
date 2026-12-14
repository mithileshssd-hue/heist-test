import { useEffect, useState } from "react";
import fallbackCampusImage from "../assets/cinematic-campus.webp";
import { detectViewportProfile } from "../services/characterAssets";
import { resolveEnvironmentAsset } from "../services/environmentAssets";
import type { EnvironmentAssetResolution, EnvironmentId, ViewportProfile } from "../types/heist";

export function useEnvironmentAsset(environmentId: EnvironmentId): EnvironmentAssetResolution {
  const [viewport, setViewport] = useState<ViewportProfile>(() => detectViewportProfile());
  const [resolution, setResolution] = useState<EnvironmentAssetResolution>({
    environmentId,
    state: "placeholder",
    authorized: false,
    isActualKprietPhoto: false,
    backgroundSrc: fallbackCampusImage,
    midgroundSrc: null,
    foregroundSrc: null,
    contactShadowSrc: null,
    mobileSrc: null,
    note: "Atmospheric previs placeholder; approved KPRIET photography is pending.",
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
    resolveEnvironmentAsset(environmentId, viewport).then((result) => {
      if (active) setResolution(result);
    });
    return () => {
      active = false;
    };
  }, [environmentId, viewport]);

  return resolution;
}
