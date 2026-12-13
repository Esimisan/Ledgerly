import { useState } from "react";
import Field from "../ui/Field";
import { editTradeInValuation, tradeInError } from "../../data/tradeIns";
import { formatAmountInput, handleMoneyChange } from "../../lib/amountInput";
import { formatMoney, formatQty } from "../../lib/format";
import { parsePrice } from "../../lib/saleInput";

const signed = (n, symbol) =>
  `${Number(n) >= 0 ? "+" : "−"}${formatMoney(Math.abs(Number(n)), symbol)}`;

export default function ValuationForm({
  item,
  businessId,
  symbol,
  canFinance,
  onBack,
  onDone,
}) {
  const resold = item.resale_sale_id != null;
  const blocked = resold && !canFinance;
  const cost = item.acquisition_cost; // null when the cost is hidden from this user
  const [value, setValue] = useState(
    cost != null ? formatAmountInput(String(cost)) : "",
  );
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    const newCost = parsePrice(value);
    if (newCost === null) {
      setError("Enter an amount, with at most 2 decimals.");
      return;
    }
    if (!reason.trim()) {
      setError("Give a reason for the change.");
      return;
    }
    setBusy(true);
    const { data, error: err } = await editTradeInValuation({
      businessId,
      itemId: item.id,
      newCost,
      reason,
    });
    if (err) {
      setError(tradeInError(err));
      setBusy(false);
      return;
    }
    let message = `The cost value of “${item.name}” is now ${formatMoney(newCost, symbol)} each.`;
    const affected = data?.affected_sales ?? [];
    if (affected.length)
      message += ` Profit changed on ${affected
        .map((a) => `${a.sale_label} (${signed(a.profit_change, symbol)})`)
        .join(", ")}.`;
    onDone(message);
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <div className="info-note">
        <p>
          This changes what the item cost you. The allowance the customer was
          given (
          <strong>
            {formatMoney(item.unit_value, symbol)}
            {Number(item.quantity) !== 1
              ? ` each × ${formatQty(item.quantity)}`
              : ""}
          </strong>
          ) stays exactly as it was.
        </p>
      </div>
      {resold && (
        <div className="info-note">
          <p>
            <strong>This item has already been resold.</strong> Changing its
            cost value also changes the recorded profit on that sale, and so on
            past reports.
          </p>
        </div>
      )}
      {blocked && (
        <div className="alert alert--danger" role="alert">
          You need finance access to change the cost value of a resold item.
        </div>
      )}
      {error && (
        <div className="alert alert--danger" role="alert">
          {error}
        </div>
      )}

      <Field
        label={`Cost value each (${symbol})`}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        disabled={blocked}
        hint={cost == null ? "The current cost is hidden from you." : undefined}
        onChange={(e) => handleMoneyChange(e, setValue)}
      />
      <Field
        as="textarea"
        rows={2}
        maxLength={500}
        label="Reason"
        value={reason}
        disabled={blocked}
        hint="Kept in the audit log."
        onChange={(e) => setReason(e.target.value)}
      />

      <div className="form-actions">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={busy}
          onClick={onBack}
        >
          Back
        </button>
        <button className="btn btn--primary" disabled={busy || blocked}>
          {busy ? "Saving…" : "Save cost value"}
        </button>
      </div>
    </form>
  );
}
