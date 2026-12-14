import { ensureGsapRegistered, isReducedMotionPreferred, MOTION_BREAKPOINTS } from "./gsapConfig";

/**
 * Reusable GSAP animation lifecycle controllers for HEIST scenes and pages.
 * Every helper returns a cleanup callback safe for React 19 StrictMode.
 */

export interface IntroTimelineController {
  pause: () => void;
  resume: () => void;
  replay: () => void;
  skip: () => void;
  cleanup: () => void;
}

export interface IntroTimelineOptions {
  startBeat?: number;
  onBeatChange?: (beatIndex: number) => void;
  onProgress?: (progress: number) => void;
  onSoundCue?: (cue: "title" | "transition") => void;
  onReachPlanning?: () => void;
}

const DESKTOP_BEAT_TIMES = [0, 1.5, 2.7, 4.0, 5.2, 6.4, 7.6, 8.9, 11.8] as const;
const MOBILE_BEAT_TIMES = [0, 0.9, 1.7, 2.5, 3.3, 4.1, 4.9, 5.8, 7.6] as const;

export function createIntroMasterTimeline(
  root: HTMLElement | null,
  options: IntroTimelineOptions = {},
): IntroTimelineController {
  const noop: IntroTimelineController = {
    pause: () => {},
    resume: () => {},
    replay: () => {},
    skip: () => options.onReachPlanning?.(),
    cleanup: () => {},
  };

  if (!root || isReducedMotionPreferred()) {
    return noop;
  }

  const { gsap } = ensureGsapRegistered();
  const mm = gsap.matchMedia();
  let masterTl: gsap.core.Timeline | null = null;
  let skipped = false;

  const ctx = gsap.context(() => {
    const buildTimeline = (isMobile: boolean) => {
      const times = isMobile ? MOBILE_BEAT_TIMES : DESKTOP_BEAT_TIMES;
      const totalDuration = isMobile ? 9.2 : 14.4;
      const bridgeTime = isMobile ? 8.4 : 13.5;

      const tl = gsap.timeline({
        defaults: { ease: "power2.out" },
        onUpdate: () => {
          options.onProgress?.(tl.progress());
        },
      });

      tl.addLabel("campus", times[0])
        .fromTo(
          ".intro-bg",
          { scale: 1.05, filter: "saturate(0.85) brightness(0.55)" },
          {
            scale: isMobile ? 1.09 : 1.13,
            filter: "saturate(1) brightness(0.68)",
            duration: totalDuration - 1.1,
            ease: "sine.inOut",
          },
          times[0],
        )
        .fromTo(
          ".intro-depth-back",
          { opacity: 0.65, yPercent: 0 },
          {
            opacity: 1,
            yPercent: isMobile ? -1 : -3,
            duration: totalDuration - 1.2,
            ease: "sine.inOut",
          },
          times[0],
        )
        .fromTo(
          ".intro-depth-front",
          { yPercent: 4 },
          { yPercent: isMobile ? 0 : -3, duration: totalDuration - 1.2, ease: "sine.inOut" },
          times[0],
        );

      // Register all 9 beat triggers along the single master timeline
      const cues: Array<["title" | "transition" | null, number]> = [
        [null, 0],
        ["title", 1],
        ["transition", 2],
        ["transition", 3],
        ["transition", 4],
        ["transition", 5],
        ["transition", 6],
        ["transition", 7],
        ["transition", 8],
      ];

      cues.forEach(([cue, idx]) => {
        tl.call(
          () => {
            options.onBeatChange?.(idx);
            if (cue) options.onSoundCue?.(cue);
          },
          undefined,
          times[idx],
        );
      });

      tl.addLabel("titleReveal", times[1])
        .addLabel("professorIn", times[2])
        .addLabel("tokyoIn", times[3])
        .addLabel("berlinIn", times[4])
        .addLabel("rioIn", times[5])
        .addLabel("nairobiIn", times[6])
        .addLabel("groupWalk", times[7])
        .addLabel("arrival", times[8])
        .addLabel("planningBridge", bridgeTime)
        .to(
          ".intro-bridge-curtain",
          { opacity: 1, duration: 0.7, ease: "power2.inOut" },
          bridgeTime,
        )
        .call(
          () => {
            if (!skipped) options.onReachPlanning?.();
          },
          undefined,
          totalDuration,
        );

      const startBeat = options.startBeat ?? 0;
      if (startBeat > 0 && startBeat < times.length) {
        tl.seek(times[startBeat], false);
      }

      masterTl = tl;
    };

    mm.add(MOTION_BREAKPOINTS.desktop, () => buildTimeline(false));
    mm.add(MOTION_BREAKPOINTS.mobileOrTablet, () => buildTimeline(true));
  }, root);

  return {
    pause: () => {
      masterTl?.pause();
      root.querySelectorAll<HTMLVideoElement>(".intro-crew video").forEach((v) => v.pause());
    },
    resume: () => {
      masterTl?.resume();
      root
        .querySelectorAll<HTMLVideoElement>(".intro-crew video")
        .forEach((v) => void v.play().catch(() => {}));
    },
    replay: () => {
      skipped = false;
      options.onBeatChange?.(0);
      root.querySelectorAll<HTMLVideoElement>(".intro-crew video").forEach((v) => {
        if (v.readyState >= 1) v.currentTime = 0;
      });
      masterTl?.restart();
    },
    skip: () => {
      skipped = true;
      masterTl?.kill();
      options.onReachPlanning?.();
    },
    cleanup: () => {
      mm.revert();
      ctx.revert();
    },
  };
}

