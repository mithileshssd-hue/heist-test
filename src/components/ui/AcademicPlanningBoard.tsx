import { useEffect, useMemo, useRef, useState } from "react";
import { attachPointerParallax } from "../../animations/timelines";
import {
  canonicalOperations,
  eventScheduleConfig,
  introTitleConfig,
  planningRoomEvents,
} from "../../data/heist";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import type { CharacterPoseState } from "../../types/heist";
import Button from "./Button";
import CharacterSlot from "./CharacterSlot";
import Eyebrow from "./Eyebrow";
import Icon from "./Icon";

interface AcademicPlanningBoardProps {
  onOpenEvent?: (eventId: string) => void;
  onRegisterEvent?: (eventName: string) => void;
}

const NODE_COORDS: Array<{ x: number; y: number }> = [
  { x: 18, y: 24 },
  { x: 82, y: 24 },
  { x: 50, y: 50 },
  { x: 18, y: 78 },
  { x: 82, y: 78 },
];

const GESTURE_STATES: Array<{
  pose: CharacterPoseState;
  clip: "academic_start" | "academic_action" | "academic_resolve";
  label: string;
}> = [
  { pose: "start", clip: "academic_start", label: "01 Brief" },
  { pose: "action", clip: "academic_action", label: "02 Present" },
  { pose: "resolve", clip: "academic_resolve", label: "03 Conclude" },
];

