import { useEffect, useMemo, useRef, useState } from "react";
import { attachPointerParallax, mountMissionChapterAnimations } from "../animations/timelines";
import Button from "../components/ui/Button";
import CharacterSlot from "../components/ui/CharacterSlot";
import EnvironmentStage from "../components/ui/EnvironmentStage";
import EventDetailModal from "../components/ui/EventDetailModal";
import Eyebrow from "../components/ui/Eyebrow";
import SectionTitle from "../components/ui/SectionTitle";
import { characterEnvironmentMap, crew } from "../data/heist";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { getCrewChapters, getEventByName } from "../services/eventService";
import type { CharacterId, CharacterPoseState, EventItem, View } from "../types/heist";

interface MissionChaptersSectionProps {
  setView: (v: View) => void;
  onOpenEvent?: (eventId: string) => void;
  onRegisterEvent?: (eventName: string) => void;
  focus?: string;
}

const CHAPTER_STATES: CharacterPoseState[] = ["start", "action", "resolve"];

interface StagePropSpec {
  zoneLabel: string;
  items: [string, string, string];
}

const STAGE_PROPS: Record<CharacterId, StagePropSpec> = {
  professor: {
    zoneLabel: "SEMINAR STAGE // PROJECTOR SCREEN",
    items: ["SLIDE 01 // THESIS", "METHODOLOGY", "PANEL DEFENSE"],
  },
  tokyo: {
    zoneLabel: "COMPUTER LAB // WORKSTATION",
    items: ["ALGO // CONSTRAINTS", "TEST SUITE 01..03", "STDOUT VERIFIED"],
  },
  berlin: {
    zoneLabel: "QUIZ STAGE // SCOREBOARD",
    items: ["CS · AI · SYSTEMS", "BUZZER READY", "ROUND TIMING"],
  },
  rio: {
    zoneLabel: "SYSTEMS LAB // ARCHITECTURE",
    items: ["CLIENT → API", "PROTOTYPE BUILD", "LIVE DEPLOY"],
  },
  nairobi: {
    zoneLabel: "EXPO FLOOR // PROTOTYPE BOOTH",
    items: ["DEMO BENCH", "HARDWARE / SYSTEM", "VISITOR REVIEW"],
  },
};

