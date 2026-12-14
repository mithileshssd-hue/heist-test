import { BRAND_CONFIG } from "../config/brand";
import type {
  CharacterId,
  CrewMember,
  EnvironmentId,
  EventItem,
  EventType,
  IntroScene,
  RegistrationFieldSpec,
} from "../types/heist";

export type { CrewMember, EventItem, EventType, IntroScene, RegistrationFieldSpec };

export interface IntroTitleConfig {
  institution: string;
  department: string;
  eventTitle: string;
  theme: string;
  tagline: string;
}

const viteEnv =
  typeof import.meta !== "undefined"
    ? (import.meta as { env?: Record<string, string | undefined> }).env
    : undefined;

const envEventTitle = viteEnv?.VITE_EVENT_TITLE?.trim();
const envEventTheme = viteEnv?.VITE_EVENT_THEME?.trim();

/**
 * Centralized festival branding wired from BRAND_CONFIG.
 * Supports optional VITE_EVENT_TITLE / VITE_EVENT_THEME overrides.
 */
export const introTitleConfig: IntroTitleConfig = {
  institution: BRAND_CONFIG.institutionUpper,
  department: BRAND_CONFIG.departmentUpper,
  eventTitle: envEventTitle || BRAND_CONFIG.festivalName,
  theme: envEventTheme || BRAND_CONFIG.themeName,
  tagline: BRAND_CONFIG.tagline,
};

export interface EventScheduleConfig {
  eventDateDisplay: string;
  isDateConfirmed: boolean;
  timezone: string;
  /** Optional confirmed IST wall-clock time (e.g. "09:00:00"). Null keeps TBA/date-only mode. */
  confirmedStartTimeIst: string | null;
  isStartTimeConfirmed: boolean;
  /** Optional ISO-8601 IST timestamp when official date is confirmed; null until published. */
  targetIsoIst: string | null;
  venueLine: string;
  contactEmail: string;
  contactPhone: string;
}

const envEventDateDisplay = viteEnv?.VITE_EVENT_DATE_DISPLAY?.trim();
const envEventDateIso = viteEnv?.VITE_EVENT_DATE_ISO?.trim();
const envStartTimeIst = viteEnv?.VITE_EVENT_START_TIME_IST?.trim();
const isDateConfirmed = Boolean(envEventDateDisplay && envEventDateIso);

export const eventScheduleConfig: EventScheduleConfig = {
  eventDateDisplay: envEventDateDisplay || "DATE TBA",
  isDateConfirmed,
  timezone: "Asia/Kolkata",
  confirmedStartTimeIst: envStartTimeIst || null,
  isStartTimeConfirmed: Boolean(isDateConfirmed && envStartTimeIst),
  targetIsoIst: envEventDateIso
    ? `${envEventDateIso}T${envStartTimeIst || "00:00:00"}+05:30`
    : null,
  venueLine: `${BRAND_CONFIG.institution}, Avinashi Road, Arasur, Coimbatore`,
  contactEmail: "Official symposium email TBA",
  contactPhone: "Official coordinator contact TBA",
};

export interface PlanningEventCardConfig {
  id: string;
  code: string;
  characterId: CharacterId;
  performerName: string;
  personaTitle: string;
  eventTitle: string;
  discipline: string;
  briefing: string;
  promotionalAssetSrc: string;
  statusNote: string;
}

export type EventThemeId =
  | "paperspark"
  | "pixel-perfect"
  | "tech-titans"
  | "innovatex"
  | "treasurebyte";

export interface CanonicalOperationSpec {
  id: EventThemeId;
  code: string;
  characterId: CharacterId;
  performerName: string;
  personaTitle: string;
  eventTitle: string;
  type: EventType;
  tag: string;
  discipline: string;
  briefing: string;
  characterIntro: string;
  line: string;
  environmentId: EnvironmentId;
  environmentName: string;
  action: string;
  promotionalAssetSrc: string;
  syntheticPreviewPaise: number;
  requiresTeam: boolean;
  entryFee: string;
  teamSize: string;
  eligibility: string;
  prizeDetails: string;
  rulesGuidelines: string[];
  scheduleAndVenue: string;
  requiredMaterials: string;
  coordinatorDetails: string;
}

/**
 * Single shared canonical source of truth for the five symposium operations.
 * Synchronizes Homepage, Planning Room, Event Explorer, Individual Event Pages, and Registration Vault.
 * Official rules, fees, prizes, schedules, and venues remain marked TBA until confirmed.
 */
