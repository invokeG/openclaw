import fs from "node:fs";
import path from "node:path";
import { resolveStateDir } from "../config/paths.js";

export type PetActivity =
  | "planning"
  | "processing"
  | "writing"
  | "cron_running"
  | "heartbeat"
  | "tool_invoking"
  | "responding";

type PetActivityPayload = {
  activity: PetActivity;
  detail?: string;
  runId?: string;
  sessionKey?: string;
  ts: number;
  meta?: Record<string, unknown>;
};

const PET_ACTIVITY_FILENAME = "pet-activity.json";
const SAME_ACTIVITY_DEBOUNCE_MS = 350;
let lastWriteKey = "";
let lastWriteAt = 0;

export function updatePetActivity(params: {
  activity: PetActivity;
  detail?: string;
  runId?: string;
  sessionKey?: string;
  meta?: Record<string, unknown>;
}) {
  const now = Date.now();
  const key = [
    params.activity,
    params.detail ?? "",
    params.runId ?? "",
    params.sessionKey ?? "",
  ].join("|");
  if (key === lastWriteKey && now - lastWriteAt < SAME_ACTIVITY_DEBOUNCE_MS) {
    return;
  }

  const payload: PetActivityPayload = {
    activity: params.activity,
    detail: params.detail,
    runId: params.runId,
    sessionKey: params.sessionKey,
    ts: now,
    meta: params.meta,
  };

  try {
    const stateDir = resolveStateDir();
    fs.mkdirSync(stateDir, { recursive: true });
    const outPath = path.join(stateDir, PET_ACTIVITY_FILENAME);
    const tmpPath = `${outPath}.tmp`;
    fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
    fs.renameSync(tmpPath, outPath);
    lastWriteKey = key;
    lastWriteAt = now;
  } catch {
    // Best effort only: pet UI should never break gateway flow.
  }
}