export default function MissionChaptersSection({
  setView,
  onOpenEvent,
  onRegisterEvent,
  focus,
}: MissionChaptersSectionProps) {
  const chapters = useMemo(() => getCrewChapters(focus), [focus]);
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement | null>(null);
  const [activeStates, setActiveStates] = useState<Record<string, CharacterPoseState>>({});
  const [active3DId, setActive3DId] = useState<CharacterId | null>(null);
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);

  useEffect(() => {
    return mountMissionChapterAnimations(rootRef.current, (chapterIdx, stateIdx) => {
      const target = chapters[chapterIdx];
      const nextPose = CHAPTER_STATES[stateIdx];
      if (!target || !nextPose) return;
      setActiveStates((prev) =>
        prev[target.id] === nextPose ? prev : { ...prev, [target.id]: nextPose },
      );
    });
  }, [focus, chapters]);

  const handleRegister = (eventName: string) => {
    if (onRegisterEvent) {
      onRegisterEvent(eventName);
    } else {
      setView("register");
    }
  };

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const rootEl = rootRef.current;
    if (rootEl && !reducedMotion) {
      rootEl.querySelectorAll<HTMLElement>(".cinematic-mission").forEach((article) => {
        const charEl = article.querySelector<HTMLElement>(".mission-character");
        const blueprintEl = article.querySelector<HTMLElement>(".mission-blueprint");
        cleanups.push(
          attachPointerParallax(article, [
            { target: charEl, xRange: 14, yRange: 8 },
            { target: blueprintEl, xRange: -10, yRange: -6 },
          ]),
        );
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [focus, chapters, reducedMotion]);

  return (
    <section
      ref={rootRef}
      id="chapters"
      className={`mission-reel ${focus ? "focused-mission" : ""}`}
      aria-label="Character-led academic experiences"
    >
      {!focus && (
        <div className="mission-reel-head section">
          <SectionTitle
            eyebrow="FIVE CHAPTERS // ONE OPERATION"
            title="THE CREW TAKES THE FLOOR."
            copy="Five cinematic academic experiences, staged as scroll-driven chapters. Event assignments remain configurable until officially confirmed."
          />
          <nav className="mission-quick-nav" aria-label="Jump to character chapter">
            {chapters.map((member) => (
              <button
                key={`jump-${member.id}`}
                type="button"
                className="mission-jump-pill"
                onClick={() => {
                  const target = document.getElementById(`mission-${member.name.toLowerCase()}`);
                  target?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
                }}
              >
                <span>{member.code}</span>
                <b>{member.name}</b>
                <small>{member.event}</small>
              </button>
            ))}
          </nav>
        </div>
      )}
      {chapters.map((member, index) => {
        const currentPose: CharacterPoseState = reducedMotion
          ? "resolve"
          : (activeStates[member.id] ?? "resolve");
        const environmentId = characterEnvironmentMap[member.id];
        const eventData = getEventByName(member.event);
        const stageProp = STAGE_PROPS[member.id];
        const is3DActive = active3DId === member.id;
        const activeClip =
          currentPose === "start"
            ? "academic_start"
            : currentPose === "action"
              ? "academic_action"
              : "academic_resolve";

        return (
          <article
            className={`cinematic-mission mission-tone-${index} mission-stage-${member.id}`}
            id={`mission-${member.name.toLowerCase()}`}
            data-mission-state={currentPose}
            key={member.name}
          >
            <div className="mission-environment">
              <EnvironmentStage
                environmentId={environmentId}
                bgClassName="mission-env-img"
                showGround={false}
                showAtmosphere={false}
              />
              <div className="mission-light" />
              <div className="mission-blueprint" aria-hidden="true">
                <span>{member.action}</span>
                <div className="mission-stage-prop">
                  <small>{stageProp.zoneLabel}</small>
                  <ul>
                    {stageProp.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className="mission-character">
              <CharacterSlot
                name={member.name}
                featured
                purpose={reducedMotion ? "cutouts" : "motion/academic"}
                fallbackPurpose="cutouts"
                poseOrState={currentPose}
                clipName={activeClip}
                view="3q"
                roleLabel={member.role}
                lazy={!focus && index > 0}
                enable3D={is3DActive}
              />
              <div className="contact-shadow" />
            </div>
            <div className="mission-foreground" aria-hidden="true" />
            <div
              className="mission-sequence"
              aria-label={`${member.name} animation specification preview`}
            >
              {CHAPTER_STATES.map((state, stateIndex) => (
                <button
                  type="button"
                  key={state}
                  className={currentPose === state ? "is-active-state" : ""}
                  onClick={() => setActiveStates((prev) => ({ ...prev, [member.id]: state }))}
                  aria-pressed={currentPose === state}
                >
                  <span>0{stateIndex + 1}</span>
                  <b>{state.toUpperCase()}</b>
                </button>
              ))}
              {!reducedMotion && (
                <button
                  type="button"
                  className={`mission-3d-toggle${is3DActive ? " is-active-state" : ""}`}
                  onClick={() => setActive3DId((prev) => (prev === member.id ? null : member.id))}
                  aria-pressed={is3DActive}
                  title="Lazy-load interactive 3D CC0 performer preview (one character at a time)"
                >
                  <span>{is3DActive ? "ACTIVE" : "3D"}</span>
                  <b>{is3DActive ? "VIDEO PLATE" : "VIEW GLB"}</b>
                </button>
              )}
            </div>
            <div className="mission-copy">
              <Eyebrow>
                MISSION {member.code} // {member.environment} //{" "}
                {(eventData?.type ?? "Technical").toUpperCase()}
              </Eyebrow>
              <div className="display mission-name">{eventData?.name ?? member.event}</div>
              <blockquote>“{member.line}”</blockquote>
              <p>
                {eventData?.description ??
                  `${member.name} leads this configurable academic mission through a staged start, focused action and decisive final reveal.`}{" "}
                Official rules and timing remain configurable pending college confirmation.
              </p>
              <div className="meta-row mission-meta-grid">
                <span>
                  LEAD <b>{member.name}</b>
                </span>
                <span>
                  CATEGORY <b>{eventData?.type ?? "Technical"}</b>
                </span>
                <span>
                  TEAM <b>{eventData?.teamSize ?? "TBA"}</b>
                </span>
                <span>
                  FEE <b>{eventData?.fee ?? "TBA"}</b>
                </span>
                <span>
                  SCHEDULE <b>{eventData?.schedule ?? "SCHEDULE TBA"}</b>
                </span>
                <span>
                  VENUE <b>{eventData?.venue ?? "TBA"}</b>
                </span>
                <span>
                  ELIGIBILITY <b>{eventData?.eligibility ?? "TO BE ANNOUNCED"}</b>
                </span>
                <span>
                  RULES <b>{eventData?.rules ?? "TO BE ANNOUNCED"}</b>
                </span>
              </div>
              <div className="button-row">
                <Button
                  onClick={() => {
                    if (onOpenEvent && eventData) onOpenEvent(eventData.id);
                    else if (eventData) setDetailEvent(eventData);
                    else setView("events");
                  }}
                >
                  Explore Event
                </Button>
                <Button
                  tone="outline"
                  onClick={() => handleRegister(eventData?.name ?? member.event)}
                >
                  Register
                </Button>
                {focus && (
                  <Button tone="ghost" onClick={() => setView("events")}>
                    Back to Events
                  </Button>
                )}
              </div>
            </div>
            <div className="mission-index display">0{crew.indexOf(member) + 1}</div>
          </article>
        );
      })}
      <EventDetailModal
        event={detailEvent}
        onClose={() => setDetailEvent(null)}
        onSelectForRegistration={handleRegister}
      />
    </section>
  );
}