export interface PlanningTimelineController {
  skipToEnd: () => void;
  exitToHomepage: (onDone: () => void) => void;
  cleanup: () => void;
}

export interface PlanningTimelineOptions {
  onPhaseChange?: (phase: "loading" | "cards" | "connecting" | "ready") => void;
  onCardReveal?: (cardIndex: number) => void;
  onReady?: () => void;
}

export function createPlanningMasterTimeline(
  root: HTMLElement | null,
  options: PlanningTimelineOptions = {},
): PlanningTimelineController {
  if (!root || isReducedMotionPreferred()) {
    if (root) {
      root
        .querySelectorAll<HTMLElement>(
          ".planning-entry-veil, .planning-spotlight, .planning-console, .planning-card, .planning-explore-btn",
        )
        .forEach((el) => {
          if (el.classList.contains("planning-entry-veil")) {
            el.style.opacity = "0";
          } else {
            el.style.opacity = "1";
            el.style.transform = "none";
          }
        });
      root.querySelectorAll<SVGPathElement>(".planning-thread-path").forEach((path) => {
        path.style.strokeDasharray = "none";
        path.style.strokeDashoffset = "0";
        path.style.opacity = "0.85";
      });
    }
    options.onPhaseChange?.("ready");
    options.onReady?.();

    return {
      skipToEnd: () => {
        options.onPhaseChange?.("ready");
        options.onReady?.();
      },
      exitToHomepage: (onDone) => onDone(),
      cleanup: () => {},
    };
  }

  const { gsap } = ensureGsapRegistered();
  const mm = gsap.matchMedia();
  let masterTl: gsap.core.Timeline | null = null;
  let exitTween: gsap.core.Tween | null = null;
  let exiting = false;

  const ctx = gsap.context(() => {
    const buildTimeline = (isMobile: boolean) => {
      const cards = gsap.utils.toArray<HTMLElement>(".planning-card", root);
      const threads = gsap.utils.toArray<SVGPathElement>(".planning-thread-path", root);

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      // 0. Smooth transition veil from 18s entrance into planning room
      tl.fromTo(
        ".planning-entry-veil",
        { opacity: 1 },
        { opacity: 0, duration: 0.45, ease: "power2.out" },
        0,
      )
        .fromTo(
          ".planning-spotlight",
          { opacity: 0.25, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 1.1, ease: "sine.out" },
          0.05,
        )
        .fromTo(
          ".planning-console",
          { opacity: 0, y: 14, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: 0.55 },
          0.12,
        )
        .call(() => options.onPhaseChange?.("loading"), undefined, 0.05);

      // 1. Sequential reveal of the 5 academic event cards
      const cardStart = isMobile ? 0.5 : 0.6;
      const cardStep = isMobile ? 0.34 : 0.42;

      tl.call(() => options.onPhaseChange?.("cards"), undefined, cardStart);

      cards.forEach((card, index) => {
        const at = cardStart + index * cardStep;
        tl.fromTo(
          card,
          { opacity: 0, y: isMobile ? 16 : 22, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: isMobile ? 0.42 : 0.5,
            onStart: () => options.onCardReveal?.(index),
          },
          at,
        );
      });

      // 2. Animate SVG connecting lines between the academic event cards
      const lineStart = cardStart + 0.55;
      const lineStep = isMobile ? 0.28 : 0.34;
      tl.call(() => options.onPhaseChange?.("connecting"), undefined, lineStart);

      threads.forEach((path, index) => {
        const length = typeof path.getTotalLength === "function" ? path.getTotalLength() : 420;
        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: length,
          opacity: 0.88,
        });
        tl.to(
          path,
          {
            strokeDashoffset: 0,
            duration: isMobile ? 0.42 : 0.52,
            ease: "power2.inOut",
          },
          lineStart + index * lineStep,
        );
      });

      // 3. Display "THE PLAN IS READY" and reveal "Explore Events" CTA
      const readyAt = Math.max(
        cardStart + cards.length * cardStep + 0.25,
        lineStart + threads.length * lineStep + 0.15,
      );

      tl.call(
        () => {
          options.onPhaseChange?.("ready");
          options.onReady?.();
        },
        undefined,
        readyAt,
      ).fromTo(
        ".planning-explore-btn",
        { opacity: 0, y: 10, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power2.out" },
        readyAt + 0.12,
      );

      masterTl = tl;
    };

    mm.add(MOTION_BREAKPOINTS.desktop, () => buildTimeline(false));
    mm.add(MOTION_BREAKPOINTS.mobileOrTablet, () => buildTimeline(true));
  }, root);

  return {
    skipToEnd: () => {
      if (masterTl) {
        masterTl.progress(1);
      }
      options.onPhaseChange?.("ready");
      options.onReady?.();
    },
    exitToHomepage: (onDone: () => void) => {
      if (exiting) return;
      exiting = true;
      masterTl?.pause();
      const curtain = root.querySelector<HTMLElement>(".planning-exit-curtain");
      if (!curtain) {
        onDone();
        return;
      }
      exitTween = gsap.fromTo(
        curtain,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.4,
          ease: "power2.inOut",
          onComplete: onDone,
        },
      );
    },
    cleanup: () => {
      exitTween?.kill();
      mm.revert();
      ctx.revert();
    },
  };
}

