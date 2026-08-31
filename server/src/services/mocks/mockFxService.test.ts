import { describe, expect, it } from "vitest";
import { mockFxService } from "./mockFxService.js";

const BASE_RATE = 63;
const JITTER = 0.4;

describe("mockFxService.quote", () => {
  it("keeps the SGD/INR rate within its documented jitter band", () => {
    for (let i = 0; i < 20; i += 1) {
      const quote = mockFxService.quote(50_000, "SGD");
      expect(quote.currency).toBe("SGD");
      const epsilon = 0.01;
      expect(quote.rateToInr).toBeGreaterThanOrEqual(BASE_RATE - JITTER - epsilon);
      expect(quote.rateToInr).toBeLessThanOrEqual(BASE_RATE + JITTER + epsilon);
    }
  });

  it("always reports Xinto's transparent 0.5% spread", () => {
    const quote = mockFxService.quote(50_000, "SGD");
    expect(quote.spreadPct).toBe(0.5);
  });

  it("computes netInr as amount at the 0.5%-spread rate, minus the flat fee", () => {
    const amount = 50_000;
    const quote = mockFxService.quote(amount, "SGD");
    const expectedNet = Math.round((amount * quote.rateToInr * (1 - 0.005) - quote.feeInr) * 100) / 100;
    expect(quote.netInr).toBeCloseTo(expectedNet, 2);
  });

  it("computes savedVsBankInr as netInr minus what a 3.5%-spread bank would have paid", () => {
    const amount = 50_000;
    const quote = mockFxService.quote(amount, "SGD");
    const bankInr = amount * quote.rateToInr * (1 - 0.035);
    const expectedSaved = Math.round((quote.netInr - bankInr) * 100) / 100;
    expect(quote.savedVsBankInr).toBeCloseTo(expectedSaved, 2);
  });

  it("shows a positive saving vs. bank for realistic trade order sizes", () => {
    const quote = mockFxService.quote(50_000, "SGD");
    expect(quote.savedVsBankInr).toBeGreaterThan(0);
  });
});
