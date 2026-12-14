import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import campusImage from "../assets/cinematic-campus.webp";
import { animateHeroCharacterSelection, mountHomeAnimations } from "../animations/timelines";

import Button from "../components/ui/Button";
import CharacterSlot, { CharacterPlaceholder } from "../components/ui/CharacterSlot";
import EventDetailModal from "../components/ui/EventDetailModal";
import Eyebrow from "../components/ui/Eyebrow";
import Icon from "../components/ui/Icon";
import LiveCountdown from "../components/ui/LiveCountdown";
import AboutOperationSection from "../components/ui/AboutOperationSection";
import EventsPage from "./EventsPage";
import SchedulePage from "./SchedulePage";
import ContactPage from "./ContactPage";<q></q>
import HeroPosterBackdrop from "../components/ui/HeroPosterBackdrop";
import MoneyRain from "../components/ui/MoneyRain";
import GoldenEdgeLights from "../components/ui/GoldenEdgeLights";
import "../styles/money-rain.css";
import SectionTitle from "../components/ui/SectionTitle";
import { BRAND_CONFIG } from "../config/brand";
import { TEMPORARY_INTRO_MEDIA } from "../config/temporaryPreviewAssets";
import {
  canonicalOperations,
  eventScheduleConfig,
  events,
  faqItems,
  introTitleConfig,
  timelinePhases,
} from "../data/heist";
import { useReducedMotion } from "../hooks/useReducedMotion";
import MissionChaptersSection from "../scenes/MissionChaptersSection";
import { resolveCharacterAsset } from "../services/characterAssets";
import { useHeroPosterSlots } from "../services/heroPosterAssets";
import { soundEngine } from "../services/soundEngine";
import type { CharacterId, EventItem, EventType, View } from "../types/heist";

const TICKER_ITEMS = [
  {
    label: eventScheduleConfig.eventDateDisplay.toUpperCase(),
    detail: eventScheduleConfig.isDateConfirmed ? "DATE CONFIRMED" : "OFFICIAL DATE PENDING",
  },
  { label: `${BRAND_CONFIG.institutionShort} COIMBATORE`, detail: "HOST INSTITUTION" },
  { label: "DEPT. OF CSE", detail: "SYMPOSIUM DESK" },
  {
    label: "05 CURATED EVENTS",
    detail: "PAPERSPARK · PIXEL PERFECT · TECH TITANS · INNOVATEX · TREASUREBYTE",
  },
  { label: "PROFESSOR", detail: "PAPERSPARK" },
  { label: "TOKYO", detail: "PIXEL PERFECT" },
  { label: "BERLIN", detail: "TECH TITANS" },
  { label: "RIO", detail: "INNOVATEX" },
  { label: "NAIROBI", detail: "TREASUREBYTE" },
] as const;

const PROTOCOL_STEPS = [
  {
    num: "01",
    title: "Explore Operations",
    copy: "Review the five crew-led technical and logic challenges, rules status, and team formats.",
  },
  {
    num: "02",
    title: "Enter the Vault",
    copy: "Unlock the registration chamber with your student details and select one or more events.",
  },
  {
    num: "03",
    title: "Verify Fee Status",
    copy: "Transparent fee summary gates live checkout whenever official KPRIET fees are still TBA.",
  },
  {
    num: "04",
    title: "Track Your Portal",
    copy: "Inspect your registration summary, demo pass preview, and updates from the participant portal.",
  },
] as const;

