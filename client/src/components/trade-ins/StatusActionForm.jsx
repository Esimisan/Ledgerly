import { useState } from "react";
import Field from "../ui/Field";
import CustomerFilter from "./CustomerFilter";
import {
  ACTION_LABELS,
  setTradeInStatus,
  tradeInError,
} from "../../data/tradeIns";
import { formatAmountInput, handleMoneyChange } from "../../lib/amountInput";
import { todayInLagos } from "../../lib/analytics";
import { formatMoney, formatQty } from "../../lib/format";
import { parsePrice } from "../../lib/saleInput";

const DONE = {
  inspect: (n) => `“${n}” is back under inspection.`,
  repair: (n) => `“${n}” was sent to repair.`,
  make_available: (n, price, symbol) =>
    `“${n}” is now available at ${formatMoney(price, symbol)}.`,
  reserve: (n) => `“${n}” is reserved.`,
  release: (n) => `“${n}” is available again.`,
  write_off: (n) => `“${n}” was written off.`,
};

const copyFor = (action, item) =>
  ({
    inspect:
      "Move it back to inspection. It comes off the till until you make it available again.",
    repair:
      "Send it for repair. It cannot be sold until you make it available.",
    make_available:
      "Set the selling price and put it on the till. It can be sold straight away.",
    reserve:
      "Hold it for a customer. It comes off the till until you release it. Nothing is released automatically.",
    release: "Put it back on the till at its current selling price.",
    write_off: `This takes the remaining ${formatQty(item.product_quantity)} unit(s) out of stock and cannot be undone. Use it for items that are lost, stolen or beyond repair.`,
  })[action];

export default function StatusActionForm({
  action,
  item,
  businessId,
  symbol,
  onBack,
  onDone,
}) {
  const [price, setPrice] = useState(() =>
    Number(item.product_selling_price) > 0
      ? formatAmountInput(String(item.product_selling_price))
      : "",
  );
  const [customer, setCustomer] = useState({ id: "", name: "" });
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");

    let sellingPrice = null;
    if (action === "make_available") {
      sellingPrice = parsePrice(price);
      if (!(sellingPrice > 0)) {
        setError("Enter a selling price above 0, with at most 2 decimals.");
        return;
      }
    }
    if (action === "write_off" && !note.trim()) {
      setError("Say why this is being written off.");
      return;
    }
    if (action === "reserve" && until && until < todayInLagos()) {
      setError("The hold-until date cannot be in the past.");
      return;
    }

    setBusy(true);
    const { error: err } = await setTradeInStatus({
      businessId,
      itemId: item.id,
      action,
      sellingPrice,
      customerId: action === "reserve" ? customer.id : null,
      until: action === "reserve" ? until : null,
      note,
    });
    if (err) {
      setError(tradeInError(err));
      setBusy(false);
      return;
    }
    onDone(DONE[action](item.name, sellingPrice, symbol));
  }

  return (
    <form className="stack" onSubmit={onSubmit} noValidate>
      <p className="card__sub">{copyFor(action, item)}</p>
      {error && (
        <div className="alert alert--danger" role="alert">
          {error}
        </div>
      )}

      {action === "make_available" && (
        <Field
          label={`Selling price (${symbol})`}
          inputMode="decimal"
          autoComplete="off"
          value={price}
          onChange={(e) => handleMoneyChange(e, setPrice)}
          hint="Per item. You can change it later from the product page."
        />
      )}

      {action === "reserve" && (
        <>
          <CustomerFilter
            businessId={businessId}
            label="Reserved for (optional)"
            placeholder="Search a customer"
            customerId={customer.id}
            customerName={customer.name}
            onChange={(id, name) => setCustomer({ id, name: name ?? "" })}
          />
          <Field
            label="Hold until (optional)"
            type="date"
            min={todayInLagos()}
            value={until}
            hint="Only a reminder. The item is not released automatically."
            onChange={(e) => setUntil(e.target.value)}
          />
        </>
      )}

      {action === "release" && item.reserved_customer_name && (
        <p className="card__sub">
          Currently held for <strong>{item.reserved_customer_name}</strong>.
        </p>
      )}

      <Field
        as="textarea"
        rows={2}
        maxLength={500}
        label={action === "write_off" ? "Reason" : "Note (optional)"}
        value={note}
        onChange={(e) => setNote(e.target.value)}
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
        <button
          className={`btn ${action === "write_off" ? "btn--danger" : "btn--primary"}`}
          disabled={busy}
        >
          {busy ? "Saving…" : ACTION_LABELS[action]}
        </button>
      </div>
    </form>
  );
}
