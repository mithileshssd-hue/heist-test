/**
 * Centralized branding and visual palette configuration for PENTAFEST'26 — THE HEIST.
 * Keeps festival identity, institution naming, and design tokens synchronized across
 * intro, planning room, homepage, event catalog, registration vault, pass, and dashboards.
 */
export const BRAND_CONFIG = {
  festivalName: "PENTAFEST'27",
  themeName: "THE HEIST",
  fullTitle: "PENTAFEST'27 — THE HEIST",
  shortCode: "PF27",
  institution: "KPR Institute of Engineering and Technology",
  institutionShort: "KPRIET",
  institutionUpper: "KPR INSTITUTE OF ENGINEERING AND TECHNOLOGY",
  department: "Department of Computer Science and Engineering",
  departmentShort: "Dept. of CSE",
  departmentUpper: "DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING",
  tagline: "FIVE EVENTS. ONE VISION.",
  copyrightYear: "2026",
  registrationRefPrefix: "PF27-",
  tokenPrefix: "PF27-PASS-",
  colors: {
    primary: "#E50914",
    background: "#080808",
    secondary: "#800000",
    gold: "#D4AF37",
    amber: "#C87528",
    text: "#F5F5F5",
  },
} as const;
