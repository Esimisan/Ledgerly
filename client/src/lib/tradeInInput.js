import { deleteImage, uploadImage } from "./settingsImages";
import { lineCents, parsePrice, parseQty } from "./saleInput";

export const MAX_INCOMING = 20;
export const MAX_PHOTOS = 5;
export const MAX_SPECS = 30;
export const PHOTO_BUCKET = "trade-in-photos";
export const PHOTO_MAX_SIDE = 1280;

export const newSpec = () => ({ key: crypto.randomUUID(), k: "", v: "" });

export const newIncoming = () => ({
  key: crypto.randomUUID(),
  name: "",
  categoryId: "",
  brand: "",
  model: "",
  specs: [],
  condition: "", // chosen on purpose, never defaulted
  conditionNotes: "",
  identifier: "",
  quantity: "1",
  value: "", // agreed trade-in value per item (comma formatted while typing)
  status: "under_inspection",
  resalePrice: "",
  photos: [], // { key, blob, ext, url } waiting to be uploaded
});

// ---------- photos ----------
export function makePhoto({ blob, ext }) {
  return {
    key: crypto.randomUUID(),
    blob,
    ext,
    url: URL.createObjectURL(blob),
  };
}
export function revokePhoto(photo) {
  if (photo?.url) URL.revokeObjectURL(photo.url);
}

// Uploads every photo of every row. If one fails, the ones already uploaded are removed.
// Returns { pathsByKey: { [rowKey]: [path] }, uploaded: [path] }.
export async function uploadIncomingPhotos(businessId, rows) {
  const uploaded = [];
  const pathsByKey = {};
  try {
    for (const row of rows) {
      const paths = [];
      for (const photo of row.photos) {
        const path = await uploadImage(
          PHOTO_BUCKET,
          businessId,
          photo.blob,
          photo.ext,
        );
        uploaded.push(path);
        paths.push(path);
      }
      pathsByKey[row.key] = paths;
    }
  } catch (err) {
    await deleteUploaded(uploaded);
    throw err;
  }
  return { pathsByKey, uploaded };
}

export async function deleteUploaded(paths) {
  await Promise.all(paths.map((p) => deleteImage(PHOTO_BUCKET, p)));
}

// ---------- validation ----------
// errors  = something typed is wrong (shown in red straight away)
// incomplete = a required field is still empty (only the Save blocker mentions it)
export function checkIncoming(row) {
  const errors = {};
  const name = row.name.trim();
  if (name.length > 200) errors.name = "Use at most 200 characters.";

  const identifier = row.identifier.trim();
  const qty = parseQty(row.quantity);
  if (qty === null)
    errors.quantity = "Enter a quantity above 0, with at most 3 decimals.";
  else if (identifier && qty !== 1)
    errors.quantity = "An item with an identifier must have quantity 1.";

  const valueText = row.value.trim();
  if (valueText !== "" && parsePrice(row.value) === null)
    errors.value = "Enter an amount, with at most 2 decimals.";

  if (row.conditionNotes.length > 1000)
    errors.conditionNotes = "Use at most 1000 characters.";

  const seen = new Set();
  for (const s of row.specs) {
    const k = s.k.trim();
    const v = s.v.trim();
    if (!k && !v) continue;
    if (!k || !v) {
      errors.specs =
        "Fill in both the detail and its value, or remove the row.";
      break;
    }
    if (seen.has(k.toLowerCase())) {
      errors.specs = `"${k}" is listed twice.`;
      break;
    }
    seen.add(k.toLowerCase());
  }

  const resaleText = row.resalePrice.trim();
  const resale = parsePrice(row.resalePrice);
  if (resaleText !== "" && resale === null)
    errors.resalePrice = "Enter an amount, with at most 2 decimals.";
  else if (row.status === "available" && !(resale > 0))
    errors.resalePrice = "Enter a resale price to mark it Available.";

  const incomplete = !name || valueText === "" || !row.condition;
  return {
    errors,
    incomplete,
    valid: Object.keys(errors).length === 0 && !incomplete,
  };
}

// Identifiers (lower case) that appear on more than one row of the form.
export function duplicateIdentifiers(rows) {
  const seen = new Set();
  const dup = new Set();
  for (const r of rows) {
    const id = r.identifier.trim().toLowerCase();
    if (!id) continue;
    if (seen.has(id)) dup.add(id);
    else seen.add(id);
  }
  return dup;
}

// ---------- money ----------
// Whole kobo for one row (quantity x agreed value), 0 while it is not valid yet.
export function rowAllowanceCents(row) {
  const q = parseQty(row.quantity);
  const v = parsePrice(row.value);
  return q === null || v === null ? 0 : lineCents(q, v);
}
export const incomingAllowanceCents = (rows) =>
  rows.reduce((sum, r) => sum + rowAllowanceCents(r), 0);

// ---------- what the database function receives ----------
export function toTradeInPayload(rows, pathsByKey = {}) {
  return rows.map((r) => {
    const specs = {};
    for (const s of r.specs) {
      const k = s.k.trim();
      const v = s.v.trim();
      if (k && v) specs[k] = v;
    }
    const resale = parsePrice(r.resalePrice);
    const brand = r.brand.trim();
    const model = r.model.trim();
    const notes = r.conditionNotes.trim();
    const identifier = r.identifier.trim();
    return {
      name: r.name.trim(),
      ...(brand ? { brand } : {}),
      ...(model ? { model } : {}),
      ...(r.categoryId ? { category_id: r.categoryId } : {}),
      ...(Object.keys(specs).length ? { specs } : {}),
      condition: r.condition,
      ...(notes ? { condition_notes: notes } : {}),
      ...(identifier ? { identifier } : {}),
      quantity: parseQty(r.quantity),
      unit_value: parsePrice(r.value),
      ...(resale ? { resale_price: resale } : {}),
      status: r.status,
      photo_paths: pathsByKey[r.key] ?? [],
    };
  });
}
