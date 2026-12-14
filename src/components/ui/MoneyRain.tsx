import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";

type DepthLayer = "background" | "middle" | "foreground";

interface BanknoteSpec {
  id: number;
  layer: DepthLayer;
  leftPercent: number;
  widthPx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  driftDurationSec: number;
  startRotZ: number;
  endRotZ: number;
  rotX: number;
  rotY: number;
}

const LAYER_COUNTS = {
  desktop: { background: 16, middle: 24, foreground: 10 }, // 25 total
  tablet: { background: 10, middle: 14, foreground: 6 },   // 15 total
  mobile: { background: 6, middle: 6, foreground: 3 },   // 8 total
} as const;

// Deterministic pseudo-random helper so SSR/re-renders stay stable
function seeded(index: number, salt: number): number {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildBanknotes(viewport: "desktop" | "tablet" | "mobile"): BanknoteSpec[] {
  const counts = LAYER_COUNTS[viewport];
  const notes: BanknoteSpec[] = [];
  let id = 0;

  const pushLayer = (
    layer: DepthLayer,
    count: number,
    widthRange: [number, number],
    durationRange: [number, number]
  ) => {
    for (let i = 0; i < count; i += 1) {
      const r1 = seeded(id, 1);
      const r2 = seeded(id, 2);
      const r3 = seeded(id, 3);
      const r4 = seeded(id, 4);
      const r5 = seeded(id, 5);
      const r6 = seeded(id, 6);

      const durationSec =
        durationRange[0] + r1 * (durationRange[1] - durationRange[0]);
      const driftDir = r2 > 0.5 ? 1 : -1;
      const driftPx = driftDir * (20 + r3 * 60); // 20-80px horizontal drift

      notes.push({
        id,
        layer,
        leftPercent: 2 + r4 * 94,
        widthPx: Math.round(widthRange[0] + r5 * (widthRange[1] - widthRange[0])),
        durationSec: Number(durationSec.toFixed(2)),
        // Negative delay so notes are already distributed mid-fall on first paint
        delaySec: Number((-r6 * durationSec).toFixed(2)),
        driftPx: Number(driftPx.toFixed(1)),
        driftDurationSec: Number((2.4 + r2 * 2.2).toFixed(2)),
        startRotZ: Math.round(-28 + r1 * 56),
        endRotZ: Math.round((r3 > 0.5 ? 1 : -1) * (140 + r5 * 220)),
        rotX: Math.round((r4 > 0.5 ? 1 : -1) * (180 + r6 * 360)),
        rotY: Math.round((r2 > 0.5 ? 1 : -1) * (180 + r1 * 360)),
      });
      id += 1;
    }
  };

  pushLayer("background", counts.background, [26, 38], [18, 22]);
  pushLayer("middle", counts.middle, [44, 64], [14, 18]);
  pushLayer("foreground", counts.foreground, [70, 92], [12, 15]);

  return notes;
}

function getViewportBucket(): "desktop" | "tablet" | "mobile" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export default function MoneyRain() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">(getViewportBucket);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);

    const onResize = () => {
      const next = getViewportBucket();
      setViewport((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const banknotes = useMemo(() => buildBanknotes(viewport), [viewport]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    const tweens: gsap.core.Tween[] = [];

    const ctx = gsap.context(() => {
      const height = container.offsetHeight || window.innerHeight || 900;
      const noteEls = container.querySelectorAll<HTMLElement>("[data-banknote-id]");

      noteEls.forEach((el, idx) => {
        const spec = banknotes[idx];
        if (!spec) return;

        gsap.set(el, {
          y: -90,
          x: 0,
          rotation: spec.startRotZ,
          rotationX: 0,
          rotationY: 0,
          force3D: true,
        });

        // Continuous top-to-bottom fall
        const fallTween = gsap.to(el, {
          y: height + 110,
          rotation: spec.endRotZ,
          rotationX: spec.rotX,
          rotationY: spec.rotY,
          duration: spec.durationSec,
          delay: spec.delaySec,
          ease: "none",
          repeat: -1,
          force3D: true,
        });

        // Gentle horizontal flutter/drift
        const driftTween = gsap.to(el, {
          x: spec.driftPx,
          duration: spec.driftDurationSec,
          delay: spec.delaySec,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
          force3D: true,
        });

        tweens.push(fallTween, driftTween);
      });
    }, container);

    // Pause when hero is outside the viewport
    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries[0]?.isIntersecting ?? true;
        tweens.forEach((t) => {
          if (isVisible) t.resume();
          else t.pause();
        });
      },
      { threshold: 0.02 }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
      ctx.revert();
    };
  }, [banknotes, reducedMotion]);

  if (reducedMotion) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="money-rain-layer"
      aria-hidden="true"
      data-testid="money-rain-layer"
    >
      {banknotes.map((note) => (
        <div
          key={note.id}
          data-banknote-id={note.id}
          data-layer={note.layer}
          className={`money-note money-note--${note.layer}`}
          style={{
            left: `${note.leftPercent}%`,
            width: `${note.widthPx}px`,
          }}
        >
          <img
            src="/assets/reference-preview/money-note-sprite.png"
            alt=""
            className="money-note-img"
            draggable={false}
          />
        </div>
      ))}
    </div>
  );
}
