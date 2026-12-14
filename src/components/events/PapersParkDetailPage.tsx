import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { introTitleConfig } from "../../data/heist";
import "../../styles/paperspark-detail.css";

gsap.registerPlugin(ScrollTrigger);

interface PapersParkDetailPageProps {
  onRegisterEvent: (eventName: string) => void;
}

export default function PapersParkDetailPage({ onRegisterEvent }: PapersParkDetailPageProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".pp-hero-bg",
        { scale: 1.05 },
        { scale: 1, duration: 1.6, ease: "power2.out" }
      );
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
        scrollTrigger: {
          trigger: ".pp-content",
          start: "top 82%",
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <main ref={rootRef} className="paperspark-page">
      <section className="pp-hero">
        <img
          src="/assets/events/paperspark/paperspark-hero-bg.png"
          alt=""
          className="pp-hero-bg"
          aria-hidden="true"
        />

        <div className="pp-hero-inner">
          {/* Left: Professor Nameplate (Professor is in hero-bg on the left) */}
          <div className="pp-hero-left">
            <div className="pp-nameplate">
              <strong className="display pp-nameplate-title">THE PROFESSOR</strong>
              <span className="pp-nameplate-sub">THE STRATEGIST</span>
            </div>
          </div>

          {/* Centre: Festival, Title, Subtitle */}
          <div className="pp-hero-center">
            <div className="pp-fest-label">{introTitleConfig.eventTitle}</div>
            <div className="pp-title-frame">
              <h1 className="display pp-title">PAPERSPARK</h1>
            </div>
            <div className="pp-subtitle">PAPER PRESENTATION</div>
          </div>

          {/* Right: Three Angular Information Cards */}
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
          {/* Panel 1: ABOUT THE EVENT */}
          <article className="pp-panel">
            <h2 className="pp-panel-head">ABOUT THE EVENT</h2>
            <p className="pp-panel-body">
              PapersPark is a platform to present original research, technical concepts and
              innovative solutions. It encourages analytical thinking, effective communication and
              the application of engineering knowledge to real-world problems.
            </p>
          </article>

          {/* Panel 2: PRESENTATION GUIDELINES (2x2 Grid) */}
          <article className="pp-panel">
            <h2 className="pp-panel-head">PRESENTATION GUIDELINES</h2>
            <div className="pp-guidelines-grid">
              <div className="pp-guide-card">
                <strong>Original Research</strong>
                <span>Present your own innovative ideas.</span>
              </div>
              <div className="pp-guide-card">
                <strong>PPT Presentation</strong>
                <span>Explain your concepts clearly and effectively.</span>
              </div>
              <div className="pp-guide-card">
                <strong>Team Participation</strong>
                <span>Maximum 5 members per team.</span>
              </div>
              <div className="pp-guide-card">
                <strong>Interactive Q&amp;A</strong>
                <span>Discuss, clarify and defend your ideas.</span>
              </div>
            </div>
          </article>

          {/* Panel 3: WHY PARTICIPATE? */}
          <article className="pp-panel pp-panel--why">
            <h2 className="pp-panel-head">WHY PARTICIPATE?</h2>
            <ul className="pp-why-list">
              <li>Showcase your research and problem-solving skills.</li>
              <li>Gain valuable feedback from experts.</li>
              <li>Enhance your technical communication.</li>
            </ul>
            <button
              type="button"
              className="pp-register-btn"
              onClick={() => onRegisterEvent("PapersPark")}
            >
              <span>REGISTER FOR PAPERSPARK →</span>
            </button>
          </article>
        </div>
      </section>
    </main>
  );
}
