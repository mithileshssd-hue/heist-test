import type { EventThemeId } from "../../data/heist";

export default function EventThemeBackdrop({ themeId }: { themeId: EventThemeId }) {
  if (themeId === "paperspark") {
    return (
      <div className="event-theme-layer theme-paperspark" aria-hidden="true">
        <div className="studio-auditorium-grid" />
        <div className="theme-doc-sheet sheet-a">
          <span />
          <i />
          <i />
          <i />
        </div>
        <div className="theme-doc-sheet sheet-b">
          <span />
          <i />
          <i />
        </div>
        <svg className="theme-svg" viewBox="0 0 800 500" preserveAspectRatio="none">
          <rect x="460" y="70" width="260" height="170" className="theme-trace" />
          <line x1="485" y1="110" x2="680" y2="110" className="theme-trace" />
          <line x1="485" y1="145" x2="640" y2="145" className="theme-trace" />
          <line x1="485" y1="180" x2="610" y2="180" className="theme-trace" />
          <circle cx="460" cy="70" r="4" className="theme-node-dot" />
          <circle cx="720" cy="240" r="4" className="theme-node-dot" />
        </svg>
      </div>
    );
  }

  if (themeId === "pixel-perfect") {
    return (
      <div className="event-theme-layer theme-pixel-perfect" aria-hidden="true">
        <div className="studio-ruler-top">
          <span>000</span>
          <span>320</span>
          <span>640</span>
          <span>960</span>
          <span>1280</span>
          <span>1440PX</span>
        </div>
        <div className="theme-pixel-grid">
          {Array.from({ length: 12 }).map((_, idx) => (
            <span key={idx} className="theme-pixel-cell" />
          ))}
        </div>
        <div className="theme-frame-guides">
          <i />
          <i />
        </div>
      </div>
    );
  }

  if (themeId === "tech-titans") {
    return (
      <div className="event-theme-layer theme-tech-titans" aria-hidden="true">
        <div className="studio-stage-beams" />
        <svg className="theme-svg" viewBox="0 0 900 520" preserveAspectRatio="none">
          <path d="M 480 90 L 640 90 L 690 140 L 840 140" className="theme-trace" />
          <path d="M 520 220 L 660 220 L 710 270 L 860 270" className="theme-trace" />
          <path d="M 440 360 L 610 360 L 660 310 L 820 310" className="theme-trace" />
          <circle cx="640" cy="90" r="4" className="theme-node-dot" />
          <circle cx="710" cy="270" r="4" className="theme-node-dot" />
          <circle cx="610" cy="360" r="4" className="theme-node-dot" />
        </svg>
        <div className="theme-tech-panel panel-a">
          <span>STAGE // BUZZER TELEMETRY</span>
          <i />
        </div>
        <div className="theme-tech-panel panel-b">
          <span>CMD // QUIZ PROTOCOL</span>
          <i />
        </div>
      </div>
    );
  }

  if (themeId === "innovatex") {
    return (
      <div className="event-theme-layer theme-innovatex" aria-hidden="true">
        <div className="studio-lab-mesh" />
        <div className="theme-code-glyph glyph-left">{"{ }"}</div>
        <div className="theme-code-glyph glyph-right">{"< />"}</div>
        <svg className="theme-svg" viewBox="0 0 900 520" preserveAspectRatio="none">
          <path d="M 470 150 L 610 110 L 760 180 L 660 310 Z" className="theme-trace" />
          <circle cx="610" cy="110" r="5" className="theme-node-dot" />
          <circle cx="760" cy="180" r="5" className="theme-node-dot" />
          <circle cx="660" cy="310" r="5" className="theme-node-dot" />
        </svg>
        <div className="theme-data-motes">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  return (
    <div className="event-theme-layer theme-treasurebyte" aria-hidden="true">
      <div className="theme-puzzle-ring ring-outer" />
      <div className="theme-puzzle-ring ring-inner" />
      <svg className="theme-svg" viewBox="0 0 900 520" preserveAspectRatio="none">
        <path d="M 520 340 L 620 250 L 730 270 L 810 150" className="theme-trace" />
        <polygon points="620,242 628,250 620,258 612,250" className="theme-node-dot" />
        <polygon points="730,262 738,270 730,278 722,270" className="theme-node-dot" />
        <polygon points="810,142 818,150 810,158 802,150" className="theme-node-dot" />
      </svg>
    </div>
  );
}