export const canonicalOperations: CanonicalOperationSpec[] = [
  {
    id: "paperspark",
    code: "P-01",
    characterId: "professor",
    performerName: "Professor",
    personaTitle: "The Strategist",
    eventTitle: "PapersPark",
    type: "Technical",
    tag: "Research",
    discipline: "Academic Research",
    briefing:
      "Official event description, presentation format, and submission guidelines to be announced (TBA).",
    characterIntro:
      "Inspired by The Strategist persona, this track spotlights methodical inquiry, structured arguments, and poised academic defense.",
    line: "Precision in argument defines every great plan.",
    environmentId: "paper-presentation",
    environmentName: "THE BRIEFING ROOM",
    action: "RESEARCH / PRESENT / DEFEND",
    promotionalAssetSrc: "",
    syntheticPreviewPaise: 15000,
    requiresTeam: true,
    entryFee: "TBA",
    teamSize: "TBA",
    eligibility: "TO BE ANNOUNCED",
    prizeDetails: "TO BE ANNOUNCED",
    rulesGuidelines: [
      "Official paper format, presentation duration, and jury evaluation rules to be announced (TBA).",
      "Submission deadlines and abstract review criteria remain pending institutional confirmation.",
    ],
    scheduleAndVenue: "Event Date, Timings & Seminar Hall TBA",
    requiredMaterials: "TO BE ANNOUNCED (official presentation format pending)",
    coordinatorDetails: "Official faculty & student coordinator contacts TBA",
  },
  {
    id: "pixel-perfect",
    code: "T-02",
    characterId: "tokyo",
    performerName: "Tokyo",
    personaTitle: "The Disruptor",
    eventTitle: "Pixel Perfect",
    type: "Technical",
    tag: "Design & UI",
    discipline: "Design & Precision",
    briefing:
      "Official event description, visual design rounds, and evaluation criteria to be announced (TBA).",
    characterIntro:
      "Inspired by The Disruptor persona, this track challenges sharp visual execution, layout discipline, and decisive craft under timed conditions.",
    line: "Every pixel is calculated under pressure.",
    environmentId: "coding-lab",
    environmentName: "THE STUDIO TERMINAL",
    action: "DESIGN / REFINE / EXECUTE",
    promotionalAssetSrc: "",
    syntheticPreviewPaise: 10000,
    requiresTeam: false,
    entryFee: "TBA",
    teamSize: "TBA",
    eligibility: "TO BE ANNOUNCED",
    prizeDetails: "TO BE ANNOUNCED",
    rulesGuidelines: [
      "Official round structure, allowed tools, and judging parameters to be announced (TBA).",
      "Asset usage guidelines and time limits remain pending organizing team confirmation.",
    ],
    scheduleAndVenue: "Event Date, Timings & Studio Lab TBA",
    requiredMaterials: "TO BE ANNOUNCED (workstation & software rules pending)",
    coordinatorDetails: "Official faculty & student coordinator contacts TBA",
  },
  {
    id: "tech-titans",
    code: "B-03",
    characterId: "berlin",
    performerName: "Berlin",
    personaTitle: "The Commander",
    eventTitle: "Tech Titans",
    type: "Technical",
    tag: "Quiz & Logic",
    discipline: "Technical Command",
    briefing:
      "Official event description, round structure, and quiz guidelines to be announced (TBA).",
    characterIntro:
      "Inspired by The Commander persona, this track demands composure, analytical speed, and mastery across core computer science domains.",
    line: "Command the room with clarity and speed.",
    environmentId: "technical-quiz",
    environmentName: "THE COMMAND HALL",
    action: "ANALYZE / RESPOND / LEAD",
    promotionalAssetSrc: "",
    syntheticPreviewPaise: 10000,
    requiresTeam: true,
    entryFee: "TBA",
    teamSize: "TBA",
    eligibility: "TO BE ANNOUNCED",
    prizeDetails: "TO BE ANNOUNCED",
    rulesGuidelines: [
      "Official prelims, buzzer rounds, and tie-breaker rules to be announced (TBA).",
      "Electronic device policies and scoring rules remain pending confirmation.",
    ],
    scheduleAndVenue: "Event Date, Timings & Auditorium / Hall TBA",
    requiredMaterials: "TO BE ANNOUNCED",
    coordinatorDetails: "Official faculty & student coordinator contacts TBA",
  },
  {
    id: "innovatex",
    code: "R-04",
    characterId: "rio",
    performerName: "Rio",
    personaTitle: "The Innovator",
    eventTitle: "InnovateX",
    type: "Technical",
    tag: "Build Sprint",
    discipline: "Rapid Prototyping",
    briefing:
      "Official event description, problem domains, and prototype demo rules to be announced (TBA).",
    characterIntro:
      "Inspired by The Innovator persona, this track focuses on turning structured technical architecture into a live, demonstrable prototype.",
    line: "Turn raw architecture into a working prototype.",
    environmentId: "hackathon",
    environmentName: "THE SYSTEMS LAB",
    action: "ARCHITECT / BUILD / DEPLOY",
    promotionalAssetSrc: "",
    syntheticPreviewPaise: 25000,
    requiresTeam: true,
    entryFee: "TBA",
    teamSize: "TBA",
    eligibility: "TO BE ANNOUNCED",
    prizeDetails: "TO BE ANNOUNCED",
    rulesGuidelines: [
      "Official problem statements, sprint duration, and demo guidelines to be announced (TBA).",
      "Code originality and hardware/software stack rules remain pending confirmation.",
    ],
    scheduleAndVenue: "Event Date, Timings & Systems Lab TBA",
    requiredMaterials: "TO BE ANNOUNCED (laptop & tooling guidance pending)",
    coordinatorDetails: "Official faculty & student coordinator contacts TBA",
  },
  {
    id: "treasurebyte",
    code: "N-05",
    characterId: "nairobi",
    performerName: "Nairobi",
    personaTitle: "The Maker",
    eventTitle: "TreasureByte",
    type: "Non-technical",
    tag: "Logic Trail",
    discipline: "Campus Logic Trail",
    briefing:
      "Official event description, checkpoint structure, and clue guidelines to be announced (TBA).",
    characterIntro:
      "Inspired by The Maker persona, this track combines sharp observation, collaborative deduction, and puzzle-solving across campus checkpoints.",
    line: "Decode every clue together before time runs out.",
    environmentId: "project-expo",
    environmentName: "THE OPERATION GROUNDS",
    action: "DECODE / COLLABORATE / SOLVE",
    promotionalAssetSrc: "",
    syntheticPreviewPaise: 10000,
    requiresTeam: true,
    entryFee: "TBA",
    teamSize: "TBA",
    eligibility: "TO BE ANNOUNCED",
    prizeDetails: "TO BE ANNOUNCED",
    rulesGuidelines: [
      "Official checkpoint boundaries, clue verification, and team conduct rules to be announced (TBA).",
      "Fair-play and timing parameters remain pending organizing team confirmation.",
    ],
    scheduleAndVenue: "Event Date, Timings & Campus Checkpoints TBA",
    requiredMaterials: "TO BE ANNOUNCED",
    coordinatorDetails: "Official faculty & student coordinator contacts TBA",
  },
];

