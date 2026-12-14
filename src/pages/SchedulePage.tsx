import "../styles/schedule.css";

interface SchedulePageProps {
  onOpenEvent: (eventId: string) => void;
}

interface MissionSlot {
  id: string;
  missionCode: string;
  character: string;
  title: string;
  time: string;
  category: string;
  desc: string;
  portrait: string | null;
}

const MISSIONS: MissionSlot[] = [
  {
    id: "paperspark",
    missionCode: "MISSION 01",
    character: "THE PROFESSOR",
    title: "PAPERSPARK",
    time: "09:00 AM – 10:30 AM",
    category: "Paper Presentation",
    desc: "Present your technical research and ideas.",
    portrait: "/assets/reference-preview/professor-transparent.png",
  },
  {
    id: "pixel-perfect",
    missionCode: "MISSION 02",
    character: "TOKYO",
    title: "PIXEL PERFECT",
    time: "10:45 AM – 12:15 PM",
    category: "Poster Presentation",
    desc: "Communicate your ideas through visual design.",
    portrait: "/assets/reference-preview/tokyo.jpg",
  },
  {
    id: "tech-titans",
    missionCode: "MISSION 03",
    character: "BERLIN",
    title: "TECH TITANS",
    time: "01:15 PM – 02:15 PM",
    category: "Technical Quiz",
    desc: "Put your technical knowledge to the test.",
    portrait: "/assets/reference-preview/berlin.jpg",
  },
  {
    id: "innovatex",
    missionCode: "MISSION 04",
    character: "RIO",
    title: "INNOVATEX",
    time: "02:30 PM – 04:00 PM",
    category: "Project Presentation",
    desc: "Showcase your innovative technical projects.",
    portrait: null,
  },
  {
    id: "treasurebyte",
    missionCode: "MISSION 05",
    character: "NAIROBI",
    title: "TREASUREBYTE",
    time: "04:15 PM – 05:15 PM",
    category: "Tech Treasure Hunt",
    desc: "Solve technical challenges and uncover clues.",
    portrait: "/assets/reference-preview/nairobi.jpg",
  },
];

const CHECKLIST_ITEMS = [
  "Registration & Inauguration",
  "PaperSpark",
  "Pixel Perfect",
  "Tech Titans",
  "InnovateX",
  "TreasureByte",
  "Valedictory & Prize Distribution",
];

export default function SchedulePage({ onOpenEvent }: SchedulePageProps) {
  return (
    <main className="schedule-page">
      <div className="sched-bg-wrap" aria-hidden="true">
        <img src="/images/schedule-background.png" alt="" className="sched-bg-img" />
        <div className="sched-bg-overlay" />
      </div>

      <div className="sched-container">
        <header className="sched-hero">
          <div className="sched-kicker">CLASSIFIED MISSION BRIEFING</div>
          <h1 className="display sched-title">
            <span className="sched-title-top">THE HEIST</span>
            <span className="sched-title-bottom">TIMELINE</span>
          </h1>
          <p className="sched-sub">FIVE MISSIONS. ONE DAY. ONE VISION.</p>
          <div className="sched-date-badge">06 FEBRUARY 2027 • SATURDAY</div>
        </header>

        <section className="sched-stats-strip" aria-label="Schedule highlights">
          <div className="sched-stat">
            <strong className="display">05</strong>
            <span>MISSIONS</span>
          </div>
          <div className="sched-stat">
            <strong className="display">01</strong>
            <span>DAY</span>
          </div>
          <div className="sched-stat">
            <strong className="display">03</strong>
            <span>EVENTS / PASS</span>
          </div>
          <div className="sched-stat">
            <strong className="display">₹299</strong>
            <span>ENTRY FEE</span>
          </div>
        </section>

        <section className="sched-body-grid">
          <aside className="sched-checklist-card" aria-label="Mission checklist">
            <div className="sched-pin" aria-hidden="true" />
            <div className="sched-checklist-head">
              <img
                src="/assets/reference-preview/about-mask.png"
                alt=""
                className="sched-checklist-mask"
              />
              <h2 className="display">MISSION SCHEDULE</h2>
            </div>
            <ul className="sched-checklist-list">
              {CHECKLIST_ITEMS.map((item) => (
                <li key={item}>
                  <span className="sched-checkbox" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="sched-stamp">CONFIDENTIAL</div>
          </aside>

          <div className="sched-timeline-col">
            <div className="sched-rail" aria-hidden="true" />
            <div className="sched-cards">
              {MISSIONS.map((m) => (
                <article className="sched-card" key={m.id}>
                  <span className="sched-node" aria-hidden="true" />
                  <div className="sched-time">{m.time}</div>
                  <div className="sched-portrait-wrap">
                    {m.portrait ? (
                      <img src={m.portrait} alt={m.character} className="sched-portrait" />
                    ) : (
                      <div className="sched-portrait-fallback">{m.character.slice(0, 3)}</div>
                    )}
                  </div>
                  <div className="sched-card-info">
                    <span className="sched-mission-meta">
                      {m.missionCode} / {m.character}
                    </span>
                    <h3 className="display sched-card-title">{m.title}</h3>
                  </div>
                  <div className="sched-card-desc">
                    <strong>{m.category}</strong>
                    <span>{m.desc}</span>
                  </div>
                  <button
                    type="button"
                    className="sched-view-btn"
                    onClick={() => onOpenEvent(m.id)}
                  >
                    <span>VIEW DETAILS →</span>
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sched-final-banner" aria-label="Closing ceremony">
          <strong className="display sched-final-title">THE FINAL ESCAPE</strong>
          <span className="sched-final-time">05:30 PM – 06:00 PM</span>
          <span className="sched-final-desc">Valedictory &amp; Prize Distribution</span>
        </section>
      </div>
    </main>
  );
}
