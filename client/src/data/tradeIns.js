import { supabase } from "../lib/supabase";
import { humanize } from "../lib/format";
import { PAGE_SIZE } from "./products";
import { saleError } from "./sales";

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
  written_off: "Written off",
};

// "" = the neutral badge
export const TRADE_IN_STATUS_TONES = {
  under_inspection: "warning",
  under_repair: "warning",
  available: "success",
  reserved: "",
  sold: "",
  reversed: "danger",
  written_off: "danger",
};

// Statuses where the item is still on the books.
export const LIVE_STATUSES = [
  "under_inspection",
  "under_repair",
  "available",
  "reserved",
];

export const HISTORY_STATUS_FILTERS = [
  { value: "all", label: "All (not reversed)" },
  { value: "under_inspection", label: "Under inspection" },
  { value: "under_repair", label: "Under repair" },
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
  { value: "written_off", label: "Written off" },
  { value: "reversed", label: "Reversed" },
];

export const HISTORY_SORTS = {
  newest: { label: "Newest first", column: "sold_at", ascending: false },
  oldest: { label: "Oldest first", column: "sold_at", ascending: true },
  value_desc: {
    label: "Largest allowance",
    column: "line_value",
    ascending: false,
  },
  value_asc: {
    label: "Smallest allowance",
    column: "line_value",
    ascending: true,
  },
};

// What can be done to an item in each status (mirrors the database rules).
export const STATUS_ACTIONS = {
  under_inspection: ["repair", "make_available", "write_off"],
  under_repair: ["inspect", "make_available", "write_off"],
  available: ["inspect", "repair", "reserve", "write_off"],
  reserved: ["release", "write_off"],
};

export const ACTION_LABELS = {
  inspect: "Send back to inspection",
  repair: "Send to repair",
  make_available: "Make available",
  reserve: "Reserve",
  release: "Release reservation",
  write_off: "Write off",
};

export const conditionLabel = (value) =>
  TRADE_IN_CONDITIONS.find((c) => c.value === value)?.label ?? humanize(value);

export const tradeInError = saleError;

// ---------- helpers ----------
const cleanTerm = (s) => s.replace(/[%_,()\\*]/g, " ").trim();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Reports use Lagos days (UTC+1, no daylight saving), so these filters do too.
function lagosDayStart(value) {
  if (!DATE_RE.test(value ?? "")) return null;
  const d = new Date(`${value}T00:00:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ---------- reads ----------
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

// The live trade-in record behind a product, if it came from one.
export async function getProductTradeIn(businessId, productId) {
  const { data, error } = await supabase
    .from("trade_in_items_with_details")
    .select("id, status")
    .eq("business_id", businessId)
    .eq("product_id", productId)
    .maybeSingle();
  return { data: data ?? null, error: error?.message ?? "" };
}

const HISTORY_COLUMNS =
  "id, business_id, sale_id, sale_label, sale_status, sold_at, customer_id, customer_name, product_id, product_name, product_quantity, product_selling_price, product_is_active, category_id, category_name, line_no, name, brand, model, specs, condition, condition_notes, identifier, quantity, unit_value, line_value, acquisition_cost, status, photo_paths, reversed_at, reserved_customer_id, reserved_customer_name, reserved_until, reserved_note, given_out, sale_total, cash_received, cash_paid_out, resale_units, resale_revenue, resale_sale_id, resale_sale_label, resale_sold_at, resale_cost, resale_profit";

export async function listTradeInHistory({
  businessId,
  q = "",
  status = "all",
  from = "",
  to = "",
  customerId = "",
  categoryId = "",
  sort = "newest",
  page = 1,
  pageSize = PAGE_SIZE,
}) {
  let query = supabase
    .from("trade_in_history")
    .select(HISTORY_COLUMNS, { count: "exact" })
    .eq("business_id", businessId);

  if (status === "all") query = query.neq("status", "reversed");
  else query = query.eq("status", status);

  const start = lagosDayStart(from);
  if (start) query = query.gte("sold_at", start.toISOString());
  const end = lagosDayStart(to);
  if (end) {
    end.setUTCDate(end.getUTCDate() + 1); // "to" is inclusive
    query = query.lt("sold_at", end.toISOString());
  }

  if (customerId) query = query.eq("customer_id", customerId);
  if (categoryId) query = query.eq("category_id", categoryId);

  const term = cleanTerm(q);
  if (term)
    query = query.or(
      `name.ilike.%${term}%,brand.ilike.%${term}%,model.ilike.%${term}%,identifier.ilike.%${term}%,customer_name.ilike.%${term}%,sale_label.ilike.%${term}%`,
    );

  const { column, ascending } = HISTORY_SORTS[sort] ?? HISTORY_SORTS.newest;
  const rangeFrom = (page - 1) * pageSize;
  const { data, count, error } = await query
    .order(column, { ascending })
    .order("id") // tiebreaker so pages never overlap
    .range(rangeFrom, rangeFrom + pageSize - 1);

  return { rows: data ?? [], total: count ?? 0, error: error?.message ?? "" };
}

export async function getTradeInSummary({
  businessId,
  status = "all",
  from = "",
  to = "",
  customerId = "",
  categoryId = "",
}) {
  const { data, error } = await supabase.rpc("trade_in_summary", {
    p_business_id: businessId,
    p_from: DATE_RE.test(from) ? from : null,
    p_to: DATE_RE.test(to) ? to : null,
    p_customer_id: customerId || null,
    p_status: status === "all" ? null : status,
    p_category_id: categoryId || null,
  });
  return { summary: data ?? null, error: error?.message ?? "" };
}

// Non-blocking "have we seen this identifier before?" for the till.
export async function tradeInIdentifierHistory(businessId, identifier) {
  const { data, error } = await supabase.rpc("trade_in_identifier_history", {
    p_business_id: businessId,
    p_identifier: identifier,
  });
  return {
    rows: Array.isArray(data) ? data : [],
    error: error?.message ?? "",
  };
}

// ---------- the three database functions ----------
// action: inspect | repair | make_available | reserve | release | write_off
export function setTradeInStatus({
  businessId,
  itemId,
  action,
  sellingPrice,
  customerId,
  until,
  note,
}) {
  return supabase.rpc("set_trade_in_status", {
    p_business_id: businessId,
    p_item_id: itemId,
    p_action: action,
    p_selling_price: sellingPrice ?? null,
    p_customer_id: customerId || null,
    p_until: until || null,
    p_note: (note ?? "").trim() || null,
  });
}

// changes: only the fields that changed (name, brand, model, category_id, specs,
// condition, condition_notes, identifier, photo_paths).
export function updateTradeInItem({ businessId, itemId, changes }) {
  return supabase.rpc("update_trade_in_item", {
    p_business_id: businessId,
    p_item_id: itemId,
    p_changes: changes,
  });
}

export function editTradeInValuation({ businessId, itemId, newCost, reason }) {
  return supabase.rpc("edit_trade_in_valuation", {
    p_business_id: businessId,
    p_item_id: itemId,
    p_new_cost: newCost,
    p_reason: (reason ?? "").trim(),
  });
}
