import { useCallback, useEffect, useRef, useState } from "react";
import { ensureGsapRegistered } from "../animations/gsapConfig";
import Icon from "../components/ui/Icon";
import { BRAND_CONFIG } from "../config/brand";
import { crew, introTitleConfig, type IntroTitleConfig } from "../data/heist";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { soundEngine } from "../services/soundEngine";
import PlanningRoomScene from "./PlanningRoomScene";

interface IntroEntranceSceneProps {
  onComplete: (reason?: "ended" | "skipped") => void;
  initialMode?: "intro" | "planning" | "replay";
  titleConfig?: IntroTitleConfig;
}

const TOTAL_DURATION_S = 18.0;

function resolveSceneInfo(sec: number): { num: number; code: string; label: string } {
  if (sec < 3.0) {
    return { num: 1, code: "SCENE 01", label: "KPRIET CAMPUS // TEMPORARY ARCHITECTURAL PREVIEW" };
  }
  if (sec < 8.0) {
    return { num: 2, code: "SCENE 02", label: "FIVE-PERFORMER PHOTOGRAPHIC COMPOSITION" };
  }
  if (sec < 12.0) {
    return { num: 3, code: "SCENE 03", label: "PROFESSOR · TOKYO · BERLIN · RIO · NAIROBI" };
  }
  if (sec < 15.0) {
    return { num: 4, code: "SCENE 04", label: `${BRAND_CONFIG.fullTitle} · ${BRAND_CONFIG.institutionShort}` };
  }
  return { num: 5, code: "SCENE 05", label: "HEIST PLAN LOADING" };
}

