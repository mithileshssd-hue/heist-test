import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "./Button";
import "../../styles/vault-door.css";

interface CinematicVaultDoorProps {
  queuedEvents: string[];
  phaseLabel: string;
  onSkip: () => void;
  onMediaEnded?: () => void;
}

export default function CinematicVaultDoor({
  queuedEvents,
  phaseLabel,
  onSkip,
  onMediaEnded,
}: CinematicVaultDoorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onMediaEnded?.();
  };

  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "auto" });

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.scrollTo({ top: 0, behavior: "auto" });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSkip]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onSkip();
      return;
    }

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setIsOpen(true);
      });
    });
    const fallbackTimer = window.setTimeout(finish, 1400);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(fallbackTimer);
    };
  }, [onSkip]);

  const overlay = (
    <div
      className={`registration-vault-overlay${isOpen ? " is-open" : ""}`}
      role="region"
      aria-label="Vault entrance animation"
    >
      <div
        className="vault-door"
        onTransitionEnd={(e) => {
          if (e.propertyName === "transform") {
            finish();
          }
        }}
      >
        <div className="vault-rings">
          <span />
          <span />
          <span />
        </div>
        <div className="vault-handle">
          <i />
          <i />
          <i />
        </div>
      </div>

      <div className="vault-door-overlay">
        <div className="vault-door-status">
          {phaseLabel}
          {queuedEvents.length > 0 ? ` · ${queuedEvents.join(", ")}` : ""}
        </div>

        <Button tone="outline" onClick={onSkip} className="vault-skip-btn">
          <span>SKIP ANIMATION</span>
        </Button>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return overlay;
  }

  return createPortal(overlay, document.body);
}
