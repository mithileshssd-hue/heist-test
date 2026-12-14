import AboutOperationArtwork from "./AboutOperationArtwork";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "../../styles/about-gold.css";

gsap.registerPlugin(ScrollTrigger);

export default function AboutOperationSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const countedRef = useRef(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.from(".about-gold-artwork-col", {
        opacity: 0,
        x: -28,
        duration: 0.85,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 78%",
          once: true,
        },
      });

      gsap.from(".about-gold-content-col > *", {
        opacity: 0,
        y: 22,
        duration: 0.75,
        stagger: 0.1,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 78%",
          once: true,
        },
      });

      ScrollTrigger.create({
        trigger: el,
        start: "top 78%",
        once: true,
        onEnter: () => {
          if (countedRef.current) return;
          countedRef.current = true;
          el.querySelectorAll<HTMLElement>("[data-about-count]").forEach((node) => {
            const target = Number(node.dataset.aboutCount || "0");
            const obj = { val: 0 };
            gsap.to(obj, {
              val: target,
              duration: 1.4,
              ease: "power2.out",
              onUpdate: () => {
                node.textContent = String(Math.round(obj.val)).padStart(2, "0");
              },
            });
          });
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="about"
      className="about-gold-section"
      aria-labelledby="about-heading"
    >
      <div className="about-gold-border about-gold-border--top" aria-hidden="true" />
      <div className="about-gold-ambient" aria-hidden="true" />

      <div className="about-gold-inner">
        {/* Left Artwork Column (~38%) */}
        <AboutOperationArtwork />

        {/* Right Content Column (~56%) */}
        <div className="about-gold-content-col">
          <div className="about-gold-eyebrow">
            <span className="about-gold-eyebrow-line" aria-hidden="true" />
            <span>THE OPERATION</span>
          </div>

          <h2 id="about-heading" className="display about-gold-heading">
            <span className="about-gold-heading-white">FIVE DISCIPLINES. ONE</span>
            <span className="about-gold-heading-gold">UNIFIED STAGE.</span>
          </h2>

          <p className="about-gold-desc">
            Hosted by the Department of Computer Science and Engineering at KPR Institute of
            Engineering and Technology, PENTAFEST&rsquo;26 — THE HEIST brings research, visual
            craft, analytical command, rapid engineering, and campus problem-solving under one
            cinematic symposium roof (DATE TBA).
          </p>

          <div className="about-gold-divider" aria-hidden="true" />

          <div className="about-gold-stats">
            <div className="about-gold-stat">
              <strong className="display about-gold-stat-num" data-about-count="5">
                05
              </strong>
              <span className="about-gold-stat-label">CURATED EVENTS</span>
            </div>

            <div className="about-gold-stat-sep" aria-hidden="true" />

            <div className="about-gold-stat">
              <strong className="display about-gold-stat-num" data-about-count="1">
                01
              </strong>
              <span className="about-gold-stat-label">SYMPOSIUM EDITION - DATE TBA</span>
            </div>

            <div className="about-gold-stat-sep" aria-hidden="true" />

            <div className="about-gold-stat">
              <strong className="display about-gold-stat-num" data-about-count="5">
                05
              </strong>
              <span className="about-gold-stat-label">CREW PERSONAS</span>
            </div>
          </div>
        </div>
      </div>

      <div className="about-gold-border about-gold-border--bottom" aria-hidden="true" />
    </section>
  );
}