export interface ParallaxLayerSpec {
  target: HTMLElement | null;
  xRange: number;
  yRange: number;
}

/**
 * Reusable desktop pointer parallax helper using damped GSAP quickTo tweens.
 * Automatically disabled on touch events and under prefers-reduced-motion.
 */
export function attachPointerParallax(
  container: HTMLElement | null,
  layers: ParallaxLayerSpec[],
): () => void {
  if (!container || isReducedMotionPreferred() || layers.length === 0) return () => {};
  const { gsap } = ensureGsapRegistered();

  const controllers = layers
    .filter((l): l is { target: HTMLElement; xRange: number; yRange: number } => Boolean(l.target))
    .map((layer) => ({
      x: gsap.quickTo(layer.target, "x", { duration: 0.85, ease: "power2.out" }),
      y: gsap.quickTo(layer.target, "y", { duration: 0.85, ease: "power2.out" }),
      xRange: layer.xRange,
      yRange: layer.yRange,
    }));

  if (controllers.length === 0) return () => {};

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const rect = container.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const ny = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    for (const ctrl of controllers) {
      ctrl.x(nx * ctrl.xRange);
      ctrl.y(ny * ctrl.yRange);
    }
  };

  const onLeave = () => {
    for (const ctrl of controllers) {
      ctrl.x(0);
      ctrl.y(0);
    }
  };

  container.addEventListener("pointermove", onMove, { passive: true });
  container.addEventListener("pointerleave", onLeave, { passive: true });

  return () => {
    container.removeEventListener("pointermove", onMove);
    container.removeEventListener("pointerleave", onLeave);
  };
}

/**
 * Reusable GSAP ScrollTrigger camera depth movement across background & cast layers.
 */
