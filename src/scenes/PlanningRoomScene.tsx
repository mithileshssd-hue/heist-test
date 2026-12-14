import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  createPlanningMasterTimeline,
  type PlanningTimelineController,
} from "../animations/timelines";
import CharacterSlot, { CharacterPlaceholder } from "../components/ui/CharacterSlot";
import Icon from "../components/ui/Icon";
import { BRAND_CONFIG } from "../config/brand";
import {
  canonicalOperations,
  eventScheduleConfig,
  introTitleConfig,
  planningRoomEvents,
  type IntroTitleConfig,
  type PlanningEventCardConfig,
} from "../data/heist";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { resolveCharacterAsset } from "../services/characterAssets";

interface PlanningRoomSceneProps {
  onComplete: () => void;
  onOpenEvent?: (eventId: string) => void;
  eventsConfig?: PlanningEventCardConfig[];
  titleConfig?: IntroTitleConfig;
}

interface ConnectionSegment {
  id: string;
  d: string;
  cardId: string;
}

export default function PlanningRoomScene({
  onComplete,
  onOpenEvent,
  eventsConfig = planningRoomEvents,
  titleConfig = introTitleConfig,
}: PlanningRoomSceneProps) {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<"loading" | "cards" | "connecting" | "ready">(
    reducedMotion ? "ready" : "loading",
  );
  const [revealedCount, setRevealedCount] = useState(reducedMotion ? eventsConfig.length : 0);
  const [activeCardId, setActiveCardId] = useState<string>(eventsConfig[0]?.id ?? "");
  const [ready, setReady] = useState(reducedMotion);
  const [authorizedMap, setAuthorizedMap] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [connections, setConnections] = useState<ConnectionSegment[]>([]);
  const [stageSize, setStageSize] = useState({ width: 1200, height: 640 });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const consoleRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const controllerRef = useRef<PlanningTimelineController | null>(null);
  const completedRef = useRef(false);

  // Resolve any manifest-approved character portraits; otherwise use promotional performer portraits
  useEffect(() => {
    let active = true;
    Promise.all(
      eventsConfig.map(async (item) => {
        const resolved = await resolveCharacterAsset(
          item.characterId,
          "portraits",
          "neutral",
          "front",
        );
        return {
          id: item.id,
          src:
            resolved.authorized && resolved.permissionStatus === "approved" && resolved.resolvedSrc
              ? resolved.resolvedSrc
              : null,
        };
      }),
    ).then((items) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const entry of items) {
        if (entry.src) next[entry.id] = entry.src;
      }
      setAuthorizedMap(next);
    });
    return () => {
      active = false;
    };
  }, [eventsConfig]);

  // Compute responsive SVG connecting paths dynamically from actual card and console coordinates
  const recomputeConnections = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    if (stageRect.width < 10 || stageRect.height < 10) return;

    const getCenter = (el: HTMLElement | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - stageRect.left + r.width / 2,
        y: r.top - stageRect.top + r.height / 2,
      };
    };

    const centers = eventsConfig.map((item) => ({
      id: item.id,
      point: getCenter(cardRefs.current[item.id] ?? null),
    }));
    const consoleCenter = getCenter(consoleRef.current);

    const nextSegments: ConnectionSegment[] = [];

    // Sequential chain connecting the 5 academic event cards
    for (let i = 0; i < centers.length - 1; i++) {
      const a = centers[i];
      const b = centers[i + 1];
      if (!a.point || !b.point) continue;
      const midX = (a.point.x + b.point.x) / 2;
      const midY = (a.point.y + b.point.y) / 2;
      nextSegments.push({
        id: `chain-${a.id}-${b.id}`,
        cardId: b.id,
        d: `M ${a.point.x.toFixed(1)} ${a.point.y.toFixed(1)} Q ${midX.toFixed(1)} ${(midY - 14).toFixed(1)} ${b.point.x.toFixed(1)} ${b.point.y.toFixed(1)}`,
      });
    }

    // Command hub links on tablet/desktop (> 640px)
    if (stageRect.width > 640 && consoleCenter) {
      for (const entry of centers) {
        if (!entry.point) continue;
        nextSegments.push({
          id: `hub-${entry.id}`,
          cardId: entry.id,
          d: `M ${consoleCenter.x.toFixed(1)} ${consoleCenter.y.toFixed(1)} L ${entry.point.x.toFixed(1)} ${entry.point.y.toFixed(1)}`,
        });
      }
    }

    setStageSize({
      width: Math.round(stageRect.width),
      height: Math.round(stageRect.height),
    });
    setConnections(nextSegments);
  }, [eventsConfig]);

  useLayoutEffect(() => {
    recomputeConnections();
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", recomputeConnections, { passive: true });
      return () => window.removeEventListener("resize", recomputeConnections);
    }

    const observer = new ResizeObserver(() => {
      recomputeConnections();
    });
    observer.observe(stageEl);
    window.addEventListener("resize", recomputeConnections, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", recomputeConnections);
    };
  }, [recomputeConnections]);

  // Mount GSAP planning sequence timeline
  useEffect(() => {
    recomputeConnections();
    const ctrl = createPlanningMasterTimeline(rootRef.current, {
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onCardReveal: (index) => {
        setRevealedCount((prev) => Math.max(prev, index + 1));
        const revealed = eventsConfig[index];
        if (revealed) setActiveCardId(revealed.id);
      },
      onReady: () => {
        setRevealedCount(eventsConfig.length);
        setPhase("ready");
        setReady(true);
      },
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.cleanup();
      controllerRef.current = null;
    };
  }, [eventsConfig, recomputeConnections]);

  const handleExitToHomepage = useCallback(
    (immediate = false) => {
      if (completedRef.current) return;
      completedRef.current = true;
      if (immediate || reducedMotion || !controllerRef.current) {
        onComplete();
        return;
      }
      controllerRef.current.exitToHomepage(() => onComplete());
    },
    [onComplete, reducedMotion],
  );

  // Escape key immediately skips to homepage
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        handleExitToHomepage(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleExitToHomepage]);

  const activeEvent = eventsConfig.find((item) => item.id === activeCardId) ?? eventsConfig[0];

  const statusHeadline = ready ? "THE PLAN IS READY" : `${titleConfig.theme} // PLAN LOADING`;
  const progressPercent = ready
    ? 100
    : Math.max(12, Math.round((revealedCount / Math.max(eventsConfig.length, 1)) * 90));

  return (
    <section
      ref={rootRef}
      className="planning-room"
      data-planning-phase={phase}
      data-planning-ready={ready ? "true" : "false"}
      data-revealed-cards={revealedCount}
      aria-label={`${titleConfig.eventTitle} academic planning room`}
    >
      <div className="planning-backdrop" aria-hidden="true" />
      <div className="planning-blueprint-grid" aria-hidden="true" />
      <div className="planning-spotlight" aria-hidden="true" />
      <div className="planning-particles" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      <header className="planning-topbar">
        <div className="planning-brand-lockup">
          <span className="planning-brand-badge display">{titleConfig.eventTitle}</span>
          <div className="planning-brand-meta">
            <span>{titleConfig.theme} · OPERATION BRIEFING</span>
            <small>{BRAND_CONFIG.institutionShort} // CSE · PHASE 04</small>
          </div>
        </div>

        <button
          type="button"
          className="intro-control-btn planning-skip-btn"
          onClick={() => handleExitToHomepage(true)}
          aria-label="Skip planning room and go to homepage"
        >
          <span>Skip</span>
          <Icon name="arrow" />
        </button>
      </header>

      <div ref={stageRef} className="planning-stage">
        <svg
          className="planning-network-svg"
          viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {connections.map((segment) => (
            <path
              key={segment.id}
              d={segment.d}
              className={`planning-thread-path${segment.cardId === activeCardId ? " is-highlighted" : ""}`}
            />
          ))}
        </svg>

        <div ref={consoleRef} className="planning-console" role="status" aria-live="polite">
          <div className="planning-console-scanline" aria-hidden="true" />
          <div className="planning-console-top">
            <span className={`planning-led${ready ? " is-ready" : ""}`} aria-hidden="true" />
            <span className="planning-console-kicker">
              {ready ? "COMMAND LINK SYNCHRONIZED" : "DIGITAL TACTICAL MATRIX"}
            </span>
            <span className="planning-console-counter">
              0{revealedCount}/0{eventsConfig.length}
            </span>
          </div>

          <h1 className="planning-console-headline display">{statusHeadline}</h1>

          <div
            className="planning-console-meter"
            role="progressbar"
            aria-label="Planning room initialization progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <span style={{ transform: `scaleX(${progressPercent / 100})` }} />
          </div>

          {activeEvent && (
            <div className="planning-console-dossier" data-active-event={activeEvent.id}>
              <div className="planning-console-live-row">
                <div className="planning-console-stage-thumb">
                  <CharacterSlot
                    name={activeEvent.performerName}
                    purpose={reducedMotion ? "portraits" : "motion/academic"}
                    fallbackPurpose="portraits"
                    clipName="academic_action"
                  />
                </div>
                <div className="planning-console-stage-info">
                  <div className="planning-dossier-head">
                    <span>
                      {activeEvent.code} // {activeEvent.performerName.toUpperCase()}
                    </span>
                    <small>{activeEvent.statusNote}</small>
                  </div>
                  <div className="planning-dossier-title display">{activeEvent.eventTitle}</div>
                  <p className="planning-dossier-copy">{activeEvent.briefing}</p>
                  <div className="planning-dossier-schedule">
                    {canonicalOperations.find((op) => op.id === activeEvent.id)?.scheduleAndVenue ??
                      eventScheduleConfig.venueLine}
                  </div>
                </div>
              </div>
            </div>
          )}

          {ready && (
            <div className="planning-console-actions">
              <button
                type="button"
                className="btn btn-primary planning-explore-btn"
                onClick={() => handleExitToHomepage(false)}
              >
                <span>Explore Events</span>
                <Icon name="arrow" />
              </button>
              {onOpenEvent && activeEvent && (
                <button
                  type="button"
                  className="btn btn-outline planning-detail-btn"
                  onClick={() => onOpenEvent(activeEvent.id)}
                >
                  <span>View {activeEvent.eventTitle}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="planning-cards-layer" role="list" aria-label="Academic event crew mapping">
          {eventsConfig.map((item, index) => {
            const isSelected = activeCardId === item.id;
            const authorizedSrc = authorizedMap[item.id] ?? null;
            const resolvedSrc = authorizedSrc ?? item.promotionalAssetSrc;
            const usePlaceholder = !resolvedSrc || Boolean(failedImages[item.id]);

            return (
              <button
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                type="button"
                role="listitem"
                className={`planning-card planning-card-${index}${isSelected ? " is-active" : ""}`}
                onClick={() => setActiveCardId(item.id)}
                onMouseEnter={() => {
                  if (ready) setActiveCardId(item.id);
                }}
                onFocus={() => setActiveCardId(item.id)}
                aria-pressed={isSelected}
                data-event-card={item.id}
                data-performer={item.characterId}
                data-asset-source={authorizedSrc ? "authorized" : "pending"}
              >
                <span className="planning-card-node" aria-hidden="true" />
                <div className="planning-card-portrait">
                  {!usePlaceholder && resolvedSrc ? (
                    <img
                      src={resolvedSrc}
                      alt={`${item.performerName}-inspired promotional preview for ${item.eventTitle}`}
                      loading="eager"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }))
                      }
                    />
                  ) : (
                    <CharacterPlaceholder name={item.performerName} roleLabel={item.personaTitle} />
                  )}
                  <div className="planning-card-rim" aria-hidden="true" />
                </div>

                <div className="planning-card-meta">
                  <div className="planning-card-code-row">
                    <span>{item.code}</span>
                    <small>{item.performerName}</small>
                  </div>
                  <div className="planning-card-event display">{item.eventTitle}</div>
                  <div className="planning-card-discipline">{item.discipline}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="planning-entry-veil" aria-hidden="true" />
      <div className="planning-exit-curtain" aria-hidden="true" />
    </section>
  );
}
