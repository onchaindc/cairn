import recorded from "./replay-data.json";

// Replay mode (judge insurance): the real scripted Task 3 run from BSC
// testnet, with actual tx hashes and BscScan links. The data file is produced
// from contracts/demo-results.json by `npm run replay:build` (web/scripts/
// build-replay.mjs) after the scripted demo run lands. Until then
// `recorded` is false and the UI explains that honestly instead of faking
// hashes.
export interface ReplayStep {
  kind: "register" | "pledge" | "acl" | "audit";
  who: string;
  accepted?: boolean;
  total?: string;
  tx?: string;
  sentence: string;
}

export interface ReplayRun {
  recorded: boolean;
  recordedAt: string;
  assetId: string;
  cap: string;
  steps: ReplayStep[];
}

export const REPLAY_RUN: ReplayRun = recorded as ReplayRun;