export const crew: CrewMember[] = canonicalOperations.map((op) => ({
  id: op.characterId,
  name: op.performerName,
  role: op.personaTitle,
  event: op.eventTitle,
  code: op.code,
  line: op.line,
  environment: op.environmentName,
  action: op.action,
}));

export const characterEnvironmentMap: Record<CrewMember["id"], EnvironmentId> = {
  professor: "paper-presentation",
  tokyo: "coding-lab",
  berlin: "technical-quiz",
  rio: "hackathon",
  nairobi: "project-expo",
};

export const events: EventItem[] = canonicalOperations.map((op) => ({
  id: op.id,
  name: op.eventTitle,
  type: op.type,
  owner: op.performerName,
  tag: op.tag,
  description: op.briefing,
  eligibility: "TO BE ANNOUNCED",
  teamSize: "TBA",
  rules: "TO BE ANNOUNCED",
  fee: "TBA",
  feePaise: null,
  syntheticPreviewPaise: op.syntheticPreviewPaise,
  pricingMode: "tba",
  requiresTeam: op.requiresTeam,
  schedule: "DATE & TIMINGS TBA",
  venue: "KPRIET · TBA",
}));

export const planningRoomEvents: PlanningEventCardConfig[] = canonicalOperations.map((op) => ({
  id: op.id,
  code: op.code,
  characterId: op.characterId,
  performerName: op.performerName,
  personaTitle: op.personaTitle,
  eventTitle: op.eventTitle,
  discipline: op.discipline,
  briefing: op.briefing,
  promotionalAssetSrc: op.promotionalAssetSrc,
  statusNote: "DETAILS TBA",
}));