export default function HomePage({
  setView,
  onOpenEvent,
  onRegisterEvent,
  onReplayIntro,
}: {
  setView: (v: View) => void;
  onOpenEvent?: (eventId: string) => void;
  onRegisterEvent?: (eventName: string) => void;
  onReplayIntro?: () => void;
}) {
  const pageRef = useRef<HTMLElement | null>(null);
  const vaultTimerRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const posterSlots = useHeroPosterSlots();
  const [authorizedPortraits, setAuthorizedPortraits] = useState<Record<string, string>>({});
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [trackFilter, setTrackFilter] = useState<"All" | EventType>("All");
  const [vaultTransitioning, setVaultTransitioning] = useState(false);
  const [selectedHeroCharacter, setSelectedHeroCharacter] = useState<CharacterId>("professor");

  const visibleShowcaseOps = useMemo(
    () =>
      trackFilter === "All"
        ? canonicalOperations
        : canonicalOperations.filter((op) => op.type === trackFilter),
    [trackFilter],
  );

  useEffect(() => {
    return () => {
      if (vaultTimerRef.current) window.clearTimeout(vaultTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return mountHomeAnimations(pageRef.current);
  }, []);

  useEffect(() => {
    return animateHeroCharacterSelection(pageRef.current, selectedHeroCharacter);
  }, [selectedHeroCharacter]);

  // Resolve any manifest-approved character portraits; otherwise display promotional performer assets
  useEffect(() => {
    let active = true;
    Promise.all(
      canonicalOperations.map(async (op) => {
        const resolved = await resolveCharacterAsset(
          op.characterId,
          "portraits",
          "neutral",
          "front",
        );
        return {
          id: op.id,
          src:
            resolved.authorized && resolved.permissionStatus === "approved" && resolved.resolvedSrc
              ? resolved.resolvedSrc
              : null,
        };
      }),
    ).then((entries) => {
      if (!active) return;
      const map: Record<string, string> = {};
      for (const entry of entries) {
        if (entry.src) map[entry.id] = entry.src;
      }
      setAuthorizedPortraits(map);
    });
    return () => {
      active = false;
    };
  }, []);

  const launchVaultTransition = useCallback(
    (onDone: () => void) => {
      if (reducedMotion) {
        onDone();
        return;
      }
      if (soundEngine.isEnabled()) {
        soundEngine.playBeatCue("transition");
      }
      setVaultTransitioning(true);
      vaultTimerRef.current = window.setTimeout(() => {
        setVaultTransitioning(false);
        onDone();
      }, 360);
    },
    [reducedMotion],
  );

  const handleRegister = (eventName: string) => {
    launchVaultTransition(() => {
      if (onRegisterEvent) {
        onRegisterEvent(eventName);
      } else {
        setView("register");
      }
    });
  };

  const scrollToEvents = () => {
    const target = document.getElementById("events");
    target?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const isLongTitle = introTitleConfig.eventTitle.length > 8;
  const brandMonogram = BRAND_CONFIG.shortCode;

  return (
    <main ref={pageRef} className="home-main">
      <GoldenEdgeLights />
      {/* 1. Full-Screen Cinematic Movie-Poster Hero */}
      <section
        id="hero"
        className="hero hero-cinematic"
        aria-label={`${introTitleConfig.eventTitle} hero`}
      >
        <HeroPosterBackdrop slots={posterSlots} selectedCharacter={selectedHeroCharacter} />
        <MoneyRain />

        <div className="hero-particles" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>

        <div className="hero-venue-banner" role="region" aria-label="Command venue">
          <div className="hero-venue-banner-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
          </div>
          <div className="hero-venue-banner-copy">
            <span className="hero-venue-banner-label">COMMAND VENUE</span>
            <strong>KPR Institute of Engineering and Technology, Coimbatore</strong>
          </div>
        </div>

        <div className="hero-overlay">

          <div className="hero-title-group">
            <div className="hero-theme-row">
              <span className="hero-theme-line" aria-hidden="true" />
              <div className="hero-theme-kicker">{introTitleConfig.theme}</div>
              <span className="hero-theme-line hero-theme-line--right" aria-hidden="true" />
            </div>
            <h1 className={`display hero-title${isLongTitle ? " is-long-title" : ""}`}>
              <span className="hero-title-penta">PENTA</span>
              <span className="hero-title-fest">FEST</span>
              <span className="hero-title-year">&rsquo;27</span>
            </h1>

            <div className="hero-rule">
              <p>
                <span className="hero-rule-white">FIVE EVENTS.</span>{" "}
                <span className="hero-rule-gold">ONE VISION.</span>
              </p>
            </div>
          </div>

          {/* Transparent Glass Date Panel */}
          <div className="hero-glass-grid hero-date-panel" role="region" aria-label="Symposium date">
            <div className="hero-glass-card">
              <div className="hero-glass-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="17" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div>
                <span className="hero-glass-kicker">MARK THE DATE</span>
                <strong className="hero-glass-value">{eventScheduleConfig.eventDateDisplay}</strong>
                <small className="hero-glass-sub">Schedule &amp; Slots TBA</small>
              </div>
            </div>
          </div>

          <div className="hero-actions">
            <Button onClick={() => document.getElementById("mission")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" })} className="hero-cta-primary">
              <span>Explore Events</span>
              <Icon name="arrow" />
            </Button>
            <Button
              tone="outline"
              onClick={() => launchVaultTransition(() => setView("register"))}
              className="hero-cta-secondary"
            >
              <span>Register Now</span>
            </Button>
          </div>
        </div>

        {/* Animated Bottom Information Ticker */}
        <div className="hero-ticker" role="region" aria-label="Symposium highlights ticker">
          <div className="hero-ticker-track">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <span className="hero-ticker-item" key={`${item.label}-${idx}`}>
                <b aria-hidden="true" />
                <strong>{item.label}</strong>
                <span>{item.detail}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Live Countdown (Asia/Kolkata) */}
      <LiveCountdown />

      

      {/* 3. About the Symposium */}
      <AboutOperationSection />

      <div id="mission">
        <EventsPage onOpenEvent={(id) => onOpenEvent?.(id)} onSelectForRegistration={handleRegister} />
      </div>

      <div id="schedule">
        <SchedulePage onOpenEvent={(id) => onOpenEvent?.(id)} />
      </div>

      <div id="contact">
        <ContactPage />
      </div>
    </main>
  );
}
