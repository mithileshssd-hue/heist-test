import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useCharacterAsset } from "../../hooks/useCharacterAsset";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { resolveTemporaryPreviewAsset } from "../../services/characterAssets";
import type {
  CharacterAnimationClip,
  CharacterAssetPurpose,
  CharacterPoseState,
} from "../../types/heist";

const LazyCharacterGlbViewer = lazy(() => import("./CharacterGlbViewer"));

interface CharacterSlotProps {
  name: string;
  featured?: boolean;
  purpose?: CharacterAssetPurpose;
  fallbackPurpose?: CharacterAssetPurpose;
  poseOrState?: CharacterPoseState;
  clipName?: CharacterAnimationClip;
  view?: "front" | "3q";
  roleLabel?: string;
  lazy?: boolean;
  paused?: boolean;
  /** Enables lazy-loaded 3D GLB playback ONLY when this slot is the active focal character. */
  enable3D?: boolean;
  /** Allows verified Phase 4B temporary CC0 performer previews while official likenesses are pending. */
  allowTemporaryPreview?: boolean;
  /** Optional promotional still fallback when approved assets remain pending. */
  promotionalFallbackSrc?: string;
}

class GlbErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function detectWebglSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

function resolveDefaultClip(
  purpose: CharacterAssetPurpose,
  poseOrState: CharacterPoseState,
): CharacterAnimationClip {
  if (purpose === "motion/walk") return "walk";
  if (purpose === "motion/breathing") return "breathing";
  if (purpose === "motion/academic") {
    if (poseOrState === "start") return "academic_start";
    if (poseOrState === "action") return "academic_action";
    return "academic_resolve";
  }
  return "idle";
}

export function CharacterPlaceholder({
  name,
  featured = false,
  roleLabel,
  poseOrState,
}: {
  name: string;
  featured?: boolean;
  roleLabel?: string;
  poseOrState?: CharacterPoseState;
}) {
  const showStateTag =
    poseOrState && poseOrState !== "neutral" ? ` · ${poseOrState.toUpperCase()}` : "";

  return (
    <div
      className={`character-placeholder asset-${name.toLowerCase()} ${featured ? "featured" : ""}`}
      role="img"
      aria-label={`${name} approved cinematic character reference pending`}
      data-character={name.toLowerCase()}
      data-asset-state="pending"
      data-pose-state={poseOrState ?? "neutral"}
    >
      <div className="asset-crosshair">
        <span />
        <span />
      </div>
      <div className="asset-label">
        <b>{name.toUpperCase()}</b>
        {roleLabel ? (
          <>
            <br />
            {roleLabel.toUpperCase()} // AI REFERENCE PENDING{showStateTag}
          </>
        ) : (
          <>
            <br />
            APPROVED CINEMATIC CHARACTER REFERENCE REQUIRED{showStateTag}
          </>
        )}
      </div>
      <div className="asset-spec">
        PORTRAIT / FULL-BODY / WEBM / MP4
        <br />
        FICTIONAL ADULT PERFORMER SLOT
      </div>
    </div>
  );
}

/**
 * Progressive, permission-gated character media slot.
 * Supports:
 * - Lazy-loaded Three.js/R3F rigged GLB models with clip selection (active slot only)
 * - Dual-format WebM alpha + MP4 video motion loops with poster fallback
 * - AVIF/WebP/PNG high-res static portrait/cutout fallback
 * - Offscreen animation suspension via IntersectionObserver
 * - Reduced-motion & mobile low-power fallbacks
 * - WebGL capability/context-loss fallback to video/still/placeholder
 */
