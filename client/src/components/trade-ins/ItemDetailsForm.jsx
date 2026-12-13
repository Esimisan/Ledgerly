import { useState } from "react";
import Field from "../ui/Field";
import IncomingPhotos from "../sales/IncomingPhotos";
import TradeInPhotos from "./TradeInPhotos";
import { useCategories } from "../../hooks/useCategories";
import {
  LIVE_STATUSES,
  TRADE_IN_CONDITIONS,
  TRADE_IN_STATUS_LABELS,
  tradeInError,
  updateTradeInItem,
} from "../../data/tradeIns";
import {
  MAX_PHOTOS,
  MAX_SPECS,
  deleteUploaded,
  newSpec,
  revokePhoto,
  uploadIncomingPhotos,
} from "../../lib/tradeInInput";

const sortedJson = (o) =>
  JSON.stringify(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

// Live items can be edited in full; sold, written-off and reversed items only allow notes.
export default function ItemDetailsForm({ item, businessId, onBack, onDone }) {
  const live = LIVE_STATUSES.includes(item.status);
  const { categories, waitingForNetwork } = useCategories();
  const [f, setF] = useState(() => ({
    name: item.name,
    brand: item.brand ?? "",
    model: item.model ?? "",
    categoryId: item.category_id ?? "",
    condition: item.condition,
    notes: item.condition_notes ?? "",
    identifier: item.identifier ?? "",
    specs: Object.entries(item.specs ?? {}).map(([k, v]) => ({
      key: crypto.randomUUID(),
      k,
      v,
    })),
    keep: item.photo_paths ?? [],
    added: [],
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (e) => setF((p) => ({ ...p, [key]: e.target.value }));
  const setSpec = (id, change) =>
    setF((p) => ({
      ...p,
      specs: p.specs.map((s) => (s.key === id ? { ...s, ...change } : s)),
    }));
  const addSpec = () =>
    setF((p) =>
      p.specs.length < MAX_SPECS ? { ...p, specs: [...p.specs, newSpec()] } : p,
    );
  const removeSpec = (id) =>
    setF((p) => ({ ...p, specs: p.specs.filter((s) => s.key !== id) }));

  function specsObject() {
    const out = {};
    for (const s of f.specs) {
      const k = s.k.trim();
      const v = s.v.trim();
      if (k && v) out[k] = v;
    }
    return out;
  }

  function validate() {
    if (f.notes.length > 1000) return "Notes can be at most 1000 characters.";
    if (!live) return "";
    if (!f.name.trim()) return "Enter a product name.";
    if (f.name.trim().length > 200)
      return "Use at most 200 characters for the name.";
    const seen = new Set();
    for (const s of f.specs) {
      const k = s.k.trim();
      const v = s.v.trim();
      if (!k && !v) continue;
      if (!k || !v)
        return "Fill in both the detail and its value, or remove the row.";
      if (seen.has(k.toLowerCase())) return `“${k}” is listed twice.`;
      seen.add(k.toLowerCase());
    }
    if (f.identifier.trim() && Number(item.quantity) !== 1)
      return "An item with an identifier must have a quantity of 1.";
    if (f.keep.length + f.added.length > MAX_PHOTOS)
      return `At most ${MAX_PHOTOS} photos in total.`;
    return "";
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    const changes = {};
    const notes = f.notes.trim();
    if (notes !== (item.condition_notes ?? "")) changes.condition_notes = notes;

    let photosChanged = false;
    if (live) {
      const name = f.name.trim();
      if (name !== item.name) changes.name = name;
      const brand = f.brand.trim();
      if (brand !== (item.brand ?? "")) changes.brand = brand;
      const model = f.model.trim();
      if (model !== (item.model ?? "")) changes.model = model;
      if (f.categoryId !== (item.category_id ?? ""))
        changes.category_id = f.categoryId;
      if (f.condition !== item.condition) changes.condition = f.condition;
      const identifier = f.identifier.trim();
      if (identifier !== (item.identifier ?? ""))
        changes.identifier = identifier;
      const specs = specsObject();
      if (sortedJson(specs) !== sortedJson(item.specs ?? {}))
        changes.specs = specs;
      photosChanged =
        f.added.length > 0 || f.keep.length !== (item.photo_paths ?? []).length;
    }

    if (Object.keys(changes).length === 0 && !photosChanged) {
      setError("Nothing was changed.");
      return;
    }

    setBusy(true);
    let uploaded = [];
    try {
      if (photosChanged) {
        if (f.added.length) {
          const res = await uploadIncomingPhotos(businessId, [
            { key: "edit", photos: f.added },
          ]);
          uploaded = res.uploaded;
        }
        changes.photo_paths = [...f.keep, ...uploaded];
      }
      const { error: err } = await updateTradeInItem({
        businessId,
        itemId: item.id,
        changes,
      });
      if (err) throw err;
    } catch (err) {
      if (uploaded.length) await deleteUploaded(uploaded);
      setError(tradeInError(err));
      setBusy(false);
      return;
    }

    const removed = (item.photo_paths ?? []).filter((p) => !f.keep.includes(p));
    if (removed.length) await deleteUploaded(removed);
    f.added.forEach(revokePhoto);
    onDone(`“${(live ? f.name.trim() : item.name) || item.name}” was updated.`);
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      {!live && (
        <div className="info-note">
          <p>
            This item is{" "}
            {(TRADE_IN_STATUS_LABELS[item.status] ?? item.status).toLowerCase()}
            , so only its notes can be edited.
          </p>
        </div>
      )}
      {error && (
        <div className="alert alert--danger" role="alert">
          {error}
        </div>
      )}

      <Field
        label="Product name"
        value={f.name}
        maxLength={200}
        disabled={!live}
        onChange={set("name")}
      />
      <div className="form-row form-row--2">
        <Field
          label="Brand (optional)"
          value={f.brand}
          maxLength={100}
          disabled={!live}
          onChange={set("brand")}
        />
        <Field
          label="Model (optional)"
          value={f.model}
          maxLength={100}
          disabled={!live}
          onChange={set("model")}
        />
      </div>
      <div className="form-row form-row--2">
        <Field
          as="select"
          label="Category"
          value={f.categoryId}
          disabled={!live || waitingForNetwork}
          onChange={set("categoryId")}
        >
          <option value="">No category</option>
          {categories
            .filter((c) => c.is_active || c.id === f.categoryId)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Field>
        <Field
          as="select"
          label="Condition"
          value={f.condition}
          disabled={!live}
          onChange={set("condition")}
        >
          {TRADE_IN_CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Field>
      </div>
      <Field
        label="Identifier (optional)"
        value={f.identifier}
        maxLength={100}
        autoComplete="off"
        disabled={!live}
        hint="Checked for duplicates when you save."
        onChange={set("identifier")}
      />

      {live && (
        <div className="incoming__group">
          <span className="incoming__label">Specifications (optional)</span>
          {f.specs.map((s, i) => (
            <div className="spec-row" key={s.key}>
              <input
                className="input spec-row__key"
                aria-label={`Detail ${i + 1}`}
                placeholder="Detail, e.g. Storage"
                maxLength={50}
                value={s.k}
                onChange={(e) => setSpec(s.key, { k: e.target.value })}
              />
              <input
                className="input spec-row__value"
                aria-label={`Value ${i + 1}`}
                placeholder="Value, e.g. 256GB"
                maxLength={100}
                value={s.v}
                onChange={(e) => setSpec(s.key, { v: e.target.value })}
              />
              <button
                type="button"
                className="link-btn spec-row__remove"
                aria-label={`Remove detail ${i + 1}`}
                onClick={() => removeSpec(s.key)}
              >
                Remove
              </button>
            </div>
          ))}
          {f.specs.length < MAX_SPECS && (
            <div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={addSpec}
              >
                Add a detail
              </button>
            </div>
          )}
        </div>
      )}

      <Field
        as="textarea"
        label="Condition notes (optional)"
        rows={3}
        maxLength={1000}
        value={f.notes}
        onChange={set("notes")}
      />

      {live && (
        <div className="incoming__group">
          <span className="incoming__label">Photos</span>
          <TradeInPhotos
            paths={f.keep}
            disabled={busy}
            onRemove={(path) =>
              setF((p) => ({ ...p, keep: p.keep.filter((x) => x !== path) }))
            }
          />
          <IncomingPhotos
            photos={f.added}
            disabled={busy}
            onAdd={(added) =>
              setF((p) => ({ ...p, added: [...p.added, ...added] }))
            }
            onRemove={(key) =>
              setF((p) => ({
                ...p,
                added: p.added.filter((x) => x.key !== key),
              }))
            }
          />
        </div>
      )}

      <div className="form-actions">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={busy}
          onClick={onBack}
        >
          Back
        </button>
        <button className="btn btn--primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
