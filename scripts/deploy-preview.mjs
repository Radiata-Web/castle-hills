#!/usr/bin/env node
/**
 * Upload a Worker version, then promote that same version to 100%.
 *
 * `wrangler versions deploy --yes` with no version-spec keeps the *current*
 * traffic split (defaults), so a bare upload+deploy leaves preview on the
 * previous Active Deployment. Capture the upload's version_id and deploy it.
 */
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

function runWrangler(args, { outputFile } = {}) {
  const env = { ...process.env };
  if (outputFile) env.WRANGLER_OUTPUT_FILE_PATH = outputFile;

  const result = spawnSync("pnpm", ["exec", "wrangler", ...args], {
    stdio: "inherit",
    env,
    shell: false,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function parseVersionId(raw) {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const record = JSON.parse(lines[i]);
      if (record?.type === "version-upload" && typeof record.version_id === "string") {
        return record.version_id;
      }
      if (typeof record?.version_id === "string") {
        return record.version_id;
      }
    } catch {
      // skip non-JSON lines
    }
  }
  return null;
}

const tmp = await mkdtemp(path.join(tmpdir(), "ch-preview-deploy-"));
const outputFile = path.join(tmp, "wrangler-output.json");

try {
  runWrangler(
    [
      "versions",
      "upload",
      "--preview-alias",
      "ballpark",
      "--keep-vars",
      "--message",
      "preview-upload",
    ],
    { outputFile },
  );

  const raw = await readFile(outputFile, "utf8");
  const versionId = parseVersionId(raw);
  if (!versionId) {
    console.error(
      "[deploy-preview] Could not parse version_id from wrangler output file.",
    );
    console.error(raw.slice(0, 2000) || "(empty output file)");
    process.exit(1);
  }

  console.log(`[deploy-preview] Promoting version ${versionId} @ 100%`);
  runWrangler([
    "versions",
    "deploy",
    `${versionId}@100%`,
    "--yes",
    "--message",
    `Promote preview-upload ${versionId}`,
  ]);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
