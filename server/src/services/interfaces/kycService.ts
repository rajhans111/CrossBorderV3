import type { Exporter } from "@xinto/types";
import type { Store } from "../../store/store.js";

export interface KycServiceInterface {
  approve(store: Store, exporterId: string): Exporter;
}
