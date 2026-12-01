import { setTimeout as sleep } from "node:timers/promises";

const ONE_MINUTE_MS = 60_000;

export interface RequestPacer {
  waitForTurn: () => Promise<void>;
}

interface RequestPacerOptions {
  requestsPerMinute: number;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}

export function createRequestPacer({
  requestsPerMinute,
  now = () => Date.now(),
  wait = (ms) => sleep(ms),
}: RequestPacerOptions): RequestPacer {
  const spacingMs = Math.ceil(ONE_MINUTE_MS / requestsPerMinute);
  let nextTurnAt = 0;

  return {
    waitForTurn: async () => {
      const turnAt = Math.max(now(), nextTurnAt);
      nextTurnAt = turnAt + spacingMs;
      const delayMs = turnAt - now();
      if (delayMs > 0) await wait(delayMs);
    },
  };
}