export default function CharacterSlot({
  name,
  featured = false,
  purpose = "cutouts",
  fallbackPurpose,
  poseOrState = "neutral",
  clipName,
  view = "front",
  roleLabel,
  lazy = false,
  paused = false,
  enable3D = false,
  allowTemporaryPreview = false,
  promotionalFallbackSrc,
}: CharacterSlotProps) {
  const asset = useCharacterAsset(name, purpose, poseOrState, view, fallbackPurpose);
  const modelAsset = useCharacterAsset(name, enable3D ? "models" : purpose, poseOrState, view);
  const reducedMotion = useReducedMotion();

  const tempAsset = useMemo(
    () => (allowTemporaryPreview ? resolveTemporaryPreviewAsset(name, purpose) : null),
    [allowTemporaryPreview, name, purpose],
  );
  const activeAsset =
    asset.authorized && asset.permissionStatus === "approved" ? asset : (tempAsset ?? asset);
  const activeModelSrc =
    modelAsset.authorized && modelAsset.permissionStatus === "approved"
      ? modelAsset.modelSrc
      : (tempAsset?.modelSrc ?? null);
  const isTemporaryPreview = !asset.authorized && Boolean(tempAsset);
  const sourceAttr = isTemporaryPreview ? "temporary-cc0-preview" : "authorized";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inViewport, setInViewport] = useState<boolean>(!lazy);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [glbReady, setGlbReady] = useState(false);
  const [videoMetrics, setVideoMetrics] = useState({ ready: false, width: 0, height: 0, time: 0 });
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth <= 600 : false,
  );

  const activeClip = clipName ?? resolveDefaultClip(purpose, poseOrState);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth <= 600);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    setMediaFailed(false);
    setVideoMetrics({ ready: false, width: 0, height: 0, time: 0 });
  }, [activeAsset.motionSrc, activeAsset.motionMp4Src, activeAsset.resolvedSrc]);

  // Track slot visibility for lazy loading and offscreen animation suspension
  useEffect(() => {
    const el = containerRef.current ?? videoRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeAsset.motionSrc, activeAsset.motionMp4Src, activeModelSrc]);

  // Synchronize HTML5 video playback with viewport + pause + reduced-motion state
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (paused || reducedMotion || !inViewport) {
      videoEl.pause();
    } else {
      void videoEl.play().catch(() => {});
    }
  }, [activeAsset.motionSrc, activeAsset.motionMp4Src, paused, reducedMotion, inViewport]);

  // Release video buffers cleanly on unmount
  useEffect(() => {
    const videoEl = videoRef.current;
    return () => {
      if (videoEl) {
        videoEl.pause();
        videoEl.querySelectorAll("source").forEach((s) => s.removeAttribute("src"));
        videoEl.removeAttribute("src");
        videoEl.load();
      }
    };
  }, []);

  const canRenderGlb =
    enable3D &&
    !isMobileViewport &&
    !reducedMotion &&
    !webglFailed &&
    inViewport &&
    (isTemporaryPreview || (modelAsset.authorized && modelAsset.permissionStatus === "approved")) &&
    Boolean(activeModelSrc) &&
    detectWebglSupport();

  if (canRenderGlb && activeModelSrc) {
    return (
      <div
        ref={containerRef}
        className={`character-media character-media-3d asset-${activeAsset.characterId} ${featured ? "featured" : ""}`}
        data-character={activeAsset.characterId}
        data-asset-state={glbReady ? "ready" : "loading"}
        data-asset-source={sourceAttr}
        data-render-mode="glb-3d"
        data-clip={activeClip}
        data-permission={activeAsset.permissionStatus}
        data-suspended={paused || !inViewport ? "true" : "false"}
      >
        <GlbErrorBoundary onError={() => setWebglFailed(true)}>
          <Suspense
            fallback={
              <CharacterPlaceholder
                name={name}
                featured={featured}
                roleLabel={roleLabel}
                poseOrState={poseOrState}
              />
            }
          >
            <LazyCharacterGlbViewer
              modelSrc={activeModelSrc}
              clipName={activeClip}
              paused={paused || !inViewport}
              label={`${name} ${isTemporaryPreview ? "temporary CC0 3D preview" : "3D character"} (${activeClip})`}
              onReady={() => setGlbReady(true)}
              onError={() => setWebglFailed(true)}
            />
          </Suspense>
        </GlbErrorBoundary>
      </div>
    );
  }

  const hasVideo = Boolean(activeAsset.motionSrc || activeAsset.motionMp4Src);

  if (
    !mediaFailed &&
    (isTemporaryPreview || (asset.authorized && asset.permissionStatus === "approved")) &&
    hasVideo &&
    !reducedMotion
  ) {
    return (
      <div
        ref={containerRef}
        className={`character-media asset-${activeAsset.characterId} ${featured ? "featured" : ""}`}
        data-character={activeAsset.characterId}
        data-asset-state={videoMetrics.ready ? "ready" : "loading"}
        data-asset-source={sourceAttr}
        data-render-mode="motion-video"
        data-clip={activeClip}
        data-permission={activeAsset.permissionStatus}
        data-pose-state={poseOrState}
        data-suspended={paused || !inViewport ? "true" : "false"}
        data-video-ready={videoMetrics.ready ? "true" : "false"}
        data-video-width={videoMetrics.width}
        data-video-height={videoMetrics.height}
        data-video-time={videoMetrics.time.toFixed(2)}
      >
        <video
          ref={videoRef}
          autoPlay={!paused && inViewport}
          loop
          muted
          playsInline
          preload={lazy ? "metadata" : "auto"}
          poster={activeAsset.motionPosterSrc ?? undefined}
          aria-label={`${name} ${isTemporaryPreview ? "temporary CC0 motion preview" : "authorized motion sequence"}`}
          onLoadedData={(e) => {
            const v = e.currentTarget;
            if (v.readyState >= 2 && v.videoWidth > 0) {
              setVideoMetrics({
                ready: true,
                width: v.videoWidth,
                height: v.videoHeight,
                time: v.currentTime,
              });
            }
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setVideoMetrics((prev) => ({
              ready: prev.ready || (v.readyState >= 2 && v.videoWidth > 0),
              width: v.videoWidth || prev.width,
              height: v.videoHeight || prev.height,
              time: v.currentTime,
            }));
          }}
          onError={() => setMediaFailed(true)}
        >
          {activeAsset.motionSrc && activeAsset.motionSrc.endsWith(".webm") && (
            <source
              src={activeAsset.motionSrc}
              type="video/webm"
              onError={() => !activeAsset.motionMp4Src && setMediaFailed(true)}
            />
          )}
          {activeAsset.motionMp4Src && (
            <source
              src={activeAsset.motionMp4Src}
              type="video/mp4"
              onError={() => setMediaFailed(true)}
            />
          )}
          {activeAsset.motionSrc &&
            !activeAsset.motionSrc.endsWith(".webm") &&
            !activeAsset.motionMp4Src && (
              <source src={activeAsset.motionSrc} onError={() => setMediaFailed(true)} />
            )}
        </video>
      </div>
    );
  }

  if (
    !mediaFailed &&
    (isTemporaryPreview || (asset.authorized && asset.permissionStatus === "approved")) &&
    activeAsset.resolvedSrc
  ) {
    return (
      <div
        ref={containerRef}
        className={`character-media asset-${activeAsset.characterId} ${featured ? "featured" : ""}`}
        data-character={activeAsset.characterId}
        data-asset-state="ready"
        data-asset-source={sourceAttr}
        data-render-mode={isTemporaryPreview ? "temporary-still" : "authorized-still"}
        data-permission={activeAsset.permissionStatus}
        data-pose-state={poseOrState}
      >
        <picture>
          {!activeAsset.isMobileVariant && activeAsset.avifSrc && (
            <source srcSet={activeAsset.avifSrc} type="image/avif" />
          )}
          {!activeAsset.isMobileVariant && activeAsset.webpSrc && (
            <source srcSet={activeAsset.webpSrc} type="image/webp" />
          )}
          <img
            src={activeAsset.resolvedSrc}
            alt={`${name} — ${isTemporaryPreview ? "temporary CC0 preview" : "PENTAFEST'26 THE HEIST"}`}
            loading={lazy ? "lazy" : "eager"}
            decoding="async"
            onError={() => setMediaFailed(true)}
          />
        </picture>
      </div>
    );
  }

  if (!mediaFailed && promotionalFallbackSrc) {
    return (
      <div
        ref={containerRef}
        className={`character-media asset-${asset.characterId} ${featured ? "featured" : ""}`}
        data-character={asset.characterId}
        data-asset-state="promotional-fallback"
        data-render-mode="promotional-fallback"
        data-permission={asset.permissionStatus}
      >
        <img
          src={promotionalFallbackSrc}
          alt={`${name} temporary promotional preview`}
          loading={lazy ? "lazy" : "eager"}
          decoding="async"
          onError={() => setMediaFailed(true)}
        />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="character-slot-wrap">
      <CharacterPlaceholder
        name={name}
        featured={featured}
        roleLabel={roleLabel}
        poseOrState={poseOrState}
      />
    </div>
  );
}