export default function IntroEntranceScene({
  onComplete,
  initialMode = "intro",
  titleConfig = introTitleConfig,
}: IntroEntranceSceneProps) {
  const reducedMotion = useReducedMotion();
  const [planning] = useState(initialMode === "planning");
  const [muted, setMuted] = useState(() => !soundEngine.isEnabled());
  const [elapsed, setElapsed] = useState(0);
  const [activeSpotlight, setActiveSpotlight] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  const finishIntro = useCallback(
    (reason: "ended" | "skipped") => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete(reason);
    },
    [onComplete],
  );

  const toggleSound = () => {
    const enabled = soundEngine.toggle();
    setMuted(!enabled);
  };

  useEffect(() => {
    if (planning) return;
    if (reducedMotion) {
      setElapsed(12.5);
      return;
    }

    const { gsap } = ensureGsapRegistered();
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onUpdate: () => {
          const t = tl.time();
          setElapsed(t);
          if (t >= 8.0 && t < 12.0) {
            const idx = Math.min(4, Math.floor((t - 8.0) / 0.8));
            setActiveSpotlight(idx);
          }
        },
        onComplete: () => {
          finishIntro("ended");
        },
      });

      // Scene 01 (0-3s): Campus establishing shot
      tl.set(".cine-scene-1", { autoAlpha: 1 })
        .fromTo(
          ".cine-campus-img",
          { scale: 1.08, yPercent: 2 },
          { scale: 1.0, yPercent: -1.5, duration: 3.0, ease: "power1.inOut" },
          0,
        )
        .fromTo(".cine-s1-copy", { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: "power3.out" }, 0.25)
        .to(".cine-scene-1", { autoAlpha: 0, duration: 0.55, ease: "power2.inOut" }, 2.6)

        // Scene 02 (3-8s): Five-performer layered photographic composition
        .fromTo(".cine-scene-2", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: "power2.out" }, 2.8)
        .fromTo(".cine-layer-bg", { y: 24, scale: 0.96, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 0.86, duration: 1.1, ease: "power3.out" }, 3.0)
        .fromTo(".cine-layer-mid", { y: 28, scale: 0.96, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 0.95, duration: 1.0, stagger: 0.12, ease: "power3.out" }, 3.2)
        .fromTo(".cine-layer-fg", { y: 32, scale: 0.97, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 1.0, ease: "power3.out" }, 3.45)
        .fromTo(".cine-s2-copy", { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.65, ease: "power3.out" }, 3.6)
        .to(".cine-scene-2", { autoAlpha: 0, duration: 0.55, ease: "power2.inOut" }, 7.55)

        // Scene 03 (8-12s): Individual character portrait introductions
        .fromTo(".cine-scene-3", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: "power2.out" }, 7.85)
        .to(".cine-scene-3", { autoAlpha: 0, duration: 0.45, ease: "power2.inOut" }, 11.65)

        // Scene 04 (12-15s): PENTAFEST'26 / THE HEIST title reveal
        .fromTo(".cine-scene-4", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: "power2.out" }, 11.85)
        .fromTo(".cine-s4-kicker", { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: "power3.out" }, 12.1)
        .fromTo(".cine-s4-title", { y: 28, autoAlpha: 0, letterSpacing: "0.08em" }, { y: 0, autoAlpha: 1, letterSpacing: "0.03em", duration: 0.75, ease: "power3.out" }, 12.2)
        .fromTo(".cine-s4-sub", { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: "power3.out" }, 12.55)
        .to(".cine-scene-4", { autoAlpha: 0, duration: 0.45, ease: "power2.inOut" }, 14.65)

        // Scene 05 (15-18s): HEIST PLAN LOADING -> Planning Room
        .fromTo(".cine-scene-5", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: "power2.out" }, 14.85)
        .fromTo(".cine-load-fill", { scaleX: 0 }, { scaleX: 1, duration: 2.5, ease: "power2.inOut" }, 15.1)
        .to(".cine-scene-5", { autoAlpha: 0, duration: 0.35, ease: "power2.in" }, 17.65);
    }, root);

    return () => ctx.revert();
  }, [planning, reducedMotion, finishIntro]);

  if (planning) {
    return (
      <PlanningRoomScene
        onComplete={() => finishIntro("skipped")}
        onOpenEvent={() => finishIntro("skipped")}
      />
    );
  }

  const sceneInfo = resolveSceneInfo(elapsed);
  const progressPct = Math.min(100, Math.round((elapsed / TOTAL_DURATION_S) * 100));
  const spotlightMember = crew[activeSpotlight] ?? crew[0];

  return (
    <div
      ref={rootRef}
      className="intro-screen cine-intro-root"
      data-testid="intro-screen"
      data-scene={sceneInfo.num}
    >
      <div className="cine-film-grain" aria-hidden="true" />
      <div className="cine-vignette" aria-hidden="true" />

      {/* Top HUD Bar */}
      <header className="cine-hud-top">
        <div className="cine-hud-badge">
          <span className="cine-dot" />
          <span>
            {sceneInfo.code} // {sceneInfo.label}
          </span>
        </div>
        <div className="cine-hud-actions">
          <button
            type="button"
            className="cine-hud-btn"
            onClick={toggleSound}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
          >
            <Icon name="sound" />
            <span>{muted ? "Sound Off" : "Sound On"}</span>
          </button>
          <button
            type="button"
            className="cine-hud-btn cine-skip-btn intro-skip-btn"
            onClick={() => finishIntro("skipped")}
          >
            <span>Skip Intro</span>
            <Icon name="arrow" />
          </button>
        </div>
      </header>

      {/* SCENE 01 (0-3s): Campus Establishing */}
      <section className="cine-scene cine-scene-1" aria-label="Campus establishing view">
        <img
          src="/assets/preview-performers/campus_establishing_preview.webp"
          alt="Temporary architectural campus preview"
          className="cine-campus-img"
        />
        <div className="cine-s1-overlay" />
        <div className="cine-s1-copy">
          <span className="cine-gold-kicker">KPR INSTITUTE OF ENGINEERING AND TECHNOLOGY · DEPT. OF CSE</span>
          <h2 className="display cine-headline">THE CAMPUS AWAITS</h2>
          <p>Temporary architectural preview · Five disciplines · One operation.</p>
        </div>
      </section>

      {/* SCENE 02 (3-8s): Five-Performer Layered Photographic Composition */}
      <section className="cine-scene cine-scene-2" aria-label="Five-performer composition">
        <div className="cine-crew-stage">
          <img
            src="/assets/performers/rio.webp"
            alt="Rio — InnovateX"
            className="cine-crew-member cine-layer-bg pos-far-left"
          />
          <img
            src="/assets/performers/nairobi.webp"
            alt="Nairobi — TreasureByte"
            className="cine-crew-member cine-layer-bg pos-far-right"
          />
          <img
            src="/assets/performers/tokyo.webp"
            alt="Tokyo — Pixel Perfect"
            className="cine-crew-member cine-layer-mid pos-mid-left"
          />
          <img
            src="/assets/performers/berlin.webp"
            alt="Berlin — Tech Titans"
            className="cine-crew-member cine-layer-mid pos-mid-right"
          />
          <img
            src="/assets/performers/professor.webp"
            alt="Professor — PapersPark"
            className="cine-crew-member cine-layer-fg pos-center"
          />
        </div>
        <div className="cine-s2-copy">
          <span className="cine-gold-kicker">TEMPORARY PHOTOGRAPHIC PREVIEW // FIVE LEADS</span>
          <h2 className="display cine-headline">THE CREW ASSEMBLES</h2>
        </div>
      </section>

      {/* SCENE 03 (8-12s): Individual Character Portrait Introductions */}
      <section className="cine-scene cine-scene-3" aria-label="Character introductions">
        <div className="cine-spotlight-grid" key={spotlightMember.id}>
          <div className="cine-spotlight-portrait">
            <img
              src={`/assets/performers/${spotlightMember.id}.webp`}
              alt={`${spotlightMember.name} — ${spotlightMember.event}`}
            />
          </div>
          <div className="cine-spotlight-copy">
            <span className="cine-gold-kicker">
              {spotlightMember.code} // {spotlightMember.role.toUpperCase()}
            </span>
            <h2 className="display cine-spotlight-name">{spotlightMember.name.toUpperCase()}</h2>
            <p className="cine-spotlight-event">OPERATION: {spotlightMember.event.toUpperCase()}</p>
            <p className="cine-spotlight-line">“{spotlightMember.line}”</p>
          </div>
        </div>
      </section>

      {/* SCENE 04 (12-15s): PENTAFEST'26 / THE HEIST Title Reveal */}
      <section className="cine-scene cine-scene-4" aria-label="Festival title reveal">
        <div className="cine-s4-backdrop" aria-hidden="true" />
        <div className="cine-s4-center">
          <span className="cine-s4-kicker">
            {titleConfig.institution} · {titleConfig.department}
          </span>
          <h1 className="display cine-s4-title">{titleConfig.eventTitle}</h1>
          <div className="cine-s4-rule" />
          <p className="display cine-s4-sub">{titleConfig.theme}</p>
        </div>
      </section>

      {/* SCENE 05 (15-18s): HEIST PLAN LOADING */}
      <section className="cine-scene cine-scene-5" aria-label="Loading academic planning room">
        <div className="cine-s5-center">
          <span className="cine-gold-kicker">SYNCHRONIZING ACADEMIC BRIEFING</span>
          <h2 className="display cine-s5-title">HEIST PLAN LOADING</h2>
          <div className="cine-load-track">
            <div className="cine-load-fill" />
          </div>
          <p className="cine-s5-sub">PAPERSPARK · PIXEL PERFECT · TECH TITANS · INNOVATEX · TREASUREBYTE</p>
        </div>
      </section>

      {/* Bottom Progress Bar */}
      <footer className="cine-hud-bottom">
        <div className="cine-progress-track">
          <div className="cine-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>
        {reducedMotion && (
          <button
            type="button"
            className="cine-hud-btn cine-enter-btn"
            onClick={() => finishIntro("ended")}
          >
            Enter Planning Room
          </button>
        )}
      </footer>
    </div>
  );
}