export function mountScrollCameraTimeline(
  triggerEl: HTMLElement | null,
  bgEl: HTMLElement | null,
  midEl: HTMLElement | null,
): () => void {
  if (!triggerEl || !bgEl || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();
  const ctx = gsap.context(() => {
    gsap.fromTo(
      bgEl,
      { scale: 1.02, yPercent: 0 },
      {
        scale: 1.08,
        yPercent: 4,
        ease: "none",
        scrollTrigger: { trigger: triggerEl, start: "top top", end: "bottom top", scrub: true },
      },
    );
    if (midEl) {
      gsap.fromTo(
        midEl,
        { yPercent: 0 },
        {
          yPercent: 5,
          ease: "none",
          scrollTrigger: { trigger: triggerEl, start: "top top", end: "bottom top", scrub: true },
        },
      );
    }
  }, triggerEl);

  return () => ctx.revert();
}

export function mountEventsExplorerAnimations(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const ctx = gsap.context(() => {
    if (root.querySelector(".explorer-head > *")) {
      gsap.fromTo(
        ".explorer-head > *",
        { y: 18, clipPath: "inset(0 0 18% 0)", opacity: 0.2 },
        {
          y: 0,
          clipPath: "inset(0 0 0% 0)",
          opacity: 1,
          duration: 0.6,
          stagger: 0.06,
          ease: "power3.out",
        },
      );
    }
    gsap.fromTo(
      ".explorer-card",
      { y: 26, scale: 0.96, clipPath: "inset(6% 0 0 0)" },
      {
        y: 0,
        scale: 1,
        clipPath: "inset(0% 0 0 0)",
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        delay: 0.1,
      },
    );
  }, root);

  return () => ctx.revert();
}

export function mountEventPageAnimations(root: HTMLElement | null, themeId: string): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();
  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
    heroTl
      .fromTo(
        ".event-hero-copy > *",
        { y: 18, opacity: 0.12 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.06 },
        0,
      )
      .fromTo(
        ".event-hero-portrait",
        { y: 20, scale: 0.97, opacity: 0.15 },
        { y: 0, scale: 1, opacity: 1, duration: 0.7 },
        0.08,
      );

    // Draw SVG traces cleanly across themes that include .theme-trace
    root.querySelectorAll<SVGGeometryElement>(".theme-trace").forEach((el, idx) => {
      const length = typeof el.getTotalLength === "function" ? el.getTotalLength() : 320;
      gsap.set(el, { strokeDasharray: length, strokeDashoffset: length });
      gsap.to(el, {
        strokeDashoffset: 0,
        duration: 1.1,
        delay: 0.15 + idx * 0.12,
        ease: "power2.out",
      });
    });

    if (themeId === "paperspark") {
      gsap.to(".theme-doc-sheet.sheet-a", {
        y: -10,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".theme-doc-sheet.sheet-b", {
        y: 8,
        duration: 3.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    } else if (themeId === "pixel-perfect") {
      gsap.fromTo(
        ".theme-pixel-cell",
        { opacity: 0.12, scale: 0.85 },
        {
          opacity: 0.48,
          scale: 1,
          duration: 1.4,
          stagger: { each: 0.1, from: "random" },
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        },
      );
    } else if (themeId === "tech-titans") {
      gsap.fromTo(
        ".theme-tech-panel",
        { opacity: 0, x: 16 },
        { opacity: 1, x: 0, duration: 0.75, stagger: 0.18, ease: "power2.out", delay: 0.25 },
      );
    } else if (themeId === "innovatex") {
      gsap.to(".theme-code-glyph.glyph-left", {
        y: -12,
        duration: 2.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.to(".theme-code-glyph.glyph-right", {
        y: 12,
        duration: 3.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
      gsap.fromTo(
        ".theme-data-motes span",
        { y: 18, opacity: 0.15 },
        {
          y: -48,
          opacity: 0.65,
          duration: 3.4,
          stagger: 0.35,
          repeat: -1,
          ease: "sine.inOut",
        },
      );
    } else if (themeId === "treasurebyte") {
      gsap.to(".theme-puzzle-ring.ring-outer", {
        rotation: 360,
        duration: 42,
        repeat: -1,
        ease: "none",
      });
      gsap.to(".theme-puzzle-ring.ring-inner", {
        rotation: -360,
        duration: 28,
        repeat: -1,
        ease: "none",
      });
    }

    mm.add(MOTION_BREAKPOINTS.desktop, () => {
      gsap.fromTo(
        ".event-spec-card",
        { y: 16, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.07,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: ".event-specs-grid", start: "top 88%", once: true },
        },
      );
    });
  }, root);

  return () => {
    mm.revert();
    ctx.revert();
  };
}

export function mountHomeAnimations(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();
  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });

    if (root.querySelector(".hero-flare")) {
      heroTl.fromTo(
        ".hero-flare",
        { opacity: 0, scaleX: 0.25 },
        { opacity: 0.65, scaleX: 1, duration: 0.85 },
        0.12,
      );
    }
    if (root.querySelector(".hero-inst-pill")) {
      heroTl.fromTo(".hero-inst-pill", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55 }, 0.18);
    }
    if (root.querySelector(".hero-theme-kicker")) {
      heroTl.fromTo(
        ".hero-theme-kicker",
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5 },
        0.22,
      );
    }
    if (root.querySelector(".hero-title")) {
      heroTl.fromTo(".hero-title", { y: 20, opacity: 0.1 }, { y: 0, opacity: 1, duration: 0.75 }, 0.26);
    }
    if (root.querySelector(".hero-rule, .hero-glass-card, .hero-actions, .hero-character-selector, .hero-ticker")) {
      heroTl.fromTo(
        ".hero-rule, .hero-glass-card, .hero-actions, .hero-character-selector, .hero-ticker",
        { y: 14, opacity: 0.1 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.06 },
        0.38,
      );
    }

    // Subtle desktop pointer parallax and scroll depth using shared reusable helpers
    mm.add(MOTION_BREAKPOINTS.desktop, () => {
      const hero = root.querySelector<HTMLElement>(".hero");
      const bg = root.querySelector<HTMLElement>(".hero-bg");
      const cast = root.querySelector<HTMLElement>(".hero-poster-cast");
      const overlay = root.querySelector<HTMLElement>(".hero-overlay");

      if (!hero || !bg || !overlay) return;

      const cleanupParallax = attachPointerParallax(hero, [
        { target: bg, xRange: -10, yRange: -6 },
        { target: cast, xRange: 10, yRange: 6 },
        { target: overlay, xRange: -4, yRange: -3 },
      ]);

      const cleanupCamera = mountScrollCameraTimeline(hero, bg, cast);

      return () => {
        cleanupParallax();
        cleanupCamera();
      };
    });

    // ScrollTrigger section and card reveals (immediateRender: false keeps static views visible)
    gsap.utils.toArray<HTMLElement>(".reveal-section .section-title", root).forEach((el) => {
      gsap.fromTo(
        el,
        { y: 18, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        },
      );
    });

    const showcaseGrid = root.querySelector<HTMLElement>(".showcase-grid");
    if (showcaseGrid) {
      gsap.fromTo(
        ".showcase-card",
        { y: 28, scale: 0.96, clipPath: "inset(8% 0 0 0)" },
        {
          y: 0,
          scale: 1,
          clipPath: "inset(0% 0 0 0)",
          duration: 0.7,
          stagger: 0.08,
          ease: "power3.out",
          immediateRender: false,
          scrollTrigger: { trigger: showcaseGrid, start: "top 86%", once: true },
        },
      );
    }

    const timeline = root.querySelector<HTMLElement>(".timeline");
    if (timeline) {
      gsap.fromTo(
        ".timeline-node",
        { y: 18, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.07,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: timeline, start: "top 86%", once: true },
        },
      );
    }

    const gallery = root.querySelector<HTMLElement>(".gallery-grid");
    if (gallery) {
      gsap.fromTo(
        ".gallery-grid > figure",
        { y: 18, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.06,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: gallery, start: "top 86%", once: true },
        },
      );
    }

    const protocolGrid = root.querySelector<HTMLElement>(".protocol-grid");
    if (protocolGrid) {
      gsap.fromTo(
        ".protocol-card",
        { y: 18, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: 0.07,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: protocolGrid, start: "top 88%", once: true },
        },
      );
    }

    const highlightsGrid = root.querySelector<HTMLElement>(".highlights-grid");
    if (highlightsGrid) {
      gsap.fromTo(
        ".highlight-card",
        { y: 20, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.08,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: highlightsGrid, start: "top 88%", once: true },
        },
      );
    }

    const prizesGrid = root.querySelector<HTMLElement>(".prizes-grid");
    if (prizesGrid) {
      gsap.fromTo(
        ".prize-card",
        { y: 20, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.08,
          ease: "power2.out",
          immediateRender: false,
          scrollTrigger: { trigger: prizesGrid, start: "top 88%", once: true },
        },
      );
    }

    gsap.utils.toArray<HTMLElement>(".stat-count[data-count]", root).forEach((el) => {
      const target = Number(el.dataset.count || 0);
      const pad = Number(el.dataset.pad || 2);
      if (!Number.isFinite(target) || target <= 0) return;
      const counter = { value: 0 };
      gsap.to(counter, {
        value: target,
        duration: 0.9,
        ease: "power2.out",
        immediateRender: false,
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
        onUpdate: () => {
          el.textContent = String(Math.round(counter.value)).padStart(pad, "0");
        },
      });
    });
  }, root);

  return () => {
    mm.revert();
    ctx.revert();
  };
}

