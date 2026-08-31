import type { Exporter, VirtualAccount } from "@xinto/types";
import type { Store } from "../store/store.js";
import { ValidationError } from "../errors.js";

export interface OnboardingProfile {
  companyName: string;
  gstin: string;
  iec: string;
  msmeUdyam: string;
  city: string;
  industry: string;
  directorName: string;
  directorPan: string;
  bankAccountNo: string;
  ifsc: string;
  bankName: string;
}

export interface OnboardingInput extends OnboardingProfile {
  /** The virtual SGD account to provision — Phase 1 MVP is single-currency (F2.1). */
  virtualAccount: Omit<VirtualAccount, "id">;
}

const REQUIRED_FIELDS: (keyof OnboardingProfile)[] = [
  "companyName",
  "gstin",
  "iec",
  "city",
  "industry",
  "directorName",
  "directorPan",
  "bankAccountNo",
  "ifsc",
  "bankName",
];

function assertValidProfile(input: OnboardingProfile): void {
  for (const field of REQUIRED_FIELDS) {
    if (!input[field]?.trim()) {
      throw new ValidationError(`"${field}" is required`);
    }
  }
}

/**
 * The business step this whole app is built around: an exporter completes
 * onboarding (business registration, director KYC, bank account linking —
 * PRD F1.1-F1.3), and that — not server boot — is what provisions their
 * virtual SGD account (F2.1) and links it to the exporter. KYC is
 * auto-approved in this demo, per spec. The newly created exporter also
 * becomes "the" exporter the rest of the app reflects (Store.createExporter
 * sets it as current) since there's no real login/session to pick one.
 */
export function completeOnboarding(store: Store, input: OnboardingInput): Exporter {
  assertValidProfile(input);

  const account = store.createVirtualAccount(input.virtualAccount);

  const exporter = store.createExporter({
    companyName: input.companyName,
    gstin: input.gstin,
    iec: input.iec,
    msmeUdyam: input.msmeUdyam,
    city: input.city,
    industry: input.industry,
    kycStatus: "Approved",
    directorName: input.directorName,
    directorPan: input.directorPan,
    bankAccountNo: input.bankAccountNo,
    ifsc: input.ifsc,
    bankName: input.bankName,
    virtualAccountId: account.id,
  });

  store.addAuditEvent({
    event: "onboarding.completed",
    actor: "system",
    entity: `Exporter:${exporter.companyName}`,
    privileged: true,
    beforeState: { kycStatus: "Pending", virtualAccount: null },
    afterState: { kycStatus: "Approved", virtualAccount: `${account.currency}:${account.accountNo}` },
    evidence: "onboarding wizard completed — business, director KYC, and bank account steps confirmed",
  });

  return exporter;
}

/**
 * Generates a fresh, unique demo virtual SGD account number for a newly
 * onboarded exporter — every real onboarding gets its own account (PRD
 * F2.1: "Account assigned to exporter"), never a shared or reused one.
 */
function provisionSgdAccount(store: Store): Omit<VirtualAccount, "id"> {
  const existing = new Set(store.getAllVirtualAccounts().map((a) => a.accountNo));
  let accountNo: string;
  do {
    accountNo = `SGD${Math.floor(1_000_000_000 + Math.random() * 9_000_000_000)}`;
  } while (existing.has(accountNo));

  return {
    currency: "SGD",
    accountNo,
    bankName: "MAS Partner Bank (Demo)",
    swift: "XINT0SGSXXX",
    escrowBalance: 0,
  };
}

/**
 * Onboards a brand-new exporter from the wizard: validates the submitted
 * profile, provisions a fresh unique virtual SGD account for them (never
 * reusing or editing a prior exporter's account), and switches the app's
 * single-workspace view over to them.
 */
export function onboardExporter(store: Store, input: OnboardingProfile): Exporter {
  return completeOnboarding(store, { ...input, virtualAccount: provisionSgdAccount(store) });
}
