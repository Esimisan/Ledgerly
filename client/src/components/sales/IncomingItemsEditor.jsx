import IncomingItemForm from "./IncomingItemForm";
import { useCategories } from "../../hooks/useCategories";
import { MAX_INCOMING, duplicateIdentifiers } from "../../lib/tradeInInput";

export default function IncomingItemsEditor({
  rows,
  symbol,
  disabled,
  onPatch,
  onAdd,
  onRemove,
  onAddPhotos,
  onRemovePhoto,
}) {
  const { categories, waitingForNetwork } = useCategories();
  const active = categories.filter((c) => c.is_active !== false);
  const dups = duplicateIdentifiers(rows);

  return (
    <section className="card stack">
      <div>
        <h2 className="card__title">Customer&rsquo;s incoming product</h2>
        <p className="card__sub">
          What the customer hands over as part payment. Each product is added to
          your stock automatically at its trade-in value.
        </p>
      </div>

      {rows.map((row, i) => (
        <IncomingItemForm
          key={row.key}
          row={row}
          index={i}
          count={rows.length}
          categories={active}
          waitingForNetwork={waitingForNetwork}
          duplicate={dups.has(row.identifier.trim().toLowerCase())}
          symbol={symbol}
          disabled={disabled}
          onPatch={onPatch}
          onRemove={onRemove}
          onAddPhotos={onAddPhotos}
          onRemovePhoto={onRemovePhoto}
        />
      ))}

      {rows.length < MAX_INCOMING && (
        <div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={disabled}
            onClick={onAdd}
          >
            Add another incoming product
          </button>
        </div>
      )}
    </section>
  );
}