export function animateHeroCharacterSelection(
  root: HTMLElement | null,
  characterId: string,
): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();
  const selected = root.querySelector<HTMLElement>(
    `.poster-figure[data-character="${characterId}"]`,
  );
  const others = gsap.utils
    .toArray<HTMLElement>(".poster-figure", root)
    .filter((el) => el !== selected);
  if (!selected) return () => {};

  const ctx = gsap.context(() => {
    gsap.to(selected, {
      scale: 1.045,
      opacity: 1,
      duration: 0.45,
      ease: "power2.out",
      overwrite: "auto",
    });
    gsap.to(others, {
      scale: 0.965,
      opacity: 0.62,
      duration: 0.45,
      ease: "power2.out",
      overwrite: "auto",
      stagger: 0.035,
    });
  }, root);

  return () => ctx.revert();
}

export function mountHeroAnimations(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    tl.fromTo(
      ".hero-bg",
      { scale: 1.11, opacity: 0.72 },
      { scale: 1.04, opacity: 1, duration: 0.9 },
      0,
    )
      .fromTo(
        ".hero-character",
        { y: 26, opacity: 0, scale: 0.985 },
        { y: 0, opacity: 1, scale: 1, duration: 0.85, stagger: 0.07 },
        0.12,
      )
      .fromTo(
        ".hero-content .eyebrow",
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6 },
        0.25,
      )
      .fromTo(".hero-title", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 0.3)
      .fromTo(
        ".hero-rule, .hero-actions",
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65, stagger: 0.1 },
        0.55,
      );

    mm.add(MOTION_BREAKPOINTS.desktop, () => {
      const bg = root.querySelector<HTMLElement>(".hero-bg");
      const mid = root.querySelector<HTMLElement>(".hero-crew");
      const front = root.querySelector<HTMLElement>(".hero-depth-front");
      const content = root.querySelector<HTMLElement>(".hero-content");

      if (!bg || !mid || !content) return;

      const bgX = gsap.quickTo(bg, "x", { duration: 0.8, ease: "power2.out" });
      const bgY = gsap.quickTo(bg, "y", { duration: 0.8, ease: "power2.out" });
      const crewX = gsap.quickTo(mid, "x", { duration: 0.8, ease: "power2.out" });
      const crewY = gsap.quickTo(mid, "y", { duration: 0.8, ease: "power2.out" });
      const titleX = gsap.quickTo(content, "x", { duration: 0.8, ease: "power2.out" });
      const titleY = gsap.quickTo(content, "y", { duration: 0.8, ease: "power2.out" });
      const frontX = front ? gsap.quickTo(front, "x", { duration: 0.8, ease: "power2.out" }) : null;

      const onMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const rect = root.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
        const ny = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
        bgX(nx * -12);
        bgY(ny * -8);
        crewX(nx * 10);
        crewY(ny * 6);
        titleX(nx * -6);
        titleY(ny * -4);
        frontX?.(nx * 12);
      };

      const onLeave = () => {
        bgX(0);
        bgY(0);
        crewX(0);
        crewY(0);
        titleX(0);
        titleY(0);
        frontX?.(0);
      };

      root.addEventListener("pointermove", onMove, { passive: true });
      root.addEventListener("pointerleave", onLeave, { passive: true });

      // Subtle scroll-based camera depth transition into overview
      gsap.fromTo(
        bg,
        { scale: 1.04, yPercent: 0 },
        {
          scale: 1.1,
          yPercent: 4,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
        },
      );
      gsap.fromTo(
        mid,
        { yPercent: 0 },
        {
          yPercent: 5,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
        },
      );

      return () => {
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
      };
    });
  }, root);

  return () => {
    mm.revert();
    ctx.revert();
  };
}

