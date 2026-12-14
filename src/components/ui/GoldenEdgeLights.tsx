import { useEffect, useRef, useState } from "react";
import "../../styles/golden-edge-lights.css";

export default function GoldenEdgeLights() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.02 }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={`golden-edge-lights${isVisible ? "" : " is-paused"}`}
      aria-hidden="true"
      data-testid="golden-edge-lights"
    >
      {/* Subtle horizontal top & bottom framing */}
      <div className="golden-edge-top" />
      <div className="golden-edge-bottom" />

      {/* Continuous flowing golden side borders */}
      <div className="golden-edge-line golden-edge-left" />
      <div className="golden-edge-line golden-edge-right" />
    </div>
  );
}
