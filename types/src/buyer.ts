export interface Buyer {
  id: string;
  /** Which exporter this buyer belongs to — buyers aren't shared across exporters. */
  exporterId: string;
  name: string;
  country: string;
  email: string;
  contactId: string;
  /** Unguessable token for the buyer's cross-order workspace (all their orders, one link). */
  portalToken: string;
}
