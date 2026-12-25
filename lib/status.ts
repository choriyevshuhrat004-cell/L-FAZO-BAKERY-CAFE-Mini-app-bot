import type { TextKey } from "./i18n";
import type { Order } from "./types";
export const statusLabel = (o: Pick<Order, "status" | "kind">) => (o.status === "ready" ? `status.ready.${o.kind}` : `status.${o.status}`) as TextKey;
