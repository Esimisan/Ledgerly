import { useState } from "react";
import Field from "../ui/Field";
import { useAuth } from "../../context/AuthContext";
import IncomingPhotos from "./IncomingPhotos";
import {
  INCOMING_STATUSES,
  LIVE_STATUSES,
  TRADE_IN_CONDITIONS,
  TRADE_IN_STATUS_LABELS,
  tradeInIdentifierHistory,
} from "../../data/tradeIns";
import { handleMoneyChange } from "../../lib/amountInput";
import { formatMoney } from "../../lib/format";
import {
  MAX_SPECS,
  checkIncoming,
  newSpec,
  rowAllowanceCents,
} from "../../lib/tradeInInput";

// onPatch(rowKey, changeOrFn): merges a change into this row.
export default function IncomingItemForm({
  row,
  index,
  count,
  categories,
  waitingForNetwork,
  duplicate,
  symbol,
  disabled,
  onPatch,
  onRemove,
  onAddPhotos,
  onRemovePhoto,
}) {
  const { errors } = checkIncoming(row);
  const allowance = rowAllowanceCents(row);
  const patch = (change) => onPatch(row.key, change);

  // Non-blocking "seen this identifier before?" check when the field loses focus.
  const { business } = useAuth();
  const [seen, setSeen] = useState([]);
  async function checkIdentifier() {
    const text = row.identifier.trim();
    if (text.length < 3) return;
    const { rows } = await tradeInIdentifierHistory(business.id, text);
    setSeen(rows);
  }
  const inStock = seen.find((s) => LIVE_STATUSES.includes(s.status));
  const earlier = seen.find((s) => !LIVE_STATUSES.includes(s.status));
  const stockNote = inStock
    ? `Already in your stock: ${inStock.name} (${inStock.sale_label}). It cannot be added again until that one is sold or removed.`
    : "";
  const seenNote =
    !inStock && earlier
      ? `Seen before: ${earlier.name} on ${earlier.sale_label} (${TRADE_IN_STATUS_LABELS[earlier.status] ?? earlier.status}). You can still continue.`
      : "";

  const setSpec = (id, change) =>
    onPatch(row.key, (r) => ({
      specs: r.specs.map((s) => (s.key === id ? { ...s, ...change } : s)),
    }));
  const addSpec = () =>
    onPatch(row.key, (r) =>
      r.specs.length < MAX_SPECS ? { specs: [...r.specs, newSpec()] } : {},
    );
  const removeSpec = (id) =>
    onPatch(row.key, (r) => ({ specs: r.specs.filter((s) => s.key !== id) }));

  return (
    <article className="incoming" aria-label={`Incoming product ${index + 1}`}>
      <div className="incoming__head">
        <h3 className="incoming__title">Incoming product {index + 1}</h3>
        {count > 1 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={disabled}
            onClick={() => onRemove(row.key)}
          >
            Remove
          </button>
        )}
      </div>

      <Field
        label="Product name"
        value={row.name}
        maxLength={200}
        placeholder="For example iPhone 13 Pro Max 256GB"
        error={errors.name}
        onChange={(e) => patch({ name: e.target.value })}
      />

      <div className="form-row form-row--2">
        <Field
          as="select"
          label="Category"
          value={row.categoryId}
          disabled={waitingForNetwork}
          hint={waitingForNetwork ? "Waiting for the network…" : undefined}
          onChange={(e) => patch({ categoryId: e.target.value })}
        >
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Field>
        <Field
          as="select"
          label="Condition"
          value={row.condition}
          onChange={(e) => patch({ condition: e.target.value })}
        >
          <option value="">Choose condition</option>
          {TRADE_IN_CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Field>
      </div>

      <div className="form-row form-row--2">
        <Field
          label="Brand (optional)"
          value={row.brand}
          maxLength={100}
          onChange={(e) => patch({ brand: e.target.value })}
        />
        <Field
          label="Model (optional)"
          value={row.model}
          maxLength={100}
          onChange={(e) => patch({ model: e.target.value })}
        />
      </div>

      <div className="incoming__group">
        <span className="incoming__label">Specifications (optional)</span>
        {row.specs.map((s, i) => (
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
        {errors.specs && <p className="field__error">{errors.specs}</p>}
        {row.specs.length < MAX_SPECS && (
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
        {row.specs.length === 0 && (
          <p className="field__hint">
            For example storage, colour, mileage, size or material.
          </p>
        )}
      </div>

      <Field
        as="textarea"
        label="Condition notes (optional)"
        rows={2}
        maxLength={1000}
        value={row.conditionNotes}
        placeholder="Scratches, defects, what does not work…"
        error={errors.conditionNotes}
        onChange={(e) => patch({ conditionNotes: e.target.value })}
      />

      <Field
        label="Identifier (optional)"
        value={row.identifier}
        maxLength={100}
        autoComplete="off"
        error={
          errors.identifier ||
          stockNote ||
          (duplicate
            ? "This identifier is used on another incoming product."
            : undefined)
        }
        hint={
          seenNote ||
          "IMEI, serial number, VIN, chassis number or tag. It is checked for duplicates when you save."
        }
        onBlur={checkIdentifier}
        onChange={(e) => {
          patch({ identifier: e.target.value });
          setSeen([]);
        }}
      />

      <div className="form-row form-row--2">
        <Field
          label="Quantity"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={row.quantity}
          error={errors.quantity}
          onChange={(e) => patch({ quantity: e.target.value })}
        />
        <Field
          label={`Agreed trade-in value (${symbol})`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={row.value}
          error={errors.value}
          hint="Per item. This is the allowance for the customer and the cost when you resell it."
          onChange={(e) => handleMoneyChange(e, (v) => patch({ value: v }))}
        />
      </div>

      {allowance > 0 && (
        <p className="card__sub">
          Allowance for this product:{" "}
          <strong>{formatMoney(allowance / 100, symbol)}</strong>
        </p>
      )}

      <div className="form-row form-row--2">
        <Field
          as="select"
          label="Starts as"
          value={row.status}
          hint={
            row.status === "available"
              ? "It can be sold as soon as this trade-in is saved."
              : "It cannot be sold until you set it to Available."
          }
          onChange={(e) => patch({ status: e.target.value })}
        >
          {INCOMING_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Field>
        <Field
          label={`Resale price (${symbol})${row.status === "available" ? "" : " (optional)"}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={row.resalePrice}
          error={errors.resalePrice}
          onChange={(e) =>
            handleMoneyChange(e, (v) => patch({ resalePrice: v }))
          }
        />
      </div>

      <IncomingPhotos
        photos={row.photos}
        disabled={disabled}
        onAdd={(added) => onAddPhotos(row.key, added)}
        onRemove={(photoKey) => onRemovePhoto(row.key, photoKey)}
      />
    </article>
  );
}
