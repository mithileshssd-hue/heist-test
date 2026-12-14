import { useEffect, useRef, useState } from "react";
import { ensureGsapRegistered } from "../../animations/gsapConfig";
import { introTitleConfig, type CanonicalOperationSpec } from "../../data/heist";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { soundEngine } from "../../services/soundEngine";
import CharacterSlot from "./CharacterSlot";
import Icon from "./Icon";

interface EventIntroSequenceProps {
  operation: CanonicalOperationSpec;
  open: boolean;
  studioTitle: string;
  onComplete: () => void;
}

export default function EventIntroSequence({
  operation,
  open,
  studioTitle,
  onComplete,
}: EventIntroSequenceProps) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const [phaseLabel, setPhaseLabel] = useState("STUDIO INITIALIZING");

  // Skip automatically when reduced-motion is preferred
  useEffect(() => {
    if (!open) return;
    if (reducedMotion) {
      onComplete();
    }
  }, [open, reducedMotion, onComplete]);

  // Allow Escape key to skip at any moment
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onComplete();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onComplete]);

  // 6-second choreographed GSAP event intro timeline with full StrictMode cleanup
  useEffect(() => {
    if (!open || reducedMotion || !rootRef.current) return;
    const { gsap } = ensureGsapRegistered();
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      onComplete();
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        onUpdate: () => {
          if (progressRef.current) {
            progressRef.current.style.transform = `scaleX(${tl.progress().toFixed(3)})`;
          }
        },
        onComplete: finish,
      });

      tl.call(() => setPhaseLabel(`01 // ${studioTitle.toUpperCase()}`), undefined, 0)
        .fromTo(
          ".event-intro-env-band",
          { scaleX: 0.72, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.9 },
          0,
        )
        .fromTo(
          ".event-intro-kicker",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
          0.25,
        )
        .call(
          () => {
            setPhaseLabel(`02 // ${operation.performerName.toUpperCase()} ON STAGE`);
            if (soundEngine.isEnabled()) soundEngine.playBeatCue("transition");
          },
          undefined,
          1.35,
        )
        .fromTo(
          ".event-intro-performer",
          { y: 28, opacity: 0, scale: 0.94 },
          { y: 0, opacity: 1, scale: 1, duration: 0.95 },
          1.35,
        )
        .call(
          () => {
            setPhaseLabel(`03 // ${operation.eventTitle.toUpperCase()}`);
            if (soundEngine.isEnabled()) soundEngine.playBeatCue("title");
          },
          undefined,
          3.1,
        )
        .fromTo(
          ".event-intro-title",
          { y: 24, clipPath: "inset(0 0 28% 0)", opacity: 0 },
          { y: 0, clipPath: "inset(0 0 0% 0)", opacity: 1, duration: 0.85 },
          3.1,
        )
        .fromTo(
          ".event-intro-line",
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65 },
          3.55,
        )
        .to(rootRef.current, { opacity: 0, duration: 0.55, ease: "power2.inOut" }, 5.35);
    }, rootRef);

    return () => {
      ctx.revert();
    };
  }, [
    open,
    reducedMotion,
    operation.id,
    operation.performerName,
    operation.eventTitle,
    studioTitle,
    onComplete,
  ]);

  if (!open || reducedMotion) return null;

  return (
    <div
      ref={rootRef}
      className={`event-intro-overlay event-theme-${operation.id}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${operation.eventTitle} cinematic entrance`}
    >
      <div className="event-intro-backdrop" aria-hidden="true">
        <div className="event-intro-env-band" />
      </div>

      <div className="event-intro-topbar">
        <span className="event-intro-status">{phaseLabel}</span>
        <button
          type="button"
          className="intro-control-btn event-intro-skip-btn"
          onClick={onComplete}
          aria-label={`Skip ${operation.eventTitle} introduction`}
        >
          <span>Skip Event Intro</span>
          <Icon name="arrow" />
        </button>
      </div>

      <div className="event-intro-stage">
        <div className="event-intro-copy">
          <div className="event-intro-kicker">
            {introTitleConfig.eventTitle} // {operation.code} · {operation.discipline.toUpperCase()}
          </div>
          <h2 className="display event-intro-title">{operation.eventTitle}</h2>
          <p className="event-intro-line">
            “{operation.line}” — <strong>{operation.performerName}</strong> (Temporary CC0 Preview)
          </p>
        </div>

        <div className="event-intro-performer">
          <CharacterSlot
            name={operation.performerName}
            purpose="motion/academic"
            fallbackPurpose="portraits"
            clipName="academic_start"
            roleLabel={operation.personaTitle}
          />
        </div>
      </div>

      <div className="event-intro-progress" aria-hidden="true">
        <span ref={progressRef} />
      </div>
    </div>
  );
}
