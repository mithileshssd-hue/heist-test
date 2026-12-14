import { useEffect, useRef, useState } from "react";
import { mountEventsExplorerAnimations } from "../animations/timelines";
import Eyebrow from "../components/ui/Eyebrow";
import Icon from "../components/ui/Icon";
import { canonicalOperations, eventScheduleConfig, introTitleConfig } from "../data/heist";
import "../styles/events-explorer.css";

const EVENT_CARD_ARTWORK: Record<string, string> = {
  paperspark: "/assets/events/paperspark.png",
  "pixel-perfect": "/assets/events/pixel-perfect.png",
  "tech-titans": "/assets/events/tech-titans.png",
  innovatex: "/assets/events/innovatex.png",
  treasurebyte: "/assets/events/treasurebyte.png",
};

interface EventsPageProps {
  onOpenEvent: (eventId: string) => void;
  onSelectForRegistration: (eventName: string) => void;
}

export default function EventsPage({ onOpenEvent, onSelectForRegistration }: EventsPageProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return mountEventsExplorerAnimations(rootRef.current);
  }, []);

  return (
    <main ref={rootRef} className="inner-page events-page">
      <section className="explorer-hero">
        <div className="explorer-hero-smoke" aria-hidden="true" />
        <div className="explorer-hero-notes" aria-hidden="true">
          <img
            src="/assets/reference-preview/money-note-sprite.png"
            alt=""
            className="explorer-hero-note"
            style={{ left: "42%", animationDelay: "-1.2s" }}
          />
          <img
            src="/assets/reference-preview/money-note-sprite.png"
            alt=""
            className="explorer-hero-note"
            style={{ left: "78%", animationDelay: "-5.1s" }}
          />
        </div>

        <div className="explorer-hero-copy">
          <Eyebrow>
            {introTitleConfig.eventTitle} // EVENT EXPLORER ·{" "}
            {eventScheduleConfig.eventDateDisplay.toUpperCase()}
          </Eyebrow>
          <h1 className="display explorer-hero-title">
            <span>CHOOSE YOUR</span>
            <strong>OPERATION.</strong>
          </h1>
          <div className="explorer-hero-rule" aria-hidden="true" />
          <p>
            Inspect the five synchronized crew operations for {introTitleConfig.eventTitle}. Official
            fees, rules, schedules, and prizes remain marked TBA until confirmed.
          </p>
        </div>

        <div className="explorer-hero-visual" aria-hidden="true">
          <img
            src="/assets/reference-preview/professor-transparent.png"
            alt=""
            className="explorer-hero-performer"
          />
        </div>
      </section>

      <section className="explorer-grid-wrap" aria-label="Synchronized events catalog">
        <div className="explorer-grid">
          {canonicalOperations.map((op, index) => {
            const artworkSrc = EVENT_CARD_ARTWORK[op.id] ?? op.promotionalAssetSrc;
            return (
              <article
                className="explorer-card"
                key={op.id}
                data-explorer-event={op.id}
              >
                <div className="explorer-card-head">
                  <span className="explorer-code">{op.code}</span>
                  <span className="explorer-type">
                    0{index + 1} · {op.type.toUpperCase()}
                  </span>
                </div>

                <div className="explorer-artwork">
                  <img
                    src={artworkSrc}
                    alt={`${op.eventTitle} artwork`}
                    width={640}
                    height={360}
                    loading="eager"
                    decoding="async"
                  />
                </div>

                <div className="explorer-card-body">
                  <div className="explorer-persona">
                    {op.performerName} · {op.personaTitle}
                  </div>
                  <h2 className="display explorer-title">{op.eventTitle}</h2>
                  <p className="explorer-briefing">{op.briefing}</p>

                  <div className="explorer-divider" aria-hidden="true" />

                  <div className="explorer-meta-grid">
                    <div>
                      <span>DISCIPLINE</span>
                      <strong>{op.discipline}</strong>
                    </div>
                    <div>
                      <span>FEE</span>
                      <strong>TBA</strong>
                    </div>
                    <div>
                      <span>TEAM</span>
                      <strong>TBA</strong>
                    </div>
                  </div>

                  <div className="explorer-card-actions">
                    <button
                      type="button"
                      className="btn-view-event"
                      onClick={() => onOpenEvent(op.id)}
                    >
                      <span>VIEW EVENT</span>
                      <Icon name="arrow" />
                    </button>
                    <button
                      type="button"
                      className="btn-register-event"
                      onClick={() => onSelectForRegistration(op.eventTitle)}
                    >
                      <span>REGISTER</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
