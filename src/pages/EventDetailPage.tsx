import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Icon from "../components/ui/Icon";
import { CharacterPlaceholder } from "../components/ui/CharacterSlot";
import { canonicalOperations, eventScheduleConfig, introTitleConfig } from "../data/heist";
import "../styles/event-detail-gold.css";
import PapersParkDetailPage from "../components/events/PapersParkDetailPage";
import EventOperationDetailPage, {
  OPERATION_DETAIL_CONFIGS,
} from "../components/events/EventOperationDetailPage";

interface EventDetailPageProps {
  eventId: string | null;
  onNavigateEvent: (eventId: string) => void;
  onBackToEvents: () => void;
  onRegisterEvent: (eventName: string) => void;
  setView: (v: "home" | "about" | "events" | "event" | "register" | "pass" | "participant" | "admin") => void;
}

type TabId = "overview" | "rules" | "evaluation" | "timeline" | "registration";

const EVENT_CHARACTER_SPRITE: Record<string, string | null> = {
  paperspark: "/assets/reference-preview/professor-transparent.png",
  "pixel-perfect": "/assets/reference-preview/tokyo.jpg",
  "tech-titans": "/assets/reference-preview/berlin.jpg",
  innovatex: null, // Rio portrait missing — never substitute Denver
  treasurebyte: "/assets/reference-preview/nairobi.jpg",
};

const EVENT_SUBTITLE: Record<string, string> = {
  paperspark: "PAPER PRESENTATION",
  "pixel-perfect": "POSTER PRESENTATION",
  "tech-titans": "TECHNICAL QUIZ",
  innovatex: "PROJECT PROTOTYPE",
  treasurebyte: "CODE & SOLVE",
};

export default function EventDetailPage({
  eventId,
  onRegisterEvent,
}: EventDetailPageProps) {
  const event = canonicalOperations.find((op) => op.id === eventId) ?? canonicalOperations[0];
  if (event?.id === "paperspark") {
    return <PapersParkDetailPage onRegisterEvent={onRegisterEvent} />;
  }
  const opConfig = event?.id ? OPERATION_DETAIL_CONFIGS[event.id] : undefined;
  if (opConfig) {
    return (
      <EventOperationDetailPage
        config={opConfig}
        registerEventName={event.eventTitle}
        onRegisterEvent={onRegisterEvent}
      />
    );
  }
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setActiveTab("overview");
  }, [event?.id]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(".edg-hero-center > *", {
        opacity: 0,
        y: 16,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
      });
    }, el);
    return () => ctx.revert();
  }, [event?.id]);

  if (!event) {
    return null;
  }

  const charSrc = EVENT_CHARACTER_SPRITE[event.id] ?? null;
  const eventTypeLabel = EVENT_SUBTITLE[event.id] ?? event.type.toUpperCase();

  return (
    <main ref={rootRef} className="event-detail-gold-page">
      <section className={`edg-hero edg-hero--${event.id}`}>
        <div className="edg-hero-left">
          <div className="edg-char-wrap">
            {charSrc ? (
              <img
                src={charSrc}
                alt={`${event.performerName} for ${event.eventTitle}`}
                className="edg-char-img"
              />
            ) : (
              <CharacterPlaceholder name={event.performerName} roleLabel={event.personaTitle} />
            )}
          </div>
          <div className="edg-nameplate">
            <strong className="display edg-nameplate-char">{event.performerName}</strong>
            <span className="edg-nameplate-persona">{event.personaTitle}</span>
          </div>
        </div>

        <div className="edg-hero-center">
          <div className="edg-fest-kicker">{introTitleConfig.eventTitle}</div>
          <div className="edg-date-badge">
            <span>{eventScheduleConfig.eventDateDisplay}</span>
          </div>
          <div className="edg-title-frame">
            <h1 className="display edg-event-title">{event.eventTitle}</h1>
          </div>
          <div className="edg-event-type">{eventTypeLabel}</div>
        </div>

        <div className="edg-hero-right">
          <div className="edg-info-panel">
            <div>
              <span>TEAM SIZE</span>
              <strong>TBA</strong>
            </div>
          </div>
          <div className="edg-info-panel">
            <div>
              <span>REGISTRATION FEE</span>
              <strong>TBA</strong>
            </div>
          </div>
        </div>
      </section>

      <div className="edg-tabs-wrap">
        <div className="edg-tabs" role="tablist" aria-label="Event information sections">
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "rules", label: "Rules & Guidelines" },
              { id: "evaluation", label: "Evaluation" },
              { id: "timeline", label: "Timeline" },
              { id: "registration", label: "Registration" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`edg-tab${activeTab === tab.id ? " is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="edg-content">
        {activeTab === "overview" && (
          <div className="edg-overview-grid">
            <div>
              <h2 className="edg-section-kicker">ABOUT THE EVENT</h2>
              <p className="edg-about-text">{event.briefing}</p>
            </div>
            <div>
              <h2 className="edg-section-kicker">EVENT DETAILS</h2>
              <div className="edg-details-row">
                <div className="edg-details-item">
                  <span>DATE</span>
                  <strong>{eventScheduleConfig.eventDateDisplay}</strong>
                </div>
                <div className="edg-details-item">
                  <span>TEAM SIZE</span>
                  <strong>TBA</strong>
                </div>
                <div className="edg-details-item">
                  <span>FEE</span>
                  <strong>TBA</strong>
                </div>
              </div>
            </div>
            <div className="edg-cta-stack">
              <button
                type="button"
                className="edg-btn-register"
                onClick={() => onRegisterEvent(event.eventTitle)}
              >
                <span>REGISTER FOR {event.eventTitle.toUpperCase()}</span>
                <Icon name="arrow" />
              </button>
              <button type="button" className="edg-btn-guidelines" disabled>
                <span>GUIDELINES COMING SOON</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === "rules" && (
          <div className="edg-panel-card">
            <h2 className="edg-section-kicker">RULES &amp; GUIDELINES</h2>
            <ul className="edg-list">
              <li>Eligibility: Open to college students (official criteria TBA).</li>
              <li>Team Requirements: Official team size and composition TBA.</li>
              <li>Submission &amp; Presentation Requirements: Official guidelines TBA.</li>
            </ul>
          </div>
        )}

        {activeTab === "evaluation" && (
          <div className="edg-panel-card">
            <h2 className="edg-section-kicker">EVALUATION CRITERIA</h2>
            <ul className="edg-list">
              <li>Technical Depth &amp; Originality: TBA</li>
              <li>Clarity &amp; Execution: TBA</li>
              <li>Jury Assessment: TBA</li>
            </ul>
          </div>
        )}

        {activeTab === "timeline" && (
          <div className="edg-panel-card">
            <h2 className="edg-section-kicker">EVENT TIMELINE</h2>
            <ul className="edg-list">
              <li>Symposium Date: {eventScheduleConfig.eventDateDisplay}</li>
              <li>Round Schedule &amp; Reporting Time: TBA</li>
              <li>Venue: KPR Institute of Engineering and Technology (Hall TBA)</li>
            </ul>
          </div>
        )}

        {activeTab === "registration" && (
          <div className="edg-panel-card">
            <h2 className="edg-section-kicker">REGISTRATION</h2>
            <p className="edg-about-text" style={{ marginBottom: 16 }}>
              Event: {event.eventTitle} · Fee: TBA · Team Size: TBA. Proceed to the registration
              vault to preselect this operation.
            </p>
            <button
              type="button"
              className="edg-btn-register"
              onClick={() => onRegisterEvent(event.eventTitle)}
            >
              <span>REGISTER NOW</span>
              <Icon name="arrow" />
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
