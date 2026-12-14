import { BRAND_CONFIG } from "../../config/brand";
import { eventScheduleConfig, introTitleConfig } from "../../data/heist";
import type { View } from "../../types/heist";

export default function Footer({ setView }: { setView: (v: View) => void }) {
  const scrollToSection = (sectionId: string) => {
    setView("home");
    window.setTimeout(() => {
      const target = document.getElementById(sectionId);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <div className="footer-brand-lockup">
          <img src="/favicon.png" alt="KPRIET emblem" width={34} height={34} decoding="async" />
          <div>
            <div className="display">{introTitleConfig.eventTitle}</div>
            <span className="footer-theme-tag">{introTitleConfig.theme}</span>
          </div>
        </div>
        <p className="footer-institution">
          {introTitleConfig.institution}
          <br />
          {introTitleConfig.department}
        </p>
        <p className="footer-date">{eventScheduleConfig.eventDateDisplay} · Coimbatore</p>
      </div>

      <div>
        <span>SYMPOSIUM</span>
        <button type="button" onClick={() => setView("home")}>
          Home
        </button>
        <button type="button" onClick={() => scrollToSection("about")}>
          About
        </button>
        <button type="button" onClick={() => scrollToSection("events")}>
          Five Events
        </button>
        <button type="button" onClick={() => scrollToSection("schedule")}>
          Schedule
        </button>
        <button type="button" onClick={() => scrollToSection("gallery")}>
          Gallery
        </button>
      </div>

      <div>
        <span>PARTICIPATION</span>
        <button type="button" onClick={() => setView("events")}>
          Event Explorer
        </button>
        <button type="button" onClick={() => setView("register")}>
          Register Now
        </button>
        <button type="button" onClick={() => setView("pass")}>
          Digital Pass
        </button>
        <button type="button" onClick={() => setView("participant")}>
          Participant Portal
        </button>
        <button type="button" onClick={() => setView("admin")}>
          Admin Prototype
        </button>
      </div>

      <div>
        <span>VENUE & CONTACT</span>
        <p>{eventScheduleConfig.venueLine}</p>
        <p>
          {eventScheduleConfig.contactEmail}
          <br />
          {eventScheduleConfig.contactPhone}
        </p>
        <p className="footer-copy">
          © {BRAND_CONFIG.copyrightYear} {BRAND_CONFIG.institutionShort} · CSE
        </p>
      </div>
    </footer>
  );
}
