import { supabase } from "../lib/supabase";
import { humanize } from "../lib/format";

export const TRADE_IN_CONDITIONS = [
  { value: "new", label: "New" },
  { value: "like_new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "faulty", label: "Faulty / for parts" },
];

// Statuses a product can start in when it is traded in.
export const INCOMING_STATUSES = [
  { value: "under_inspection", label: "Under inspection" },
  { value: "under_repair", label: "Under repair" },
  { value: "available", label: "Available (ready to sell)" },
];

export const TRADE_IN_STATUS_LABELS = {
  under_inspection: "Under inspection",
  under_repair: "Under repair",
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
  reversed: "Reversed",
};

// "" = the neutral badge
export const TRADE_IN_STATUS_TONES = {
  under_inspection: "warning",
  under_repair: "warning",
  available: "success",
  reserved: "",
  sold: "",
  reversed: "danger",
};

export const conditionLabel = (value) =>
  TRADE_IN_CONDITIONS.find((c) => c.value === value)?.label ?? humanize(value);

// The products one trade-in sale took in. acquisition_cost is deliberately not selected.
export async function listSaleTradeIns(businessId, saleId) {
  const { data, error } = await supabase
    .from("trade_in_items_with_details")
    .select(
      "id, product_id, line_no, name, brand, model, specs, condition, condition_notes, identifier, quantity, unit_value, line_value, status, photo_paths",
    )
    .eq("business_id", businessId)
    .eq("sale_id", saleId)
    .order("line_no");
  return { rows: data ?? [], error: error?.message ?? "" };
}
