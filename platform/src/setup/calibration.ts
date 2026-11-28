import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The benchmark calibration (results/quixbugs/calibration.json, copied into dist/calibrations at build time).
// It is shown for information only and is NEVER delivered to repositories: a guarantee measured on a benchmark
// does not carry over to another repository (the thesis's exchangeability condition). Repositories set up
// through the platform label fixes and merge nothing until they have a calibration built for them.
export const SHARED_REF = "shared-v1";
export const CALIBRATION_PATH = ".keel/calibration.json";

export interface SharedCalibration { ref: string; n: number; source: string; fingerprint: string; json: string }

const here = dirname(fileURLToPath(import.meta.url));
const candidates = (ref: string) => [join(here, "..", "calibrations", `${ref}.json`), join(here, "calibrations", `${ref}.json`),  // dist/ or the deploy bundle
   join(here, "..", "..", "..", "results", "quixbugs", "calibration.json")];

let cached: SharedCalibration | null | undefined;
export function sharedCalibration(file?: string): SharedCalibration | null {
  if (file === undefined && cached !== undefined) return cached;
  const path = file ?? candidates(SHARED_REF).find(existsSync);
  let out: SharedCalibration | null = null;
  if (path && existsSync(path)) {
    try {
      const json = readFileSync(path, "utf8"), d = JSON.parse(json);
      if (!d.simulated && Array.isArray(d.scores) && d.scores.length && typeof d.fingerprint === "string")
        out = { ref: SHARED_REF, n: d.scores.length, source: String(d.source || "benchmark"), fingerprint: d.fingerprint, json };
    } catch { out = null; }
  }
  if (file === undefined) cached = out;
  return out;
}