export function mountMissionChapterAnimations(
  root: HTMLElement | null,
  onStateProgress?: (chapterIndex: number, activeIndex: number) => void,
): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    const chapters = gsap.utils.toArray<HTMLElement>(".cinematic-mission", root);

    mm.add(MOTION_BREAKPOINTS.desktop, () => {
      chapters.forEach((chapter, chapterIdx) => {
        const copy = chapter.querySelector<HTMLElement>(".mission-copy");
        const character = chapter.querySelector<HTMLElement>(".mission-character");
        const envImg = chapter.querySelector<HTMLElement>(".mission-environment img");
        const blueprint = chapter.querySelector<HTMLElement>(".mission-blueprint");
        const states = chapter.querySelectorAll<HTMLElement>(
          ".mission-sequence > button, .mission-sequence > div",
        );

        if (copy) {
          gsap.fromTo(
            copy,
            { y: 24, opacity: 0.2 },
            {
              y: 0,
              opacity: 1,
              duration: 0.85,
              ease: "power2.out",
              scrollTrigger: { trigger: chapter, start: "top 78%", once: true },
            },
          );
        }

        if (character) {
          gsap.fromTo(
            character,
            { xPercent: 3, opacity: 0.28 },
            {
              xPercent: 0,
              opacity: 1,
              duration: 0.9,
              ease: "power2.out",
              scrollTrigger: { trigger: chapter, start: "top 78%", once: true },
            },
          );
        }

        if (envImg) {
          const cameraProfiles = [
            { scaleFrom: 1.06, scaleTo: 1.095, xFrom: 0, xTo: 0 },
            { scaleFrom: 1.06, scaleTo: 1.105, xFrom: 0, xTo: 0 },
            { scaleFrom: 1.05, scaleTo: 1.08, xFrom: 0.8, xTo: -0.8 },
            { scaleFrom: 1.06, scaleTo: 1.095, xFrom: 1.2, xTo: -1.2 },
            { scaleFrom: 1.05, scaleTo: 1.085, xFrom: -1.0, xTo: 1.0 },
          ];
          const profile = cameraProfiles[chapterIdx] ?? cameraProfiles[0];
          gsap.fromTo(
            envImg,
            { scale: profile.scaleFrom, xPercent: profile.xFrom },
            {
              scale: profile.scaleTo,
              xPercent: profile.xTo,
              ease: "none",
              scrollTrigger: {
                trigger: chapter,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        }

        if (blueprint) {
          gsap.fromTo(
            blueprint,
            { y: 14 },
            {
              y: -14,
              ease: "none",
              scrollTrigger: {
                trigger: chapter,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        }

        if (states.length === 3) {
          let lastIdx = -1;
          gsap.to(chapter, {
            scrollTrigger: {
              trigger: chapter,
              start: "top 65%",
              end: "bottom 35%",
              onUpdate: (self) => {
                const activeIdx = self.progress < 0.33 ? 0 : self.progress < 0.7 ? 1 : 2;
                states.forEach((el, idx) =>
                  el.classList.toggle("is-active-state", idx === activeIdx),
                );
                if (activeIdx !== lastIdx) {
                  lastIdx = activeIdx;
                  onStateProgress?.(chapterIdx, activeIdx);
                }
              },
            },
          });
        }
      });
    });

    mm.add(MOTION_BREAKPOINTS.mobileOrTablet, () => {
      chapters.forEach((chapter) => {
        const copy = chapter.querySelector<HTMLElement>(".mission-copy");
        if (copy) {
          gsap.fromTo(
            copy,
            { y: 18, opacity: 0.25 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              ease: "power2.out",
              scrollTrigger: { trigger: chapter, start: "top 85%", once: true },
            },
          );
        }
      });
    });
  }, root);

  return () => {
    mm.revert();
    ctx.revert();
  };
}

export function mountCrimsonTitleReveal(root: HTMLElement | null): () => void {
  if (!root) return () => {};
  if (isReducedMotionPreferred()) {
    const targets = root.querySelectorAll<HTMLElement>(
      ".intro-crimson-aura, .intro-institution, .intro-department, .intro-theme-kicker, .intro-event-title, .intro-crimson-flare, .intro-tagline",
    );
    targets.forEach((el) => {
      el.style.opacity = "1";
      el.style.transform = "none";
    });
    return () => {};
  }

  const { gsap } = ensureGsapRegistered();
  const ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    tl.fromTo(
      ".intro-crimson-aura",
      { opacity: 0, scale: 0.84 },
      { opacity: 1, scale: 1, duration: 0.75, ease: "sine.out" },
      0,
    )
      .fromTo(
        ".intro-institution",
        { opacity: 0, y: 14, letterSpacing: "0.3em" },
        { opacity: 1, y: 0, letterSpacing: "0.22em", duration: 0.65 },
        0.1,
      )
      .fromTo(
        ".intro-department",
        { opacity: 0, y: 12 },
        { opacity: 0.92, y: 0, duration: 0.6 },
        0.26,
      )
      .fromTo(
        ".intro-theme-kicker",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.45 },
        0.34,
      )
      .fromTo(
        ".intro-event-title",
        { opacity: 0, y: 22, scale: 0.92 },
        { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: "power4.out" },
        0.42,
      )
      .fromTo(
        ".intro-crimson-flare",
        { opacity: 0, scaleX: 0 },
        { opacity: 1, scaleX: 1, duration: 0.55, ease: "power2.inOut" },
        0.72,
      )
      .fromTo(
        ".intro-tagline",
        { opacity: 0, y: 12, letterSpacing: "0.34em" },
        { opacity: 1, y: 0, letterSpacing: "0.26em", duration: 0.6 },
        0.86,
      );

    gsap.to(".intro-crimson-aura", {
      scale: 1.06,
      opacity: 0.88,
      duration: 1.5,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: 0.8,
    });
  }, root);

  return () => ctx.revert();
}

