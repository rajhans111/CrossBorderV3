import type { Exporter, VirtualAccount } from "@xinto/types";
import type { Store } from "../store/store.js";
import { NotFoundError, ValidationError } from "../errors.js";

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
 * auto-approved in this demo, per spec.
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
 * Lets the already-onboarded demo exporter resubmit the wizard with new
 * business/director/bank details — an edit to the singleton exporter
 * profile, not a second exporter (this is a single-tenant demo: trade
 * orders/escrow are all scoped to "the" exporter). The virtual SGD account
 * is provisioned once at initial onboarding and stays linked — there's
 * nothing to re-provision on a profile edit in a single-currency MVP.
 */
export function updateOnboarding(store: Store, input: OnboardingProfile): Exporter {
  assertValidProfile(input);

  const existing = store.getExporter();
  if (!existing) {
    throw new NotFoundError("No exporter has been onboarded yet");
  }

  const updated: Exporter = {
    ...existing,
    companyName: input.companyName,
    gstin: input.gstin,
    iec: input.iec,
    msmeUdyam: input.msmeUdyam,
    city: input.city,
    industry: input.industry,
    directorName: input.directorName,
    directorPan: input.directorPan,
    bankAccountNo: input.bankAccountNo,
    ifsc: input.ifsc,
    bankName: input.bankName,
  };
  store.saveExporter(updated);

  store.addAuditEvent({
    event: "onboarding.updated",
    actor: "system",
    entity: `Exporter:${updated.companyName}`,
    privileged: true,
    beforeState: { companyName: existing.companyName, gstin: existing.gstin, bankAccountNo: existing.bankAccountNo },
    afterState: { companyName: updated.companyName, gstin: updated.gstin, bankAccountNo: updated.bankAccountNo },
    evidence: "onboarding wizard resubmitted with updated business/director/bank details",
  });

  return updated;
}
