import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { introTitleConfig } from "../../data/heist";
import "../../styles/paperspark-detail.css";

gsap.registerPlugin(ScrollTrigger);

export interface OperationDetailConfig {
  id: string;
  eventTitle: string;
  eventSubtitle: string;
  characterName: string;
  characterSub: string;
  heroBg: string;
  overlayChar: string | null;
  aboutText: string;
  guidelinesTitle: string;
  guidelines: Array<{ title: string; desc: string }>;
  whyPoints: string[];
}

export const OPERATION_DETAIL_CONFIGS: Record<string, OperationDetailConfig> = {
  "pixel-perfect": {
    id: "pixel-perfect",
    eventTitle: "PIXEL PERFECT",
    eventSubtitle: "DESIGN SHOWCASE",
    characterName: "TOKYO",
    characterSub: "THE DESIGN REBEL",
    heroBg: "/assets/events/pixel-perfect/hero-bg.png",
    overlayChar: null,
    aboutText:
      "Pixel Perfect challenges your creativity, visual communication, and digital storytelling. Design impactful visual compositions that communicate ideas clearly and leave a lasting impression.",
    guidelinesTitle: "DESIGN GUIDELINES",
    guidelines: [
      { title: "Original Design", desc: "Present your own original creative concepts." },
      { title: "Design Tools", desc: "Use modern graphic and UI/UX design software." },
      { title: "Team Participation", desc: "Maximum 5 members per team." },
      { title: "Design Submission", desc: "Submit clean, high-resolution visual deliverables." },
    ],
    whyPoints: [
      "Showcase creativity, visual communication, and digital storytelling.",
      "Receive constructive design critique from evaluators.",
      "Build portfolio-ready visual craft under timed conditions.",
    ],
  },
  "tech-titans": {
    id: "tech-titans",
    eventTitle: "TECH TITANS",
    eventSubtitle: "TECHNICAL QUIZ",
    characterName: "BERLIN",
    characterSub: "THE COMMANDER",
    heroBg: "/assets/events/tech-titans/hero-bg.png",
    overlayChar: null,
    aboutText:
      "Tech Titans tests your computing knowledge, analytical skills, and rapid logical reasoning across core computer science and emerging technologies.",
    guidelinesTitle: "QUIZ GUIDELINES",
    guidelines: [
      { title: "Technical Knowledge", desc: "Core CS, algorithms, and emerging tech." },
      { title: "Rapid Thinking", desc: "Timed rounds testing speed and accuracy." },
      { title: "Team Participation", desc: "Maximum 5 members per team." },
      { title: "Logical Reasoning", desc: "Analytical problem-solving under pressure." },
    ],
    whyPoints: [
      "Benchmark your computing knowledge and analytical skills.",
      "Compete in high-focus, multi-round technical challenges.",
      "Sharpen rapid decision-making with your team.",
    ],
  },
  innovatex: {
    id: "innovatex",
    eventTitle: "INNOVATEX",
    eventSubtitle: "PROJECT PRESENTATION",
    characterName: "RIO",
    characterSub: "THE INNOVATOR",
    heroBg: "/assets/events/innovatex/hero-bg.png",
    overlayChar: null, // Rio portrait missing — do not substitute Denver
    aboutText:
      "InnovateX invites you to present engineering projects, working prototypes, and practical solutions for real-world problems with live technical explanation.",
    guidelinesTitle: "PROJECT GUIDELINES",
    guidelines: [
      { title: "Innovation", desc: "Original engineering concepts and practical impact." },
      { title: "Project Prototype", desc: "Demonstrate a working model or proof of concept." },
      { title: "Team Participation", desc: "Maximum 5 members per team." },
      { title: "Live Explanation", desc: "Present architecture and defend design choices." },
    ],
    whyPoints: [
      "Showcase engineering projects and practical solutions.",
      "Gain actionable technical feedback from evaluators.",
      "Demonstrate real-world prototyping and system design.",
    ],
  },
  treasurebyte: {
    id: "treasurebyte",
    eventTitle: "TREASUREBYTE",
    eventSubtitle: "TECH TREASURE HUNT",
    characterName: "NAIROBI",
    characterSub: "THE MAKER",
    heroBg: "/assets/events/treasurebyte/hero-bg.png",
    overlayChar: "/assets/reference-preview/nairobi.jpg",
    aboutText:
      "TreasureByte blends academic clues, coding challenges, and logical puzzle solving into a collaborative campus tech treasure quest.",
    guidelinesTitle: "QUEST GUIDELINES",
    guidelines: [
      { title: "Puzzle Solving", desc: "Decode academic clues and logical challenges." },
      { title: "Coding Challenges", desc: "Solve algorithmic checkpoints to advance." },
      { title: "Team Participation", desc: "Maximum 5 members per team." },
      { title: "Treasure Quest", desc: "Navigate stages sequentially with your crew." },
    ],
    whyPoints: [
      "Test your skills on academic clues and logical challenges.",
      "Collaborate with your team across coding and puzzle stages.",
      "Experience a gamified problem-solving operation.",
    ],
  },
};

