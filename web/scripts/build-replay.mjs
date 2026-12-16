#!/usr/bin/env node
// Converts contracts/demo-results.json (written by contracts/scripts/
// demo-scenario.ts after a successful scripted BSC testnet run) into
// web/lib/replay-data.json, which powers the "Watch recorded run" replay.
//
// Usage: cd web && npm run replay:build
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const resultsPath = process.argv[2] ?? resolve(here, "../../contracts/demo-results.json");
const outPath = resolve(here, "../lib/replay-data.json");

if (!existsSync(resultsPath)) {
  console.error(`No demo results found at ${resultsPath}`);
  console.error("Run the scripted demo first: cd contracts && npm run demo:bsc");
  process.exit(1);
}

const raw = JSON.parse(readFileSync(resultsPath, "utf8"));
const steps = Array.isArray(raw.steps) ? raw.steps : [];

function find(prefix) {
  return steps.find((s) => typeof s.step === "string" && s.step.startsWith(prefix));
}

const reg = find("1)");
const a = find("2)");
const b = find("3)");
const acl = find("4)");
const audit = find("5)");

if (!reg || !a || !b || !audit) {
  console.error("demo-results.json is missing expected steps (1)..5). Nothing written.");
  process.exit(1);
}

const out = {
  recorded: true,
  recordedAt: new Date().toISOString(),
  assetId: raw.assetId ?? "",
  cap: "100",
  steps: [
    {
      kind: "register",
      who: "Attester",
      tx: reg.tx ?? "",
      sentence: "The attester registered the asset with an encrypted cap of 100. The cap is unreadable on-chain.",
    },
    {
      kind: "pledge",
      who: "A",
      accepted: a.decision === true,
      tx: a.tx ?? "",
      sentence:
        a.decision === true
          ? "Lender A pledged an encrypted amount. The contract checked it against the cap and accepted it. Only A can decrypt this outcome."
          : "Lender A pledged an encrypted amount. The contract rejected it.",
    },
    {
      kind: "pledge",
      who: "B",
      accepted: b.decision === true,
      tx: b.tx ?? "",
      sentence:
        b.decision === false
          ? "Lender B pledged an encrypted amount. The contract rejected it and nothing moved. B learned nothing about Lender A."
          : "Lender B pledged an encrypted amount. The contract accepted it.",
    },
    {
      kind: "acl",
      who: "B",
      sentence: acl
        ? "Lender B tried to read Lender A's pledge. The permissions layer blocked the decryption."
        : "",
    },
    {
      kind: "audit",
      who: "Auditor",
      total: audit.total ?? "",
      sentence: `The auditor decrypted the running total: ${audit.total ?? "?"}. Individual pledges stay encrypted.`,
    },
  ].filter((s) => s.sentence !== ""),
};

writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${outPath} (${out.steps.length} steps, recorded ${out.recordedAt})`);
