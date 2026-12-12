import { TradeInStatusBadge } from "./SaleBadges";
import { conditionLabel } from "../../data/tradeIns";
import { useSignedUrl } from "../../hooks/useSettingsImages";
import { formatMoney, formatQty } from "../../lib/format";

function Photo({ path, index }) {
  const url = useSignedUrl("trade-in-photos", path);
  return (
    <div className="photo-tile">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={`Photo ${index + 1}`} />
        </a>
      ) : null}
    </div>
  );
}

// items = rows of trade_in_items_with_details for one sale.
export default function TradeInItemsCard({ items, symbol }) {
  return (
    <section className="card stack no-print">
      <div>
        <h2 className="card__title">Traded-in products</h2>
        <p className="card__sub">
          What the customer handed over as part payment. Each one was added to
          your stock at its trade-in value.
        </p>
      </div>
      {items.length === 0 ? (
        <p className="card__sub">
          No traded-in products were found for this sale.
        </p>
      ) : (
        <div className="trade-items">
          {items.map((t) => {
            const specs = Object.entries(t.specs ?? {});
            const title = [t.brand, t.name].filter(Boolean).join(" ");
            return (
              <article className="trade-item" key={t.id}>
                <div className="trade-item__head">
                  <span className="trade-item__name">
                    {title}
                    {t.model ? ` · ${t.model}` : ""}
                  </span>
                  <TradeInStatusBadge status={t.status} />
                </div>
                <dl className="trade-item__facts">
                  <div>
                    <dt>Condition</dt>
                    <dd>{conditionLabel(t.condition)}</dd>
                  </div>
                  <div>
                    <dt>Quantity</dt>
                    <dd>{formatQty(t.quantity)}</dd>
                  </div>
                  <div>
                    <dt>Allowance</dt>
                    <dd className="trade-item__amount">
                      {formatMoney(t.line_value, symbol)}
                    </dd>
                  </div>
                  {t.identifier && (
                    <div>
                      <dt>Identifier</dt>
                      <dd className="trade-item__id">{t.identifier}</dd>
                    </div>
                  )}
                  {specs.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd className="trade-item__id">{v}</dd>
                    </div>
                  ))}
                </dl>
                {t.condition_notes && (
                  <p className="trade-item__notes">{t.condition_notes}</p>
                )}
                {(t.photo_paths ?? []).length > 0 && (
                  <div className="photo-grid">
                    {t.photo_paths.map((p, i) => (
                      <Photo key={p} path={p} index={i} />
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
