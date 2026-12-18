import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { allow, recordFailure, MAX_FAILED_PER_MIN } = await import("@/lib/rateLimit");

describe("guessing protection", () => {
  it("never blocks many patients sharing one IP who use real references", () => {
    const now = 1_000_000;
    for (let i = 0; i < 200; i++) expect(allow("clinic-wifi", now)).toBe(true);
  });

  it("blocks an IP after repeated unknown references, then lets it try again a minute later", () => {
    const now = 2_000_000;
    for (let i = 0; i < MAX_FAILED_PER_MIN; i++) {
      expect(allow("guesser", now)).toBe(true);
      recordFailure("guesser", now);
    }
    expect(allow("guesser", now)).toBe(false);
    expect(allow("guesser", now + 61_000)).toBe(true);
  });
});
