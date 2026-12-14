import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const CHAR_DIR = path.join(PUBLIC_DIR, "assets", "characters");
const ENV_DIR = path.join(PUBLIC_DIR, "assets", "environments");
const HERO_DIR = path.join(PUBLIC_DIR, "assets", "hero");
const MODELS_DIR = path.join(PUBLIC_DIR, "assets", "models");
const PERFORMERS_DIR = path.join(PUBLIC_DIR, "assets", "performers");
const VIDEOS_DIR = path.join(PUBLIC_DIR, "videos");

const CHARACTERS = ["professor", "tokyo", "berlin", "rio", "nairobi"];
const PURPOSES = [
  "portraits",
  "full-body",
  "cutouts",
  "expressions",
  "motion/walk",
  "motion/idle",
  "motion/breathing",
  "motion/academic",
  "models",
];

const SUPPORTED_FORMATS = {
  portraits: [".webp", ".avif", ".png"],
  "full-body": [".webp", ".avif", ".png"],
  cutouts: [".webp", ".avif", ".png"],
  expressions: [".webp", ".avif", ".png"],
  "motion/walk": [".webm", ".mp4"],
  "motion/idle": [".webm", ".mp4"],
  "motion/breathing": [".webm", ".mp4"],
  "motion/academic": [".webm", ".mp4"],
  models: [".glb"],
  environments: [".avif", ".webp", ".png"],
  videos: [".webm", ".mp4"],
};

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    return { __error: String(err) };
  }
}

function listFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function main() {
  const charManifestPath = path.join(CHAR_DIR, "asset-manifest.json");
  const envManifestPath = path.join(ENV_DIR, "environment-manifest.json");
  const charManifest = readJsonSafe(charManifestPath);
  const envManifest = readJsonSafe(envManifestPath);

  const report = {
    checkedAt: new Date().toISOString(),
    characterManifest: {
      path: path.relative(ROOT, charManifestPath),
      status: charManifest.status ?? "missing",
      valid: !charManifest.__error && Array.isArray(charManifest.characters),
    },
    environmentManifest: {
      path: path.relative(ROOT, envManifestPath),
      status: envManifest.status ?? "missing",
      valid: !envManifest.__error && Boolean(envManifest.environments),
    },
    characters: {},
    environments: {},
    fallbacks: {
      performersWebp: listFiles(PERFORMERS_DIR)
        .filter((f) => f.endsWith(".webp"))
        .map((f) => path.relative(PUBLIC_DIR, f).replace(/\\/g, "/")),
      introVideos: listFiles(VIDEOS_DIR)
        .filter((f) => SUPPORTED_FORMATS.videos.includes(path.extname(f).toLowerCase()))
        .map((f) => ({
          file: path.relative(PUBLIC_DIR, f).replace(/\\/g, "/"),
          sizeBytes: fs.statSync(f).size,
        })),
      heroPosters: listFiles(HERO_DIR)
        .filter((f) => !f.endsWith(".md"))
        .map((f) => path.relative(PUBLIC_DIR, f).replace(/\\/g, "/")),
      optionalModels: listFiles(MODELS_DIR)
        .filter((f) => f.endsWith(".glb"))
        .map((f) => path.relative(PUBLIC_DIR, f).replace(/\\/g, "/")),
    },
    blockers: [],
  };

  for (const charId of CHARACTERS) {
    const perm = charManifest.permissions?.[charId] ?? {
      permissionStatus: "pending",
      approvedPurposes: [],
      licenseRef: null,
    };
    const charReport = {
      permissionStatus:
        charManifest.status === "approved" ? perm.permissionStatus : "pending",
      licenseRef: perm.licenseRef ?? null,
      purposes: {},
      missingEssential: [],
      unsupportedFiles: [],
    };

    for (const purpose of PURPOSES) {
      const folder = path.join(CHAR_DIR, charId, ...purpose.split("/"));
      const files = listFiles(folder);
      const allowedExts = SUPPORTED_FORMATS[purpose];
      const validFiles = files.filter((f) =>
        allowedExts.includes(path.extname(f).toLowerCase()),
      );
      const badFiles = files.filter(
        (f) => !allowedExts.includes(path.extname(f).toLowerCase()),
      );
      charReport.unsupportedFiles.push(
        ...badFiles.map((f) => path.relative(PUBLIC_DIR, f).replace(/\\/g, "/")),
      );
      charReport.purposes[purpose] = {
        fileCount: validFiles.length,
        files: validFiles.map((f) => path.relative(PUBLIC_DIR, f).replace(/\\/g, "/")),
      };
      if (purpose !== "models" && validFiles.length === 0) {
        charReport.missingEssential.push(purpose);
      }
    }

    report.characters[charId] = charReport;
    if (charReport.permissionStatus !== "approved" || charReport.missingEssential.length > 0) {
      report.blockers.push(
        `${charId}: permission=${charReport.permissionStatus}, missing=${charReport.missingEssential.length} essential asset categories`,
      );
    }
  }

  for (const [envId, spec] of Object.entries(envManifest.environments ?? {})) {
    const urls = [spec.wide, spec.midground, spec.foreground, spec.contactShadow, spec.mobile].filter(
      Boolean,
    );
    const existing = urls.filter((u) => fs.existsSync(path.join(PUBLIC_DIR, u.replace(/^\//, ""))));
    report.environments[envId] = {
      permissionStatus:
        envManifest.status === "approved" ? spec.permissionStatus : "pending",
      isActualKprietPhoto: Boolean(spec.isActualKprietPhoto),
      expectedCount: urls.length,
      foundCount: existing.length,
    };
    if (existing.length === 0) {
      report.blockers.push(`environment/${envId}: no approved plates found on disk`);
    }
  }

  const outJson = process.argv.includes("--json");
  if (outJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log("=== PENTAFEST'26 Asset Validation Report ===");
    console.log(`Checked: ${report.checkedAt}`);
    console.log(`Character manifest: ${report.characterManifest.status}`);
    console.log(`Environment manifest: ${report.environmentManifest.status}`);
    console.log(`Fallback performer WebPs: ${report.fallbacks.performersWebp.length}`);
    console.log(`Fallback intro videos: ${report.fallbacks.introVideos.length}`);
    console.log(`Hero posters supplied: ${report.fallbacks.heroPosters.length}`);
    console.log(`Standalone GLB models: ${report.fallbacks.optionalModels.length}`);
    console.log(`Blockers (${report.blockers.length}):`);
    for (const b of report.blockers) {
      console.log(`  - ${b}`);
    }
  }
}

main();