export const introScenes: IntroScene[] = [
  {
    kicker: "KPRIET // 00:00",
    title: "The campus is quiet.",
    copy: "Establishing KPRIET campus grounds before the operation begins.",
    beat: "campus",
  },
  {
    kicker: "KPRIET PRESENTS · THE HEIST",
    title: BRAND_CONFIG.festivalName,
    copy: "One campus. Five disciplines. Every move calculated.",
    beat: "title",
  },
  {
    kicker: "LEAD 01 // THE STRATEGIST",
    title: "Professor arrives.",
    copy: "One campus. One plan. Every detail accounted for.",
    beat: "professor",
  },
  {
    kicker: "SPECIALIST 02 // THE DISRUPTOR",
    title: "Tokyo enters the studio terminal.",
    copy: "Every pixel is calculated under pressure.",
    beat: "tokyo",
  },
  {
    kicker: "SPECIALIST 03 // THE COMMANDER",
    title: "Berlin takes the command hall.",
    copy: "Command the room with clarity and speed.",
    beat: "berlin",
  },
  {
    kicker: "SPECIALIST 04 // THE INNOVATOR",
    title: "Rio boots the systems lab.",
    copy: "Turn raw architecture into a working prototype.",
    beat: "rio",
  },
  {
    kicker: "SPECIALIST 05 // THE MAKER",
    title: "Nairobi completes the crew.",
    copy: "Decode every clue together before time runs out.",
    beat: "nairobi",
  },
  {
    kicker: "PHASE 03 // SYNCHRONIZED APPROACH",
    title: "The crew moves in.",
    copy: "Past the gates. Toward the operation.",
    beat: "walk",
  },
  {
    kicker: "PHASE 04 // CAMPUS ARRIVAL",
    title: "KPRIET is the target.",
    copy: "Five events. One vision.",
    beat: "arrival",
  },
];

export const timelinePhases = [
  {
    phase: "On-Campus Check-in & Verification",
    time: "MORNING · TIME TBA",
    note: "Badge issuance and desk verification at KPRIET.",
  },
  {
    phase: "Inaugural Briefing",
    time: "MORNING · TIME TBA",
    note: "Department of CSE welcome and symposium protocol briefing.",
  },
  {
    phase: "Core Technical Operations",
    time: "FORENOON · TIME TBA",
    note: "PapersPark, Pixel Perfect, Tech Titans, and InnovateX rounds.",
  },
  {
    phase: "TreasureByte & Final Evaluations",
    time: "AFTERNOON · TIME TBA",
    note: "Campus trail checkpoints and jury evaluations.",
  },
  {
    phase: "Valedictory Assembly",
    time: "EVENING · TIME TBA",
    note: "Closing address and official recognitions.",
  },
] as const;

export const faqItems = [
  {
    question: "Who can participate in the symposium?",
    answer:
      "Official eligibility criteria, department guidelines, and inter-collegiate participation rules will be published by the KPRIET Department of CSE organizing team (currently TBA).",
  },
  {
    question: "When are registration fees, rules, and prizes announced?",
    answer:
      "Official symposium dates, event fees, prize pools, round rules, and exact timings are marked TBA pending institutional confirmation by KPRIET.",
  },
  {
    question: "Can participants join multiple events?",
    answer:
      "Multi-event registration flexibility depends on the finalized round schedule. Once official timings are published, slot compatibility will be confirmed.",
  },
  {
    question: "Where is the venue located and who can I contact?",
    answer:
      "The event takes place at KPR Institute of Engineering and Technology, Avinashi Road, Arasur, Coimbatore. Official coordinator phone numbers and helpdesk emails will be published shortly (TBA).",
  },
] as const;

export const registrationFieldSpecs: Record<RegistrationFieldSpec["id"], RegistrationFieldSpec> = {
  fullName: {
    id: "fullName",
    label: "Full name",
    placeholder: "Enter participant name",
    required: true,
    enabled: true,
  },
  email: {
    id: "email",
    label: "Email address",
    placeholder: "name@example.com",
    required: true,
    enabled: true,
  },
  phone: {
    id: "phone",
    label: "Mobile number",
    placeholder: "10-digit mobile number",
    required: true,
    enabled: true,
    validationPattern: "^(\\+?91[-\\s]?)?[6-9]\\d{9}$",
  },
  college: {
    id: "college",
    label: "College name",
    placeholder: "Institution name",
    required: true,
    enabled: true,
  },
  department: {
    id: "department",
    label: "Department",
    placeholder: "e.g. CSE / ECE / AI&DS",
    required: true,
    enabled: true,
  },
  yearOfStudy: {
    id: "yearOfStudy",
    label: "Year of study",
    placeholder: "Select year",
    required: true,
    enabled: true,
  },
  teamName: {
    id: "teamName",
    label: "Team name",
    placeholder: "Enter squad or team title",
    required: true,
    enabled: true,
  },
  teamMembersCount: {
    id: "teamMembersCount",
    label: "Team size",
    placeholder: "1",
    required: true,
    enabled: true,
  },
};

export const yearOfStudyOptions = [
  "I Year",
  "II Year",
  "III Year",
  "IV Year",
  "PG / Other",
] as const;

// Explicitly synthetic discount codes for frontend fee-calculator testing only
export const syntheticDiscountRules = [
  { code: "SYNTH10", percent: 10 },
  { code: "KPRIET20", percent: 20 },
] as const;
