import { useState } from "react";
import { setTradeInsEnabled } from "../../data/settings";

export default function TradeInsCard({ business, onSaved }) {
  const enabled = Boolean(business.trade_ins_enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    const { error: err } = await setTradeInsEnabled({
      businessId: business.id,
      enabled: !enabled,
    });
    if (err) {
      setError(err);
      setBusy(false);
      return;
    }
    await onSaved(); // reloads the business row, so the till and menu update
    setBusy(false);
  }

  return (
    <section className="card stack" aria-labelledby="se-tradeins">
      <div>
        <h2 className="card__title" id="se-tradeins">
          Trade-ins and exchanges
        </h2>
        <p className="card__sub">
          Let customers hand over a product as part payment. The product they
          bring is added to your stock at the value you agree, and your profit
          is worked out from the full sale value.
        </p>
      </div>
      <p>
        Status:{" "}
        <span className={`badge ${enabled ? "badge--success" : ""}`}>
          {enabled ? "On" : "Off"}
        </span>
      </p>
      <p className="info-note">
        When this is on, New sale offers a Trade-in / Exchange option to people
        who are allowed to record trade-ins. Turning it off hides that option.
        Sales already recorded are not affected.
      </p>
      {error && (
        <p className="alert alert--danger" role="alert">
          {error}
        </p>
      )}
      <div>
        <button
          type="button"
          className={`btn ${enabled ? "btn--secondary" : "btn--primary"}`}
          disabled={busy}
          onClick={toggle}
        >
          {busy
            ? "Saving…"
            : enabled
              ? "Turn off trade-ins"
              : "Turn on trade-ins"}
        </button>
      </div>
    </section>
  );
}
