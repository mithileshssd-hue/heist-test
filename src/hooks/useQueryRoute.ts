import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND_CONFIG } from "../config/brand";
import { resolveCanonicalEventTitle } from "../services/eventService";
import type { RegistrationFormState, View } from "../types/heist";

const VALID_VIEWS: View[] = ["home", "about", "events", "schedule", "contact", "event", "register", "pass", "login", "participant", "admin", "volunteer", "member"];

export interface RegistrationSnapshot {
  registrationId: string;
  fullName: string;
  college: string;
  department?: string;
  yearOfStudy?: string;
  selectedEvents: string[];
  paymentStatus: RegistrationFormState["payment"];
}

const INITIAL_DRAFT: RegistrationFormState = {
  fullName: "",
  email: "",
  college: "",
  phone: "",
  department: "",
  yearOfStudy: "",
  teamName: "",
  teamMembersCount: 1,
  teamMembers: [],
  selectedEvents: [],
  payment: "created",
  txReference: "",
  registrationRef: `${BRAND_CONFIG.registrationRefPrefix}-001`,
};

interface ParsedLocationState {
  screen: string | null;
  view: View;
  eventSlug: string | null;
  introMode: "intro" | "planning" | "replay" | null;
  step: number;
  missionFocus: string | undefined;
}

function parseLocationSearch(search: string): ParsedLocationState {
  const params = new URLSearchParams(search);
  const screenParam = params.get("screen");
  const eventParam = params.get("event");
  const stepParam = Number(params.get("step") || 0);

  let resolvedView: View = "home";
  let resolvedEventSlug: string | null = eventParam;

  if (screenParam === "event" || (screenParam === null && eventParam !== null)) {
    resolvedView = "event";
  } else if (screenParam?.startsWith("event-")) {
    resolvedView = "event";
    resolvedEventSlug = screenParam.slice("event-".length);
  } else if (VALID_VIEWS.includes((screenParam || "") as View)) {
    resolvedView = screenParam as View;
  }

  const mode: "intro" | "planning" | "replay" | null =
    screenParam === "planning"
      ? "planning"
      : screenParam === null && eventParam === null
        ? "intro"
        : screenParam === "intro"
          ? "intro"
          : null;

  return {
    screen: screenParam,
    view: resolvedView,
    eventSlug: resolvedEventSlug,
    introMode: mode,
    step: Number.isFinite(stepParam) ? Math.max(0, Math.min(6, stepParam)) : 0,
    missionFocus: screenParam?.startsWith("mission-")
      ? screenParam.replace("mission-", "")
      : undefined,
  };
}

function buildSearchUrl(nextView: View, eventSlug?: string | null): string {
  const params = new URLSearchParams();
  if (nextView === "event") {
    params.set("screen", "event");
    if (eventSlug) params.set("event", eventSlug);
  } else {
    params.set("screen", nextView);
  }
  return `?${params.toString()}`;
}

export function useQueryRoute() {
  const initial = useMemo(() => parseLocationSearch(window.location.search), []);

  const [introOpen, setIntroOpen] = useState<boolean>(initial.introMode !== null);
  const [introMode, setIntroMode] = useState<"intro" | "planning" | "replay">(
    initial.introMode ?? "intro",
  );
  const [view, setViewState] = useState<View>(initial.view);
  const [selectedEventSlug, setSelectedEventSlug] = useState<string | null>(initial.eventSlug);
  const [missionFocus, setMissionFocus] = useState<string | undefined>(initial.missionFocus);
  const [registrationDraft, setRegistrationDraft] = useState<RegistrationFormState>(() => {
    const initialTitle =
      initial.view === "register" ? resolveCanonicalEventTitle(initial.eventSlug) : null;
    return initialTitle ? { ...INITIAL_DRAFT, selectedEvents: [initialTitle] } : INITIAL_DRAFT;
  });
  const [verifiedRegistration, setVerifiedRegistration] = useState<RegistrationSnapshot | null>(
    null,
  );

  // Sync browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationSearch(window.location.search);
      setIntroOpen(parsed.introMode !== null);
      setIntroMode(parsed.introMode ?? "intro");
      setViewState(parsed.view);
      setSelectedEventSlug(parsed.eventSlug);
      setMissionFocus(parsed.missionFocus);
      if (parsed.view === "register" && parsed.eventSlug) {
        const canonicalTitle = resolveCanonicalEventTitle(parsed.eventSlug);
        if (canonicalTitle) {
          setRegistrationDraft((prev) =>
            prev.selectedEvents.some((e) => e.toLowerCase() === canonicalTitle.toLowerCase())
              ? prev
              : { ...prev, selectedEvents: [...prev.selectedEvents, canonicalTitle] },
          );
        }
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const setView = useCallback((nextView: View) => {
    setIntroOpen(false);
    setMissionFocus(undefined);
    if (nextView !== "event") {
      setSelectedEventSlug(null);
    }
    setViewState(nextView);

    const nextUrl = buildSearchUrl(nextView);
    if (window.location.search !== nextUrl) {
      window.history.pushState({ view: nextView }, "", nextUrl);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const openEventPage = useCallback((eventId: string) => {
    setIntroOpen(false);
    setMissionFocus(undefined);
    setSelectedEventSlug(eventId);
    setViewState("event");

    const nextUrl = buildSearchUrl("event", eventId);
    if (window.location.search !== nextUrl) {
      window.history.pushState({ view: "event", event: eventId }, "", nextUrl);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const registerWithEvent = useCallback((eventName: string) => {
    setIntroOpen(false);
    setMissionFocus(undefined);
    const canonicalTitle = resolveCanonicalEventTitle(eventName) ?? eventName.trim();
    if (canonicalTitle) {
      setRegistrationDraft((prev) => {
        const exists = prev.selectedEvents.some(
          (item) => item.toLowerCase() === canonicalTitle.toLowerCase(),
        );
        if (exists) return prev;
        if (prev.selectedEvents.length >= 3) return prev;
        return {
          ...prev,
          selectedEvents: [...prev.selectedEvents, canonicalTitle],
        };
      });
    }
    setViewState("register");

    const nextUrl = buildSearchUrl("register");
    if (window.location.search !== nextUrl) {
      window.history.pushState({ view: "register" }, "", nextUrl);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const replayIntro = useCallback(() => {
    setIntroMode("replay");
    setIntroOpen(true);
  }, []);

  const completeIntro = useCallback((reason: "ended" | "skipped" = "skipped") => {
    if (reason === "ended") {
      setIntroMode("planning");
      setIntroOpen(true);
      return;
    }
    setIntroOpen(false);
    setIntroMode("intro");
    setMissionFocus(undefined);
    setSelectedEventSlug(null);
    setViewState("home");
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return {
    introOpen,
    introMode,
    view,
    selectedEventSlug,
    missionFocus,
    initialStep: initial.step,
    registrationDraft,
    setRegistrationDraft,
    verifiedRegistration,
    setView,
    openEventPage,
    registerWithEvent,
    setVerifiedRegistration,
    replayIntro,
    completeIntro,
  };
}
