import { formatMoney } from "../../lib/format";
import {
  TRADE_IN_STATUS_LABELS,
  TRADE_IN_STATUS_TONES,
} from "../../data/tradeIns";

export function SaleStatusBadge({ status }) {
  return status === "voided" ? (
    <span className="badge badge--danger">Voided</span>
  ) : (
    <span className="badge badge--success">Completed</span>
  );
}

// Shown only for trade-in sales.
export function SaleKindBadge({ kind }) {
  return kind === "trade_in" ? <span className="badge">Trade-in</span> : null;
}

// Status of one traded-in product.
export function TradeInStatusBadge({ status }) {
  const tone = TRADE_IN_STATUS_TONES[status] ?? "";
  return (
    <span className={`badge${tone ? ` badge--${tone}` : ""}`}>
      {TRADE_IN_STATUS_LABELS[status] ?? status}
    </span>
  );
}

// Money state of a sale. A voided sale owes nothing; otherwise show what is still
// owed (amount_outstanding already accounts for debt cancelled by returns).
export function PaymentBadge({ sale, symbol }) {
  if (sale.status === "voided") return <span>—</span>;
  const owed = Number(sale.amount_outstanding);
  return owed > 0 ? (
    <span className="badge badge--warning">
      Owes {formatMoney(owed, symbol)}
    </span>
  ) : (
    <span className="badge badge--success">Paid</span>
  );
}
