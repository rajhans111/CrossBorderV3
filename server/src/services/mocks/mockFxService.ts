import type { Currency, FxQuote } from "@xinto/types";
import type { FxServiceInterface } from "../interfaces/fxService.js";
import { round2 } from "../../util/money.js";

// Approximate, fictional demo SGD/INR base rate with a small per-quote
// jitter — PRD F6.1/F6.2 (FX rate lock is a stub; conversion always runs).
const BASE_RATE_TO_INR = 63;
const RATE_JITTER = 0.4;

const XINTO_SPREAD_PCT = 0.5; // PRD F1.2 problem statement: banks charge 3-4%, Xinto charges far less.
const BANK_SPREAD_PCT = 3.5;
const FLAT_FEE_INR = 99;

export const mockFxService: FxServiceInterface = {
  quote(amount: number, currency: Currency): FxQuote {
    const jitter = (Math.random() * 2 - 1) * RATE_JITTER;
    const rateToInr = round2(BASE_RATE_TO_INR + jitter);

    const xintoNetRate = rateToInr * (1 - XINTO_SPREAD_PCT / 100);
    const grossInr = amount * xintoNetRate;
    const feeInr = FLAT_FEE_INR;
    const netInr = round2(grossInr - feeInr);

    const bankNetRate = rateToInr * (1 - BANK_SPREAD_PCT / 100);
    const bankInr = amount * bankNetRate;
    const savedVsBankInr = round2(netInr - bankInr);

    return {
      currency,
      rateToInr,
      spreadPct: XINTO_SPREAD_PCT,
      feeInr,
      netInr,
      savedVsBankInr,
    };
  },
};
