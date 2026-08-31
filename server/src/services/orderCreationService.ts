import type { Incoterm, PaymentTerms, TradeOrder } from "@xinto/types";
import type { Store } from "../store/store.js";
import { ValidationError } from "../errors.js";
import { SHIPPING_DOC_SEQUENCE } from "./shippingDocService.js";

export interface CreateOrderInput {
  buyerId: string;
  product: string;
  quantity: number;
  amount: number;
  incoterm: Incoterm;
  hsCode: string;
  paymentTerms: PaymentTerms;
}

export function createOrder(store: Store, input: CreateOrderInput): TradeOrder {
  const exporter = store.getExporter();
  if (!exporter || !store.getVirtualAccount(exporter.virtualAccountId)) {
    throw new ValidationError("No virtual SGD account configured for this exporter");
  }
  const buyer = store.getBuyer(input.buyerId);
  if (!buyer || buyer.exporterId !== exporter.id) {
    throw new ValidationError(`Unknown buyerId "${input.buyerId}"`);
  }

  const reference = nextReference(store);
  const order = store.createOrder({
    reference,
    exporterId: exporter.id,
    buyerId: input.buyerId,
    product: input.product,
    quantity: input.quantity,
    amount: input.amount,
    currency: "SGD",
    incoterm: input.incoterm,
    hsCode: input.hsCode,
    paymentTerms: input.paymentTerms,
    status: "Created",
    shippingDocs: SHIPPING_DOC_SEQUENCE.map((type) => ({ type, status: "pending" as const })),
  });

  store.addAuditEvent({
    event: "order.created",
    actor: "exporter",
    entity: `TradeOrder:${reference}`,
    privileged: false,
  });

  return order;
}

function nextReference(store: Store): string {
  const existing = new Set(store.getAllOrders().map((o) => o.reference));
  let n = 1;
  let reference = `XO-${String(n).padStart(3, "0")}`;
  while (existing.has(reference)) {
    n += 1;
    reference = `XO-${String(n).padStart(3, "0")}`;
  }
  return reference;
}
