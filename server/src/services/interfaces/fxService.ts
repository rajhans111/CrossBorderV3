import type { Currency, FxQuote } from "@xinto/types";

export interface FxServiceInterface {
  quote(amount: number, currency: Currency): FxQuote;
}
