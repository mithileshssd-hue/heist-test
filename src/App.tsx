
import { lazy, Suspense, useMemo } from "react";
import Footer from "./components/layout/Footer";
import Navigation from "./components/layout/Navigation";
import CinematicSiteAtmosphere from "./components/ui/CinematicSiteAtmosphere";
import { useQueryRoute } from "./hooks/useQueryRoute";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const MemberDashboardPage = lazy(() => import("./pages/MemberDashboardPage"));
const VolunteerDashboardPage = lazy(() => import("./pages/VolunteerDashboardPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const EventDetailPage = lazy(() => import("./pages/EventDetailPage"));

import EventsPage from "./pages/EventsPage";
import AboutPage from "./pages/AboutPage";

const SchedulePage = lazy(() => import("./pages/SchedulePage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));

import HomePage from "./pages/HomePage";

const PassPage = lazy(() => import("./pages/PassPage"));
const RegisterVaultPage = lazy(() => import("./pages/RegisterVaultPage"));
const MissionChaptersSection = lazy(
  () => import("./scenes/MissionChaptersSection")
);

export default function App() {
  const {
    view,
    selectedEventSlug,
    missionFocus,
    initialStep,
    registrationDraft,
    setRegistrationDraft,
    verifiedRegistration,
    setView,
    openEventPage,
    registerWithEvent,
    setVerifiedRegistration,
  } = useQueryRoute();

  const content = useMemo(() => {
    if (missionFocus) {
      return (
        <MissionChaptersSection
          setView={setView}
          onRegisterEvent={registerWithEvent}
          focus={missionFocus}
        />
      );
    }

    if (view === "event") {
      return (
        <EventDetailPage
          eventId={selectedEventSlug}
          onNavigateEvent={openEventPage}
          onBackToEvents={() => setView("events")}
          onRegisterEvent={registerWithEvent}
          setView={setView}
        />
      );
    }

    if (view === "about") {
      return <AboutPage />;
    }

    if (view === "schedule") {
      return <SchedulePage onOpenEvent={openEventPage} />;
    }

    if (view === "contact") {
      return <ContactPage />;
    }

    if (view === "events") {
      return (
        <EventsPage
          onOpenEvent={openEventPage}
          onSelectForRegistration={registerWithEvent}
        />
      );
    }

    if (view === "register") {
      return (
        <RegisterVaultPage
          setView={setView}
          onOpenEvent={openEventPage}
          initialStep={initialStep}
          draft={registrationDraft}
          onDraftChange={setRegistrationDraft}
          onVerified={setVerifiedRegistration}
        />
      );
    }

    if (view === "pass") {
      return (
        <PassPage
          registration={verifiedRegistration}
          setView={setView}
        />
      );
    }

    if (view === "login") return <LoginPage setView={setView} />;

    if (view === "participant") {
      return (
        <DashboardPage
          setView={setView}
          registration={verifiedRegistration}
        />
      );
    }

    if (view === "member") return <MemberDashboardPage setView={setView} />;
    if (view === "volunteer") return <VolunteerDashboardPage setView={setView} />;

    if (view === "admin") {
      return <DashboardPage admin setView={setView} />;
    }

    return (
      <HomePage
        setView={setView}
        onOpenEvent={openEventPage}
        onRegisterEvent={registerWithEvent}
        onReplayIntro={() => {}}
      />
    );
  }, [
    missionFocus,
    view,
    selectedEventSlug,
    initialStep,
    registrationDraft,
    setRegistrationDraft,
    verifiedRegistration,
    setView,
    openEventPage,
    registerWithEvent,
    setVerifiedRegistration,
  ]);

  if (view === "participant" || view === "admin") {
    return (
      <Suspense fallback={null}>
        {content}
      </Suspense>
    );
  }

  return (
    <div className={view === "login" ? "app app--member-login" : "app"}>
      <CinematicSiteAtmosphere />

      <Navigation
        view={view}
        setView={setView}
        replay={() => {}}
      />

      <Suspense fallback={null}>
        {content}
      </Suspense>

      {view !== "login" && <Footer setView={setView} />}
    </div>
  );
}