interface EventOperationDetailPageProps {
  config: OperationDetailConfig;
  registerEventName: string;
  onRegisterEvent: (eventName: string) => void;
}

export default function EventOperationDetailPage({
  config,
  registerEventName,
  onRegisterEvent,
}: EventOperationDetailPageProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(".pp-hero-bg", { scale: 1.05 }, { scale: 1, duration: 1.5, ease: "power2.out" });
      gsap.from(".pp-hero-center > *", {
        opacity: 0,
        y: 18,
        duration: 0.7,
        stagger: 0.1,
        ease: "power3.out",
      });
      gsap.from(".pp-right-card", {
        opacity: 0,
        x: 24,
        duration: 0.65,
        stagger: 0.1,
        ease: "power3.out",
      });
      gsap.from(".pp-panel", {
        opacity: 0,
        y: 22,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: ".pp-content", start: "top 82%", once: true },
      });
    }, el);

    return () => ctx.revert();
  }, [config.id]);

  return (
    <main ref={rootRef} className="paperspark-page">
      <section className="pp-hero">
        <img src={config.heroBg} alt="" className="pp-hero-bg" aria-hidden="true" />

        <div className="pp-hero-inner">
          <div className="pp-hero-left" style={{ flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
            {config.overlayChar && (
              <img
                src={config.overlayChar}
                alt={config.characterName}
                style={{
                  height: 240,
                  width: "auto",
                  objectFit: "contain",
                  maskImage: "radial-gradient(ellipse 70% 92% at 50% 94%, #000 52%, transparent 95%)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 70% 92% at 50% 94%, #000 52%, transparent 95%)",
                }}
              />
            )}
            <div className="pp-nameplate">
              <strong className="display pp-nameplate-title">{config.characterName}</strong>
              <span className="pp-nameplate-sub">{config.characterSub}</span>
            </div>
          </div>

          <div className="pp-hero-center">
            <div className="pp-fest-label">{introTitleConfig.eventTitle}</div>
            <div className="pp-title-frame">
              <h1 className="display pp-title">{config.eventTitle}</h1>
            </div>
            <div className="pp-subtitle">{config.eventSubtitle}</div>
          </div>

          <div className="pp-hero-right">
            <div className="pp-right-card">
              <span className="pp-right-kicker">EVENT DATE</span>
              <strong className="pp-right-val">06 FEBRUARY 2027</strong>
            </div>
            <div className="pp-right-card">
              <span className="pp-right-kicker">TEAM SIZE</span>
              <strong className="pp-right-val">MAXIMUM 5</strong>
            </div>
            <div className="pp-right-card">
              <span className="pp-right-kicker">REGISTRATION FEE</span>
              <strong className="pp-right-val">₹295 / HEAD (ANY 3 EVENTS)</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="pp-content">
        <img
          src="/assets/events/paperspark/paperspark-content-bg.png"
          alt=""
          className="pp-content-bg"
          aria-hidden="true"
        />

        <div className="pp-panels-grid">
          <article className="pp-panel">
            <h2 className="pp-panel-head">ABOUT THE EVENT</h2>
            <p className="pp-panel-body">{config.aboutText}</p>
          </article>

          <article className="pp-panel">
            <h2 className="pp-panel-head">{config.guidelinesTitle}</h2>
            <div className="pp-guidelines-grid">
              {config.guidelines.map((g) => (
                <div className="pp-guide-card" key={g.title}>
                  <strong>{g.title}</strong>
                  <span>{g.desc}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="pp-panel pp-panel--why">
            <h2 className="pp-panel-head">WHY PARTICIPATE?</h2>
            <ul className="pp-why-list">
              {config.whyPoints.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
            <button
              type="button"
              className="pp-register-btn"
              onClick={() => onRegisterEvent(registerEventName)}
            >
              <span>REGISTER FOR {config.eventTitle} →</span>
            </button>
          </article>
        </div>
      </section>
    </main>
  );
}
