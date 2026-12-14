import { useCallback, useEffect, useState } from "react";
import { BRAND_CONFIG } from "../../config/brand";
import { introTitleConfig } from "../../data/heist";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { soundEngine } from "../../services/soundEngine";
import type { View } from "../../types/heist";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import "../../styles/navbar-crimson.css";

interface NavigationProps {
  view: View;
  setView: (v: View) => void;
  replay: () => void;
}

type NavEntry =
  | { kind: "view"; id: View; label: string }
  | { kind: "section"; sectionId: string; label: string };

const NAV_ENTRIES: NavEntry[] = [
  { kind: "section", sectionId: "hero", label: "Home" },
  { kind: "section", sectionId: "about", label: "About" },
  { kind: "section", sectionId: "mission", label: "Mission" },
  { kind: "section", sectionId: "schedule", label: "Schedule" },
  { kind: "section", sectionId: "contact", label: "Contact" },
];

export default function Navigation({ view, setView, replay }: NavigationProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.isEnabled());
  const [activeSection, setActiveSection] = useState<string>("hero");
  const reducedMotion = useReducedMotion();

  const toggleSound = useCallback(() => {
    const next = soundEngine.toggle();
    setSoundEnabled(next);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (view !== "home") return;
    const ids = ["hero", "about", "mission", "schedule", "contact"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0.1, 0.35] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [view]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const navigateToSection = useCallback(
    (sectionId: string) => {
      setOpen(false);
      if (view !== "home") {
        setView("home");
      }
      window.setTimeout(
        () => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({
              behavior: reducedMotion ? "auto" : "smooth",
              block: "start",
            });
          }
        },
        view !== "home" ? 80 : 0,
      );
    },
    [view, setView, reducedMotion],
  );

  return (
    <header className={`nav-header${scrolled ? " is-scrolled" : ""}`}>
      <nav className="nav" aria-label="Primary navigation">
        <button
          type="button"
          className="brand"
          onClick={() => {
            setOpen(false);
            setView("home");
          }}
        >
          <img src="/favicon.png" alt="" className="brand-emblem" width={30} height={30} />
          <span className="brand-text">
            <strong className="display">{introTitleConfig.eventTitle}</strong>
            <small>
              {introTitleConfig.theme} · {BRAND_CONFIG.institutionShort}
            </small>
          </span>
        </button>

        <div className={`nav-links ${open ? "open" : ""}`} id="primary-navigation">
          {NAV_ENTRIES.map((entry) => {
            if (entry.kind === "view") {
              const active =
                entry.id === "home"
                  ? view === "home" && (activeSection === "hero" || activeSection === "planning-board")
                  : view === entry.id || (entry.id === "events" && view === "event");
              return (
                <button
                  key={entry.label}
                  type="button"
                  className={active ? "active" : ""}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setOpen(false);
                    setView(entry.id);
                  }}
                >
                  {entry.label}
                </button>
              );
            }
            const sectionActive =
              view === "home" &&
              (activeSection === entry.sectionId ||
                (entry.sectionId === "about" && activeSection === "chapters"));
            return (
              <button
                key={entry.label}
                type="button"
                className={sectionActive ? "active" : ""}
                aria-current={sectionActive ? "location" : undefined}
                onClick={() => navigateToSection(entry.sectionId)}
              >
                {entry.label}
              </button>
            );
          })}

          <button
            type="button"
            className={`nav-sound-btn${soundEnabled ? " is-on" : ""}`}
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? "Mute ambient symposium audio" : "Enable ambient symposium audio"}
          >
            <Icon name="sound" />
            <span>{soundEnabled ? "Sound On" : "Sound Off"}</span>
          </button>

          <div className="nav-drawer-cta">
            <Button
              tone="outline"
              onClick={() => {
                setOpen(false);
                setView("login");
              }}
            >
              <span>Login</span>
            </Button>
            <Button
              onClick={() => {
                setOpen(false);
                setView("register");
              }}
            >
              <span>Register Now</span>
              <Icon name="arrow" />
            </Button>
          </div>
        </div>

        <div className="nav-actions">
          <Button
            tone="outline"
            className="nav-portal-btn"
            onClick={() => {
              setOpen(false);
              setView("login");
            }}
          >
            <span>Login</span>
          </Button>
          <Button
            onClick={() => {
              setOpen(false);
              setView("register");
            }}
          >
            <span>Register Now</span>
            <Icon name="arrow" />
          </Button>
        </div>

        <button
          type="button"
          className={`menu-toggle${open ? " is-open" : ""}`}
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="primary-navigation"
          aria-expanded={open}
        >
          <span />
          <span />
        </button>
      </nav>
    </header>
  );
}
