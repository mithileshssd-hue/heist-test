import { useEffect, useState } from "react";
import { eventScheduleConfig } from "../../data/heist";

interface CountdownState {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isPast: boolean;
}

function computeCountdown(targetTimestampMs: number | null): CountdownState {
  if (targetTimestampMs === null || !Number.isFinite(targetTimestampMs)) {
    return { days: "--", hours: "--", minutes: "--", seconds: "--", isPast: false };
  }
  const diff = Math.max(0, targetTimestampMs - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
    isPast: diff === 0,
  };
}

export default function LiveCountdown() {
  const targetMs = eventScheduleConfig.targetIsoIst
    ? Date.parse(eventScheduleConfig.targetIsoIst)
    : null;
  const [remaining, setRemaining] = useState<CountdownState>(() => computeCountdown(targetMs));

  useEffect(() => {
    setRemaining(computeCountdown(targetMs));
    if (targetMs === null) return;
    const timerId = window.setInterval(() => {
      setRemaining(computeCountdown(targetMs));
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [targetMs]);

  const modeLabel = !eventScheduleConfig.isDateConfirmed
    ? `${eventScheduleConfig.timezone} (IST) · OFFICIAL DATE PENDING`
    : eventScheduleConfig.isStartTimeConfirmed
      ? `${eventScheduleConfig.timezone} (IST) · CONFIRMED START ${eventScheduleConfig.confirmedStartTimeIst}`
      : `DATE-BASED COUNTDOWN · ${eventScheduleConfig.timezone} (IST) · START TIME TBA`;

  return (
    <section className="countdown-strip" aria-label="Symposium countdown">
      <div className="countdown-meta-left">
        <span>SYMPOSIUM DATE</span>
        <strong>{eventScheduleConfig.eventDateDisplay.toUpperCase()}</strong>
        <small>{modeLabel}</small>
      </div>

      <div
        className="countdown"
        role="timer"
        aria-live="off"
        aria-label={`Countdown to ${eventScheduleConfig.eventDateDisplay}`}
      >
        <div className="countdown-unit">
          <span data-countdown-unit="days">{remaining.days}</span>
          <small>DAYS</small>
        </div>
        <b aria-hidden="true">:</b>
        <div className="countdown-unit">
          <span data-countdown-unit="hours">{remaining.hours}</span>
          <small>HOURS</small>
        </div>
        <b aria-hidden="true">:</b>
        <div className="countdown-unit">
          <span data-countdown-unit="minutes">{remaining.minutes}</span>
          <small>MINS</small>
        </div>
        <b aria-hidden="true">:</b>
        <div className="countdown-unit">
          <span data-countdown-unit="seconds">{remaining.seconds}</span>
          <small>SECS</small>
        </div>
      </div>

      <div className="countdown-meta-right">
        <span>STATUS</span>
        <strong className="red-text">
          {remaining.isPast ? "OPERATION DAY" : "DETAILS & FEES TBA"}
        </strong>
        <small>DEPARTMENT OF CSE · KPRIET</small>
      </div>
    </section>
  );
}
