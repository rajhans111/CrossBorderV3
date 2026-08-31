import type { Buyer } from "@xinto/types";
import type { Store } from "../store/store.js";
import { NotFoundError, ValidationError } from "../errors.js";

export interface CreateBuyerInput {
  name: string;
  country: string;
  email: string;
}

/**
 * Adds a Singapore buyer to the *active* exporter's own buyer list (PRD
 * F8.6). Buyers aren't shared across exporters — a freshly onboarded
 * exporter starts with none and adds their own here, rather than picking
 * from every exporter's combined contacts.
 */
export function createBuyer(store: Store, input: CreateBuyerInput): Buyer {
  const exporter = store.getExporter();
  if (!exporter) {
    throw new NotFoundError("No exporter configured");
  }
  if (!input.name?.trim()) {
    throw new ValidationError('"name" is required');
  }
  if (!input.country?.trim()) {
    throw new ValidationError('"country" is required');
  }
  if (!input.email?.trim()) {
    throw new ValidationError('"email" is required');
  }

  const buyer = store.createBuyer({
    exporterId: exporter.id,
    name: input.name,
    country: input.country,
    email: input.email,
    contactId: `contact-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  });

  store.addAuditEvent({
    event: "buyer.added",
    actor: "exporter",
    entity: `Buyer:${buyer.name}`,
    privileged: false,
  });

  return buyer;
}
