import type { Request, Response } from "express";
import { store } from "../store/singleton.js";
import { getExporterDashboard } from "../services/dashboardService.js";
import { onboardExporter, type OnboardingProfile } from "../services/onboardingService.js";
import { createBuyer, type CreateBuyerInput } from "../services/buyerCreationService.js";
import { NotFoundError } from "../errors.js";

export function getDashboard(_req: Request, res: Response): void {
  res.json(getExporterDashboard(store));
}

export function postOnboarding(req: Request, res: Response): void {
  const exporter = onboardExporter(store, req.body as OnboardingProfile);
  res.json(exporter);
}

export function getBuyers(_req: Request, res: Response): void {
  const exporter = store.getExporter();
  res.json(exporter ? store.getBuyersByExporterId(exporter.id) : []);
}

export function postBuyer(req: Request, res: Response): void {
  const buyer = createBuyer(store, req.body as CreateBuyerInput);
  res.status(201).json(buyer);
}

export function getVirtualAccount(_req: Request, res: Response): void {
  const exporter = store.getExporter();
  if (!exporter) {
    throw new NotFoundError("No exporter configured");
  }

  const account = store.getVirtualAccount(exporter.virtualAccountId);
  if (!account) {
    throw new NotFoundError("No virtual account configured for this exporter");
  }

  const orders = store.getAllOrders().filter((o) => o.exporterId === exporter.id);
  const heldPositions = orders
    .map((order) => ({ order, escrow: store.getEscrowPosition(order.id) }))
    .filter((entry) => entry.escrow?.status === "Held" || entry.escrow?.status === "Disputed")
    .map((entry) => ({
      reference: entry.order.reference,
      amount: entry.escrow!.amount,
      status: entry.escrow!.status,
    }));

  res.json({ accounts: [{ ...account, heldPositions }] });
}