export function playIntroExitTransition(root: HTMLElement | null, onDone: () => void): () => void {
  if (!root || isReducedMotionPreferred()) {
    onDone();
    return () => {};
  }

  const curtain = root.querySelector<HTMLElement>(".intro-bridge-curtain");
  if (!curtain) {
    onDone();
    return () => {};
  }

  const { gsap } = ensureGsapRegistered();
  const tween = gsap.fromTo(
    curtain,
    { opacity: 0 },
    {
      opacity: 1,
      duration: 0.45,
      ease: "power2.inOut",
      onComplete: onDone,
    },
  );

  return () => {
    tween.kill();
  };
}

export function mountVaultOpeningSequence(
  root: HTMLElement | null,
  onStageChange: (label: string) => void,
  onComplete: () => void,
): () => void {
  if (!root || isReducedMotionPreferred()) {
    const id = window.setTimeout(onComplete, 0);
    return () => window.clearTimeout(id);
  }

  const { gsap } = ensureGsapRegistered();
  const isCompact = window.innerWidth <= 640;
  let finished = false;

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onComplete: () => {
        if (finished) return;
        finished = true;
        onComplete();
      },
    });

    onStageChange("ENGAGING CHAMBER RINGS");

    tl.fromTo(
      ".vault-door-assembly",
      { scale: 0.92, opacity: 0.72 },
      { scale: 1, opacity: 1, duration: 0.55, ease: "power3.out" },
      0,
    )
      .to(".vault-ring-outer", { rotation: 54, duration: 1.45, ease: "power2.inOut" }, 0.08)
      .to(".vault-ring-inner", { rotation: -76, duration: 1.45, ease: "power2.inOut" }, 0.08)
      .to(".vault-spoke-wheel", { rotation: 240, duration: 1.35, ease: "power3.inOut" }, 0.35)
      .to(
        ".vault-crimson-halo",
        { scale: 1.2, opacity: 0.92, duration: 1.1, ease: "power2.out" },
        0.55,
      )
      .call(() => onStageChange("RETRACTING BOLTS // OPENING"), [], 1.35)
      .to(".vault-lug-bolt", { scale: 0.68, opacity: 0.35, duration: 0.42, stagger: 0.03 }, 1.35)
      .call(() => onStageChange("CHAMBER UNLOCKED // ENTERING"), [], 2.35)
      .to(
        ".vault-door-assembly",
        isCompact
          ? { scale: 0.84, opacity: 0, duration: 1.05, ease: "power3.in" }
          : {
              rotationY: -98,
              x: -90,
              scale: 0.94,
              opacity: 0,
              transformOrigin: "left center",
              duration: 1.1,
              ease: "power3.in",
            },
        2.5,
      )
      .to(".vault-stage-caption", { opacity: 0, duration: 0.45, ease: "power2.in" }, 3.45);
  }, root);

  return () => {
    finished = true;
    ctx.revert();
  };
}

