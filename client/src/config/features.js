// Per-business switches. A nav item with `feature: "trade_ins"` only shows when the business turned it on.
export function featureOn(feature, business) {
  if (!feature) return true;
  if (feature === "trade_ins") return Boolean(business?.trade_ins_enabled);
  return false;
}
