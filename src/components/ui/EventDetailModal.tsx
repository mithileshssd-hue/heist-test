import { useEffect } from "react";
import type { EventItem } from "../../types/heist";
import Button from "./Button";
import Eyebrow from "./Eyebrow";
import Icon from "./Icon";

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSelectForRegistration: (eventName: string) => void;
}

export default function EventDetailModal({
  event,
  onClose,
  onSelectForRegistration,
}: EventDetailModalProps) {
  useEffect(() => {
    if (!event) return;
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [event, onClose]);

  if (!event) return null;

  const detailFields: Array<[string, string]> = [
    ["Rules", event.rules],
    ["Team size", event.teamSize],
    ["Eligibility", event.eligibility],
    ["Fees", event.fee],
    ["Schedule", event.schedule],
    ["Venue", event.venue],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mission-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
        <Eyebrow>
          {event.type} MISSION // {event.tag}
        </Eyebrow>
        <div className="display section-heading" id="mission-dialog-title">
          {event.name}
        </div>
        <p>
          Led by {event.owner}. {event.description} Official rules and participation details remain
          configurable pending organizing team confirmation.
        </p>
        <div className="detail-grid">
          {detailFields.map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <Button
          onClick={() => {
            onClose();
            onSelectForRegistration(event.name);
          }}
        >
          Select this event <Icon name="arrow" />
        </Button>
      </div>
    </div>
  );
}
