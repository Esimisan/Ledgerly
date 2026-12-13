import { Link } from "react-router-dom";
import { TradeInStatusBadge } from "../sales/SaleBadges";
import { conditionLabel } from "../../data/tradeIns";
import { todayInLagos } from "../../lib/analytics";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQty,
} from "../../lib/format";

const dateOnly = (v) => (v ? formatDate(`${v}T12:00:00`) : "—");

// rows = rows of the trade_in_history view. onManage is optional: without it no button shows.
export default function HistoryTable({ rows, symbol, canFinance, onManage }) {
  const today = todayInLagos();
  return (
    <div className="table-wrap">
      <table className="table table--stack">
        <thead>
          <tr>
            <th>Sale</th>
            <th>Customer</th>
            <th>Incoming product</th>
            <th className="num">Allowance</th>
            <th>Given out</th>
            <th className="num">Cash received</th>
            <th>Status</th>
            <th className="num">Resale</th>
            {canFinance && <th className="num">Profit</th>}
            {onManage && <th aria-label="Actions" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const qty = Number(r.quantity);
            const cost =
              canFinance && r.acquisition_cost != null
                ? Number(r.acquisition_cost)
                : null;
            const costEdited = cost !== null && cost !== Number(r.unit_value);
            const resold = Number(r.resale_units) > 0;
            const profit =
              r.resale_profit == null ? null : Number(r.resale_profit);
            const overdue =
              r.status === "reserved" &&
              r.reserved_until &&
              r.reserved_until < today;
            const paidOut = Number(r.cash_paid_out);

            return (
              <tr
                key={r.id}
                className={r.status === "reversed" ? "is-inactive" : ""}
              >
                <td className="cell-main">
                  <div className="sale-cell">
                    <Link
                      className="product-cell__name"
                      to={`/sales/${r.sale_id}`}
                    >
                      {r.sale_label}
                    </Link>
                    <div className="product-cell__sub">
                      {formatDateTime(r.sold_at)}
                    </div>
                    {r.sale_status === "voided" && (
                      <span className="badge badge--danger">Voided</span>
                    )}
                  </div>
                </td>
                <td className="cell-wrap" data-label="Customer">
                  <Link to={`/customers/${r.customer_id}`}>
                    {r.customer_name || "Customer"}
                  </Link>
                </td>
                <td className="cell-wrap" data-label="Incoming product">
                  <div className="sale-cell">
                    <Link
                      className="product-cell__name"
                      to={`/inventory?q=${encodeURIComponent(r.product_name)}`}
                    >
                      {r.name}
                    </Link>
                    <div className="product-cell__sub">
                      {conditionLabel(r.condition)}
                      {qty !== 1 ? ` · ${formatQty(qty)} units` : ""}
                    </div>
                    {r.identifier && (
                      <div className="product-cell__sub">ID {r.identifier}</div>
                    )}
                  </div>
                </td>
                <td className="num" data-label="Allowance">
                  <span className="amount-stack">
                    <span>{formatMoney(r.line_value, symbol)}</span>
                    {qty !== 1 && (
                      <span className="product-cell__sub">
                        {formatQty(qty)} × {formatMoney(r.unit_value, symbol)}
                      </span>
                    )}
                    {costEdited && (
                      <span className="product-cell__sub">
                        Cost value {formatMoney(cost, symbol)} each
                      </span>
                    )}
                  </span>
                </td>
                <td className="cell-wrap" data-label="Given out">
                  {r.given_out || "—"}
                </td>
                <td className="num" data-label="Cash received">
                  <span className="amount-stack">
                    <span>{formatMoney(r.cash_received, symbol)}</span>
                    {paidOut > 0 && (
                      <span className="product-cell__sub">
                        Paid out {formatMoney(paidOut, symbol)}
                      </span>
                    )}
                  </span>
                </td>
                <td data-label="Status">
                  <span className="amount-stack">
                    <span className="badge-row">
                      <TradeInStatusBadge status={r.status} />
                      {overdue && (
                        <span className="badge badge--warning">Overdue</span>
                      )}
                    </span>
                    {r.status === "reserved" && (
                      <span className="product-cell__sub">
                        {r.reserved_customer_name
                          ? `For ${r.reserved_customer_name}`
                          : "Held"}
                        {r.reserved_until
                          ? ` until ${dateOnly(r.reserved_until)}`
                          : ""}
                      </span>
                    )}
                  </span>
                </td>
                <td className="num" data-label="Resale">
                  {resold ? (
                    <span className="amount-stack">
                      <span>{formatMoney(r.resale_revenue, symbol)}</span>
                      <span className="product-cell__sub">
                        <Link to={`/sales/${r.resale_sale_id}`}>
                          {r.resale_sale_label}
                        </Link>{" "}
                        · {formatDate(r.resale_sold_at)}
                      </span>
                      {Number(r.resale_units) < qty && (
                        <span className="product-cell__sub">
                          {formatQty(r.resale_units)} of {formatQty(qty)} sold
                        </span>
                      )}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                {canFinance && (
                  <td
                    className={`num${profit !== null && profit < 0 ? " th-loss" : ""}`}
                    data-label="Profit"
                  >
                    {profit === null ? "—" : formatMoney(profit, symbol)}
                  </td>
                )}
                {onManage && (
                  <td className="num">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => onManage(r)}
                    >
                      Manage
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
