export type View = "home" | "about" | "events" | "schedule" | "contact" | "event" | "register" | "pass" | "login" | "participant" | "admin" | "volunteer" | "member";

export type EventType = "Technical" | "Non-technical";

export type CharacterId = "professor" | "tokyo" | "berlin" | "rio" | "nairobi";

export type CharacterAssetPurpose =
  | "portraits"
  | "full-body"
  | "cutouts"
  | "expressions"
  | "motion/walk"
  | "motion/idle"
  | "motion/breathing"
  | "motion/academic"
  | "models";

export type CharacterAnimationClip =
  | "idle"
  | "walk"
  | "breathing"
  | "head_turn"
  | "hand_gestures"
  | "academic_start"
  | "academic_action"
  | "academic_resolve";

export type CharacterPoseState =
  | "neutral"
  | "focused"
  | "confident"
  | "start"
  | "action"
  | "resolve";

export type PermissionStatus = "pending" | "approved" | "restricted";

export type ViewportProfile = "desktop" | "mobile";

export type PaymentStatus = "created" | "pending" | "failed" | "expired" | "verified" | "refunded";

export type PricingMode = "tba" | "free" | "per_participant" | "per_team";

export type EnvironmentId =
  | "campus"
  | "paper-presentation"
  | "coding-lab"
  | "technical-quiz"
  | "hackathon"
  | "project-expo";

export interface CrewMember {
  id: CharacterId;
  name: string;
  role: string;
  event: string;
  code: string;
  line: string;
  environment: string;
  action: string;
}

export interface EventItem {
  id: string;
  name: string;
  type: EventType;
  owner: string;
  tag: string;
  description: string;
  eligibility: string;
  teamSize: string;
  rules: string;
  fee: string;
  feePaise: number | null;
  syntheticPreviewPaise: number;
  pricingMode: PricingMode;
  requiresTeam: boolean;
  schedule: string;
  venue: string;
}

export interface IntroScene {
  kicker: string;
  title: string;
  copy: string;
  beat:
    | "campus"
    | "title"
    | "professor"
    | "tokyo"
    | "berlin"
    | "rio"
    | "nairobi"
    | "crew"
    | "walk"
    | "arrival";
}

export interface CharacterPermissionRecord {
  permissionStatus: PermissionStatus;
  approvedPurposes: CharacterAssetPurpose[];
  licenseRef: string | null;
  source?: string;
  notes?: string;
}

export interface CharacterAssetManifest {
  version: number;
  status: "authorized-source-assets-pending" | "approved" | string;
  characters: CharacterId[];
  permissions?: Partial<Record<CharacterId, CharacterPermissionRecord>>;
  assets?: Partial<Record<CharacterId, Partial<Record<CharacterAssetPurpose, string>>>>;
  requiredFoldersPerCharacter: Record<string, string>;
  priority: {
    essential: string[];
    optional: string[];
  };
  naming: string;
  mobileNaming?: string;
  note?: string;
}

export interface CharacterMediaCandidate {
  purpose: CharacterAssetPurpose;
  src: string;
  avifSrc?: string;
  webpSrc?: string;
  fallbackSrc?: string;
  mimeType?: string;
}

export interface CharacterAssetResolution {
  characterId: CharacterId;
  purpose: CharacterAssetPurpose;
  state: "pending" | "ready" | "error";
  authorized: boolean;
  permissionStatus: PermissionStatus;
  licenseRef: string | null;
  resolvedSrc: string | null;
  avifSrc: string | null;
  webpSrc: string | null;
  fallbackSrc: string | null;
  mobileSrc: string | null;
  isMobileVariant: boolean;
  modelSrc: string | null;
  motionSrc: string | null;
  motionMp4Src: string | null;
  motionPosterSrc: string | null;
  errorReason: string | null;
  note: string;
}

export interface PreloadProgress {
  total: number;
  loaded: number;
  failed: number;
  ratio: number;
}

export interface EnvironmentLayerSpec {
  wide: string;
  midground?: string;
  foreground?: string;
  contactShadow?: string;
  mobile?: string;
  permissionStatus: PermissionStatus;
  isActualKprietPhoto: boolean;
}

export interface EnvironmentManifest {
  version: number;
  status: "approved-kpriet-photography-pending" | "approved" | string;
  environments: Record<EnvironmentId, EnvironmentLayerSpec>;
  note?: string;
}

export interface EnvironmentAssetResolution {
  environmentId: EnvironmentId;
  state: "placeholder" | "ready" | "error";
  authorized: boolean;
  isActualKprietPhoto: boolean;
  backgroundSrc: string;
  midgroundSrc: string | null;
  foregroundSrc: string | null;
  contactShadowSrc: string | null;
  mobileSrc: string | null;
  note: string;
}

export interface RegistrationFieldSpec {
  id:
    | "fullName"
    | "email"
    | "phone"
    | "college"
    | "department"
    | "yearOfStudy"
    | "teamName"
    | "teamMembersCount";
  label: string;
  placeholder: string;
  required: boolean;
  enabled: boolean;
  validationPattern?: string;
}

export interface TeamMemberEntry {
  fullName: string;
  college: string;
  department: string;
  yearOfStudy: string;
  email: string;
  phone: string;
}

export interface RegistrationFormState {
  fullName: string;
  email: string;
  college: string;
  phone: string;
  department: string;
  yearOfStudy: string;
  teamName: string;
  teamMembersCount: number;
  teamMembers?: TeamMemberEntry[];
  selectedEvents: string[];
  payment: PaymentStatus;
  txReference: string;
  registrationRef: string;
}
