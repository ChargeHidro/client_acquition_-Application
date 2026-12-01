import { describe, expect, it } from "vitest";
import { createRequestPacer } from "./request-pacer.ts";

function fakeClock() {
  let time = 1_000_000;
  const waits: number[] = [];
  return {
    waits,
    now: () => time,
    wait: (ms: number) => {
      waits.push(ms);
      time += ms;
      return Promise.resolve();
    },
    advance: (ms: number) => {
      time += ms;
    },
  };
}

describe("request pacer", () => {
  it("spaces requests evenly across the minute", async () => {
    const clock = fakeClock();
    const pacer = createRequestPacer({ requestsPerMinute: 10, now: clock.now, wait: clock.wait });

    await pacer.waitForTurn();
    await pacer.waitForTurn();
    await pacer.waitForTurn();

    expect(clock.waits).toEqual([6_000, 6_000]);
  });

  it("does not wait when enough time has passed", async () => {
    const clock = fakeClock();
    const pacer = createRequestPacer({ requestsPerMinute: 10, now: clock.now, wait: clock.wait });

    await pacer.waitForTurn();
    clock.advance(7_000);
    await pacer.waitForTurn();

    expect(clock.waits).toEqual([]);
  });

  it("gives concurrent callers separate turns", async () => {
    const clock = fakeClock();
    const pacer = createRequestPacer({ requestsPerMinute: 20, now: () => 0, wait: clock.wait });

    await Promise.all([pacer.waitForTurn(), pacer.waitForTurn(), pacer.waitForTurn()]);

    expect(clock.waits).toEqual([3_000, 6_000]);
  });
});
