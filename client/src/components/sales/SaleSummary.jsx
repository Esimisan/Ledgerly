import BalanceText from "../customers/BalanceText";
import { formatMoney } from "../../lib/format";
import { toCents } from "../../lib/saleInput";

function discountLabel(quote, promoCode) {
  switch (quote.discount_source) {
    case "customer":
      return `Customer discount (${Number(quote.customer_discount_percent)}%)`;
    case "promo":
      return `Promo ${promoCode.trim().toUpperCase()}`;
    case "manual":
      return "Manual discount";
    default:
      return "Discount";
  }
}

// settled = the quote on screen matches the cart (otherwise the numbers are dimmed).
// tradeIn = { allowanceCents } for a trade-in sale, otherwise null.
export default function SaleSummary({
  quote,
  settled,
  symbol,
  paidCents,
  customer,
  promoCode,
  tradeIn = null,
}) {
  if (!quote)
    return <p className="card__sub">Add products to see the total.</p>;

  const total = toCents(quote.total);
  const discount = Number(quote.discount_total);
  const allowance = tradeIn ? tradeIn.allowanceCents : 0;
  // What the customer still has to pay after the allowance, or what we pay out.
  const due = tradeIn ? Math.max(total - allowance, 0) : total;
  const payout = tradeIn ? Math.max(allowance - total, 0) : 0;
  const remainder = due - paidCents;

  return (
    <>
      <dl className={`summary ${settled ? "" : "is-stale"}`}>
        <div className="summary__row">
          <dt>Subtotal</dt>
          <dd>{formatMoney(quote.subtotal, symbol)}</dd>
        </div>
        {discount > 0 && (
          <div className="summary__row">
            <dt>{discountLabel(quote, promoCode)}</dt>
            <dd>−{formatMoney(discount, symbol)}</dd>
          </div>
        )}
        <div className="summary__row summary__row--total">
          <dt>{tradeIn ? "Sale value" : "Total"}</dt>
          <dd>{formatMoney(quote.total, symbol)}</dd>
        </div>
        {tradeIn && (
          <>
            <div className="summary__row">
              <dt>Less: trade-in allowance</dt>
              <dd>−{formatMoney(allowance / 100, symbol)}</dd>
            </div>
            {payout > 0 ? (
              <div className="summary__row summary__row--payout">
                <dt>Cash paid out to customer</dt>
                <dd>{formatMoney(payout / 100, symbol)}</dd>
              </div>
            ) : (
              <div className="summary__row summary__row--total">
                <dt>Balance due from customer</dt>
                <dd>{formatMoney(due / 100, symbol)}</dd>
              </div>
            )}
          </>
        )}
        <div className="summary__row">
          <dt>Paid now</dt>
          <dd>{formatMoney(paidCents / 100, symbol)}</dd>
        </div>
        {remainder > 0 && (
          <div className="summary__row summary__row--owes">
            <dt>{customer ? "On credit" : "Still to pay"}</dt>
            <dd>{formatMoney(remainder / 100, symbol)}</dd>
          </div>
        )}
        {remainder < 0 && (
          <div className="summary__row summary__row--over">
            <dt>Paid too much by</dt>
            <dd>{formatMoney(Math.abs(remainder) / 100, symbol)}</dd>
          </div>
        )}
      </dl>

      {tradeIn && (
        <p className="card__sub">
          The allowance is payment in kind. It is not a discount, and the sale
          value above is what counts as your revenue.
        </p>
      )}

      {Number(quote.price_adjustment_total) !== 0 && (
        <p className="card__sub">
          Agreed prices are{" "}
          {formatMoney(Math.abs(Number(quote.price_adjustment_total)), symbol)}{" "}
          {Number(quote.price_adjustment_total) > 0 ? "below" : "above"} list
          price. This is not recorded as a discount or as debt.
        </p>
      )}

      {customer && remainder > 0 && (
        <p className="card__sub">
          {customer.name}&rsquo;s balance after this sale:{" "}
          <BalanceText
            value={Number(customer.balance) + remainder / 100}
            symbol={symbol}
          />
        </p>
      )}
    </>
  );
}