export default function AcademicPlanningBoard({
  onOpenEvent,
  onRegisterEvent,
}: AcademicPlanningBoardProps) {
  const reducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>(planningRoomEvents[0]?.id ?? "paperspark");
  const [poseState, setPoseState] = useState<CharacterPoseState>("action");

  const boardRef = useRef<HTMLDivElement | null>(null);
  const performerStageRef = useRef<HTMLDivElement | null>(null);
  const schematicRef = useRef<HTMLDivElement | null>(null);

  const selectedIndex = Math.max(
    0,
    planningRoomEvents.findIndex((item) => item.id === selectedId),
  );
  const activeNode = planningRoomEvents[selectedIndex] ?? planningRoomEvents[0];
  const activeOp = useMemo(
    () => canonicalOperations.find((op) => op.id === activeNode?.id) ?? canonicalOperations[0],
    [activeNode],
  );
  const activeGesture = GESTURE_STATES.find((g) => g.pose === poseState) ?? GESTURE_STATES[1];

  // Subtle camera-like desktop parallax over the planning room stage
  useEffect(() => {
    if (reducedMotion) return;
    return attachPointerParallax(boardRef.current, [
      { target: performerStageRef.current, xRange: 14, yRange: 9 },
      { target: schematicRef.current, xRange: -8, yRange: -6 },
    ]);
  }, [reducedMotion]);

  if (!activeNode) return null;

  return (
    <section
      id="planning-board"
      className="planning-board-section section reveal-section"
      aria-labelledby="planning-board-heading"
    >
      <div className="planning-board-header">
        <div>
          <Eyebrow>ACADEMIC PLANNING ROOM · {introTitleConfig.theme}</Eyebrow>
          <h2 id="planning-board-heading" className="display section-heading">
            COMMAND OVERVIEW. FIVE TRACKS.
          </h2>
        </div>
        <div className="planning-schedule-strip" aria-label="Festival schedule highlight">
          <span>
            DATE <b>{eventScheduleConfig.eventDateDisplay}</b>
          </span>
          <span>
            VENUE <b>{eventScheduleConfig.venueLine}</b>
          </span>
          <span>
            MODE <b>FIVE INTERACTIVE TRACKS</b>
          </span>
        </div>
      </div>

      <div ref={boardRef} className="planning-board-grid">
        {/* Left: Interactive Character Briefing Stage (Professor + Node Lead) */}
        <div className="planning-performer-panel">
          <div className="planning-performer-head">
            <span className="planning-badge-code">
              {activeNode.code} // {activeNode.performerName.toUpperCase()}
            </span>
            <span className="planning-badge-temp">AI CHARACTER REFERENCE PENDING</span>
          </div>

          <div ref={performerStageRef} className="planning-performer-stage">
            <CharacterSlot
              name={activeNode.performerName}
              purpose={reducedMotion ? "cutouts" : "motion/academic"}
              fallbackPurpose="cutouts"
              poseOrState={poseState}
              clipName={activeGesture.clip}
              roleLabel={activeNode.personaTitle}
              lazy
            />
          </div>

          <div className="planning-gesture-bar" role="group" aria-label="Character gesture state">
            {GESTURE_STATES.map((g) => (
              <button
                key={g.pose}
                type="button"
                className={poseState === g.pose ? "is-active" : ""}
                aria-pressed={poseState === g.pose}
                onClick={() => setPoseState(g.pose)}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Center/Right: Interactive Academic Board + Animated SVG Connections + Dossier */}
        <div className="planning-board-surface">
          <div
            ref={schematicRef}
            className="planning-schematic-map"
            aria-label="Five academic event nodes"
          >
            <svg
              className="planning-schematic-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Sequential chain connections */}
              {NODE_COORDS.slice(0, -1).map((pt, idx) => {
                const next = NODE_COORDS[idx + 1];
                const isLit = idx === selectedIndex || idx + 1 === selectedIndex;
                return (
                  <path
                    key={`chain-${idx}`}
                    d={`M ${pt.x} ${pt.y} L ${next.x} ${next.y}`}
                    className={`planning-board-edge${isLit ? " is-active" : ""}`}
                  />
                );
              })}
              {/* Hub spoke lines to center node */}
              {NODE_COORDS.map((pt, idx) => {
                if (idx === 2) return null;
                const isSelected = idx === selectedIndex;
                return (
                  <path
                    key={`hub-${idx}`}
                    d={`M 50 50 Q ${(pt.x + 50) / 2} ${pt.y}, ${pt.x} ${pt.y}`}
                    className={`planning-board-edge${isSelected ? " is-active" : ""}`}
                  />
                );
              })}
            </svg>

            {planningRoomEvents.map((node, idx) => {
              const coord = NODE_COORDS[idx] ?? { x: 50, y: 50 };
              const isSelected = node.id === activeNode.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`planning-board-node${isSelected ? " is-selected" : ""}`}
                  style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedId(node.id);
                    setPoseState("action");
                  }}
                >
                  <span className="planning-node-dot" aria-hidden="true" />
                  <small>{node.code}</small>
                  <strong>{node.eventTitle}</strong>
                  <em>{node.performerName}</em>
                </button>
              );
            })}
          </div>

          <div className="planning-board-dossier" data-active-node={activeNode.id}>
            <div className="planning-dossier-meta">
              <span>
                {activeNode.code} · {activeOp?.type?.toUpperCase() ?? "ACADEMIC"} TRACK
              </span>
              <span>{activeOp?.scheduleAndVenue ?? "DATE & VENUE TBA"}</span>
            </div>
            <h3 className="display planning-dossier-heading">{activeNode.eventTitle}</h3>
            <p className="planning-dossier-desc">{activeNode.briefing}</p>
            <p className="planning-dossier-character">
              <strong>{activeNode.performerName}</strong> ({activeNode.personaTitle}):{" "}
              {activeOp?.characterIntro ?? activeNode.discipline}
            </p>
            <div className="planning-dossier-cta">
              <Button
                onClick={() => {
                  if (onOpenEvent) onOpenEvent(activeNode.id);
                }}
              >
                <span>Open Event Details</span>
                <Icon name="arrow" />
              </Button>
              {onRegisterEvent && (
                <Button tone="outline" onClick={() => onRegisterEvent(activeNode.eventTitle)}>
                  <span>Register Track</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