export function mountVaultStageTransition(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const ctx = gsap.context(() => {
    gsap.fromTo(
      ".vault-step-panel",
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.28, ease: "power2.out", clearProps: "transform" },
    );
  }, root);

  return () => ctx.revert();
}

export function mountVaultEntranceAnimation(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const ctx = gsap.context(() => {
    gsap.fromTo(
      ".vault-workspace-shell",
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, ease: "power3.out" },
    );
  }, root);

  return () => ctx.revert();
}

export function animateVaultDoorUnlock(root: HTMLElement | null): void {
  if (!root || isReducedMotionPreferred()) return;
  const { gsap } = ensureGsapRegistered();
  const wheel = root.querySelector<HTMLElement>(".vault-spoke-wheel");
  if (wheel) {
    gsap.fromTo(wheel, { rotation: 0 }, { rotation: 180, duration: 0.45, ease: "power2.inOut" });
  }
}

export function mountPassRevealAnimation(root: HTMLElement | null): () => void {
  if (!root || isReducedMotionPreferred()) return () => {};
  const { gsap } = ensureGsapRegistered();

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(
      ".pass-card",
      { scale: 0.96, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.7 },
    ).fromTo(".pass-body > div", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55 }, 0.25);
  }, root);

  return () => ctx.revert();
}
