import type { EscrowPosition, TradeOrder } from "@xinto/types";
import type { Store } from "../../store/store.js";
import type { EscrowServiceInterface } from "../interfaces/escrowService.js";

function withAppendedEvent(position: EscrowPosition, event: string): EscrowPosition {
  return {
    ...position,
    events: [...position.events, { when: new Date().toISOString(), event }],
  };
}

/**
 * Adjusts the escrow balance on *this order's own exporter's* virtual
 * account, not whichever exporter happens to be currently active in the
 * demo UI — every exporter now has their own unique virtual account (PRD
 * F2.1), so an order's funds must always move in and out of the account
 * belonging to the exporter it was created under, even if a different
 * exporter has since onboarded and become "active".
 */
function adjustVirtualAccountBalance(store: Store, order: TradeOrder, delta: number): void {
  const exporter = store.getExporterById(order.exporterId);
  if (!exporter) return;
  const account = store.getVirtualAccount(exporter.virtualAccountId);
  if (!account) return;
  store.saveVirtualAccount({ ...account, escrowBalance: account.escrowBalance + delta });
}

function requireEscrowPosition(store: Store, order: TradeOrder): EscrowPosition {
  const position = store.getEscrowPosition(order.id);
  if (!position) {
    throw new Error(`No escrow position exists for order "${order.reference}"`);
  }
  return position;
}

export const mockEscrowService: EscrowServiceInterface = {
  hold(store, order) {
    const position: EscrowPosition = {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      status: "Held",
      events: [{ when: new Date().toISOString(), event: "escrow.held" }],
    };
    store.saveEscrowPosition(position);
    adjustVirtualAccountBalance(store, order, order.amount);
    store.addAuditEvent({
      event: "escrow.held",
      actor: "system",
      entity: `TradeOrder:${order.reference}`,
      privileged: false,
      beforeState: { status: "none" },
      afterState: { status: "Held", amount: position.amount, currency: position.currency },
      evidence: "payment received via mock bank webhook",
    });
    return position;
  },

  release(store, order) {
    const existing = requireEscrowPosition(store, order);
    const updated: EscrowPosition = { ...withAppendedEvent(existing, "escrow.released"), status: "Released" };
    store.saveEscrowPosition(updated);
    adjustVirtualAccountBalance(store, order, -existing.amount);
    store.addAuditEvent({
      event: "escrow.released",
      actor: "system",
      entity: `TradeOrder:${order.reference}`,
      privileged: false,
      beforeState: { status: existing.status },
      afterState: { status: "Released" },
      evidence: "buyer confirmed delivery",
    });
    return updated;
  },

  refund(store, order) {
    const existing = requireEscrowPosition(store, order);
    const updated: EscrowPosition = { ...withAppendedEvent(existing, "escrow.refunded"), status: "Refunded" };
    store.saveEscrowPosition(updated);
    adjustVirtualAccountBalance(store, order, -existing.amount);
    store.addAuditEvent({
      event: "escrow.refunded",
      actor: "system",
      entity: `TradeOrder:${order.reference}`,
      privileged: false,
      beforeState: { status: existing.status },
      afterState: { status: "Refunded" },
      evidence: "ops resolved an open dispute by refunding the buyer",
    });
    return updated;
  },

  markDisputed(store, order) {
    const existing = requireEscrowPosition(store, order);
    const updated: EscrowPosition = { ...withAppendedEvent(existing, "escrow.disputed"), status: "Disputed" };
    store.saveEscrowPosition(updated);
    store.addAuditEvent({
      event: "escrow.disputed",
      actor: "system",
      entity: `TradeOrder:${order.reference}`,
      privileged: false,
      beforeState: { status: existing.status },
      afterState: { status: "Disputed" },
    });
    return updated;
  },

  resolveDispute(store, order) {
    const existing = requireEscrowPosition(store, order);
    const updated: EscrowPosition = { ...withAppendedEvent(existing, "escrow.resolved"), status: "Held" };
    store.saveEscrowPosition(updated);
    store.addAuditEvent({
      event: "escrow.resolved",
      actor: "system",
      entity: `TradeOrder:${order.reference}`,
      privileged: false,
      beforeState: { status: existing.status },
      afterState: { status: "Held" },
      evidence: "ops resolved the dispute back into the main flow",
    });
    return updated;
  },
};
