import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Field from "../../components/ui/Field";
import CartTable from "../../components/sales/CartTable";
import CustomerPicker from "../../components/sales/CustomerPicker";
import IncomingItemsEditor from "../../components/sales/IncomingItemsEditor";
import PaymentsEditor from "../../components/sales/PaymentsEditor";
import ProductPicker from "../../components/sales/ProductPicker";
import SaleSummary from "../../components/sales/SaleSummary";
import SaleTypeSwitch from "../../components/sales/SaleTypeSwitch";
import { useAuth } from "../../context/AuthContext";
import { useImageUrls } from "../../hooks/useImageUrls";
import {
  createSale,
  createTradeInSale,
  quoteSale,
  saleError,
} from "../../data/sales";
import { TRADE_IN_STATUS_LABELS } from "../../data/tradeIns";
import { formatMoney, formatDate } from "../../lib/format";
import { handleMoneyChange } from "../../lib/amountInput";
import {
  checkManual,
  newPayment,
  parseAmount,
  parsePrice,
  parseQty,
  todayLocal,
  toCents,
} from "../../lib/saleInput";
import {
  MAX_INCOMING,
  MAX_PHOTOS,
  checkIncoming,
  deleteUploaded,
  duplicateIdentifiers,
  incomingAllowanceCents,
  newIncoming,
  revokePhoto,
  toTradeInPayload,
  uploadIncomingPhotos,
} from "../../lib/tradeInInput";

const EMPTY_QUOTE = { key: null, data: null, error: "" };

export default function NewSalePage() {
  const { business, can } = useAuth();
  const businessId = business.id;
  const symbol = business.currency_symbol ?? "₦";
  const canManual = can("discounts.manage");
  const canAdjust = can("sales.adjust_price");
  const tradeInsOn =
    Boolean(business.trade_ins_enabled) && can("sales.trade_in");

  const [kind, setKind] = useState("standard"); // "standard" | "trade_in"
  const isTradeIn = tradeInsOn && kind === "trade_in";
  const [incoming, setIncoming] = useState(() => [newIncoming()]);

  const [customer, setCustomer] = useState(null); // null = walk-in
  const [cart, setCart] = useState([]);
  const [promo, setPromo] = useState("");
  const [manualOn, setManualOn] = useState(false);
  const [manual, setManual] = useState({ type: "percent", value: "" });
  const manualCheck = checkManual(manualOn, manual);
  const [payments, setPayments] = useState(() => [newPayment()]);
  const [notes, setNotes] = useState("");
  const [saleDate, setSaleDate] = useState(todayLocal);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(null); // the success panel
  const [refresh, setRefresh] = useState(0); // bumped to force a new quote

  const imageUrls = useImageUrls(cart.map((l) => l.imagePath));

  // ---------- what the server should price ----------
  const items = cart.map((l) => ({
    productId: l.productId,
    quantity: parseQty(l.quantity),
    unitPrice: l.adjusted ? parsePrice(l.agreed) : null,
  }));
  const allQtyValid =
    cart.length > 0 && items.every((i) => i.quantity !== null);
  const allPricesValid = cart.every(
    (l) => !l.adjusted || parsePrice(l.agreed) !== null,
  );
  const effectiveManual =
    manualCheck.active && manualCheck.valid
      ? { type: manual.type, value: manualCheck.value }
      : null;
  const promoClean = promo.trim();
  const canQuote =
    allQtyValid &&
    allPricesValid &&
    !(manualCheck.active && !manualCheck.valid);
  // Anything that changes the price changes this key. A quote is only trusted
  // while its key matches the one on screen. (The trade-in allowance does not
  // change the price, so it is not part of the key.)
  const quoteKey = JSON.stringify([
    customer?.id ?? null,
    items.map((i) => [i.productId, i.quantity, i.unitPrice]),
    promoClean.toLowerCase(),
    effectiveManual,
    refresh,
  ]);

  const [quoteState, setQuoteState] = useState(EMPTY_QUOTE);
  // Not priceable: forget the old quote. This replaces the reset the effect used
  // to do (React allows a guarded state update during render).
  if (!canQuote && quoteState !== EMPTY_QUOTE) setQuoteState(EMPTY_QUOTE);

  useEffect(() => {
    if (!canQuote) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data, error } = await quoteSale({
        businessId,
        customerId: customer?.id,
        items,
        promoCode: promoClean,
        manual: effectiveManual,
      });
      if (cancelled) return;
      setQuoteState(
        error
          ? { key: quoteKey, data: null, error: saleError(error) }
          : { key: quoteKey, data, error: "" },
      );
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey, canQuote]);

  const quote = quoteState.data;
  const current = quoteState.key === quoteKey;
  const settled = current; // loading is simply "the quote on screen is not for this key yet"
  const quoteLines = Object.fromEntries(
    (quote?.lines ?? []).map((l) => [l.product_id, l]),
  );

  // ---------- incoming products (trade-in only) ----------
  const incomingChecks = incoming.map(checkIncoming);
  const incomingHasErrors = incomingChecks.some(
    (c) => Object.keys(c.errors).length > 0,
  );
  const incomingIncomplete = incomingChecks.some((c) => c.incomplete);
  const duplicateIds = duplicateIdentifiers(incoming);
  const allowanceCents = isTradeIn ? incomingAllowanceCents(incoming) : 0;

  const patchIncoming = (key, change) =>
    setIncoming((rows) =>
      rows.map((r) =>
        r.key === key
          ? { ...r, ...(typeof change === "function" ? change(r) : change) }
          : r,
      ),
    );
  const addIncoming = () =>
    setIncoming((rows) =>
      rows.length < MAX_INCOMING ? [...rows, newIncoming()] : rows,
    );
  function removeIncoming(key) {
    incoming.find((r) => r.key === key)?.photos.forEach(revokePhoto);
    setIncoming((rows) => {
      const keep = rows.filter((r) => r.key !== key);
      return keep.length ? keep : [newIncoming()];
    });
  }
  const addPhotos = (key, added) =>
    patchIncoming(key, (r) => ({
      photos: [...r.photos, ...added].slice(0, MAX_PHOTOS),
    }));
  const removePhoto = (key, photoKey) =>
    patchIncoming(key, (r) => ({
      photos: r.photos.filter((p) => p.key !== photoKey),
    }));

  // ---------- payments ----------
  const totalCents = quote ? toCents(quote.total) : 0;
  // The cash the customer still has to pay: the whole total, or the total less the allowance.
  const dueCents = isTradeIn
    ? Math.max(totalCents - allowanceCents, 0)
    : totalCents;
  const payoutCents = isTradeIn ? Math.max(allowanceCents - totalCents, 0) : 0;
  const paidCents = payments.reduce((sum, p) => {
    const a = parseAmount(p.amount);
    return a === null ? sum : sum + toCents(a);
  }, 0);
  const rowsInvalid = payments.some(
    (p) => p.amount.trim() !== "" && parseAmount(p.amount) === null,
  );
  const remainder = dueCents - paidCents;

  // ---------- why Save might be off (the first reason wins) ----------
  let blocker = "";
  if (cart.length === 0) blocker = "Add at least one product.";
  else if (!allQtyValid) blocker = "Fix the quantities marked in red.";
  else if (!allPricesValid) blocker = "Fix the prices marked in red.";
  else if (isTradeIn && !customer)
    blocker = "Choose the customer who is trading in.";
  else if (isTradeIn && incomingHasErrors)
    blocker = "Fix the incoming products marked in red.";
  else if (isTradeIn && incomingIncomplete)
    blocker =
      "Fill in the name, condition and agreed value of each incoming product.";
  else if (isTradeIn && duplicateIds.size > 0)
    blocker = "The same identifier is used on two incoming products.";
  else if (saleDate === "" || saleDate > todayLocal())
    blocker = "Choose a sale date that is today or earlier.";
  else if (manualCheck.active && !manualCheck.valid)
    blocker = "Fix the manual discount.";
  else if (quoteState.error) blocker = "Fix the problem shown above.";
  else if (!settled) blocker = "Updating prices…";
  else if (quote?.promo_error) blocker = "Fix or clear the promo code.";
  else if (quote?.lines?.some((l) => !l.stock_ok))
    blocker = "Lower the quantities that are above stock.";
  else if (rowsInvalid) blocker = "Fix the payment amounts.";
  else if (remainder < 0)
    blocker = isTradeIn
      ? "Payments are more than the balance due."
      : "Payments are more than the sale total.";
  else if (remainder > 0 && !customer)
    blocker =
      "Enter the full payment, or choose a customer to put the unpaid part on credit.";
  const canSave = !blocker && !busy;

  // ---------- cart actions ----------
  function addProduct(p) {
    setSubmitError("");
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === p.id);
      if (i >= 0) {
        const next = [...c];
        const q = Number(next[i].quantity) || 0;
        next[i] = { ...next[i], quantity: String(+(q + 1).toFixed(3)) };
        return next;
      }
      return [
        ...c,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          price: p.selling_price,
          onHand: p.quantity_on_hand,
          imagePath: p.image_path,
          quantity: "1",
          agreed: "",
          adjusted: false,
        },
      ];
    });
  }
  const setQty = (productId, value) =>
    setCart((c) =>
      c.map((l) => (l.productId === productId ? { ...l, quantity: value } : l)),
    );
  const removeLine = (productId) =>
    setCart((c) => c.filter((l) => l.productId !== productId));

  function reset() {
    incoming.forEach((r) => r.photos.forEach(revokePhoto));
    setIncoming([newIncoming()]);
    setCustomer(null);
    setCart([]);
    setPromo("");
    setManualOn(false);
    setManual({ type: "percent", value: "" });
    setPayments([newPayment()]);
    setNotes("");
    setSubmitError("");
    setDone(null);
    setSaleDate(todayLocal());
  }

  const setPrice = (productId, value) =>
    setCart((c) =>
      c.map((l) =>
        l.productId === productId ? { ...l, agreed: value, adjusted: true } : l,
      ),
    );
  const onPrice = (productId, e) =>
    handleMoneyChange(e, (v) => setPrice(productId, v));
  const resetPrice = (productId) =>
    setCart((c) =>
      c.map((l) =>
        l.productId === productId ? { ...l, agreed: "", adjusted: false } : l,
      ),
    );

  async function save() {
    if (!canSave) return;
    setSubmitError("");
    setBusy(true);

    const common = {
      businessId,
      customerId: customer?.id,
      items,
      payments: payments
        .filter((p) => parseAmount(p.amount) !== null)
        .map((p) => ({
          method: p.method,
          amount: parseAmount(p.amount),
          reference: p.reference,
        })),
      promoCode: promoClean,
      manual: effectiveManual,
      notes,
      soldOn: saleDate,
    };

    // Trade-in: photos go to Storage first, because the database function takes their paths.
    let uploaded = [];
    let tradeIns = null;
    if (isTradeIn) {
      try {
        const up = await uploadIncomingPhotos(businessId, incoming);
        uploaded = up.uploaded;
        tradeIns = toTradeInPayload(incoming, up.pathsByKey);
      } catch (err) {
        setBusy(false);
        const m = saleError(err);
        setSubmitError(
          m.startsWith("Could not reach")
            ? m
            : `A photo could not be uploaded: ${m}`,
        );
        return;
      }
    }

    const { data, error } = isTradeIn
      ? await createTradeInSale({ ...common, tradeIns })
      : await createSale(common);
    setBusy(false);

    if (error) {
      let message = saleError(error);
      if (message.startsWith("Could not reach")) {
        // The save may have worked even though the answer was lost, so the photos stay.
        message +=
          " If you are unsure, check the Sales list before trying again, in case the sale was saved.";
      } else if (uploaded.length > 0) {
        await deleteUploaded(uploaded); // nothing was saved, so the uploads are not needed
      }
      setSubmitError(message);
      setRefresh((n) => n + 1); // re-quote, so changed stock shows up as a warning
      return;
    }

    incoming.forEach((r) => r.photos.forEach(revokePhoto));
    setIncoming([newIncoming()]);
    setDone(data);
  }

  const back = (
    <Link className="back-link" to="/sales">
      <ArrowLeft size={16} aria-hidden="true" /> All sales
    </Link>
  );

  // ---------- success ----------
  if (done) {
    const credit = Number(done.amount_on_credit);
    const discount = Number(done.discount_total);
    const wasTradeIn = Array.isArray(done.trade_in_items);
    const payout = Number(done.cash_paid_out ?? 0);
    return (
      <>
        <PageHeader
          title={wasTradeIn ? "New trade-in" : "New sale"}
          subtitle={wasTradeIn ? "Trade-in recorded" : "Sale recorded"}
        />
        {back}
        <section className="card sale-done" role="status">
          <span className="sale-done__icon">
            <Check size={24} aria-hidden="true" />
          </span>
          <h2 className="card__title">
            {wasTradeIn ? "Trade-in" : "Sale"} {done.sale_label} recorded
          </h2>
          <p className="card__sub">
            {wasTradeIn ? "Sale value" : "Total"}{" "}
            {formatMoney(done.total, symbol)}
            {discount > 0
              ? ` after ${formatMoney(discount, symbol)} discount`
              : ""}
            .
            {wasTradeIn
              ? ` Trade-in allowance ${formatMoney(done.trade_in_total, symbol)}.`
              : ""}{" "}
            Paid {formatMoney(done.amount_paid, symbol)}
            {credit > 0
              ? `, and ${formatMoney(credit, symbol)} put on credit`
              : ""}
            .
            {saleDate !== todayLocal()
              ? ` Dated ${formatDate(done.sold_at)}.`
              : ""}
          </p>
          {payout > 0 && (
            <p className="info-note">
              Hand {formatMoney(payout, symbol)} in cash to the customer
              yourself. The app records it but does not move the money.
            </p>
          )}
          {wasTradeIn && done.trade_in_items.length > 0 && (
            <p className="card__sub">
              Added to your stock:{" "}
              {done.trade_in_items
                .map(
                  (t) =>
                    `${t.name} (${TRADE_IN_STATUS_LABELS[t.status] ?? t.status})`,
                )
                .join(", ")}
              .
            </p>
          )}
          <div className="kit-row" style={{ justifyContent: "center" }}>
            <Link className="btn btn--primary" to={`/sales/${done.sale_id}`}>
              View sale and receipt
            </Link>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={reset}
            >
              {wasTradeIn ? "Record another" : "Record another sale"}
            </button>
          </div>
        </section>
      </>
    );
  }

  // ---------- the till ----------
  const customerPct = customer ? Number(customer.discount_percent) : 0;
  const paymentHint = (() => {
    if (!isTradeIn)
      return customer
        ? `Anything not paid now is added to ${customer.name}'s balance.`
        : "No customer needed. The full amount must be paid now, or choose a customer to put part of it on credit.";
    if (payoutCents > 0)
      return "The allowance is more than the price, so the customer pays nothing now. You pay the difference out to them.";
    return `Only the cash the customer pays now goes here. The allowance is not a payment.${customer ? ` Anything not paid is added to ${customer.name}'s balance.` : ""}`;
  })();

  return (
    <>
      <PageHeader
        title={isTradeIn ? "New trade-in" : "New sale"}
        subtitle={
          isTradeIn
            ? "Sell a product and take the customer's old one as part payment"
            : "Pick products, add a customer if you know them, and take payment"
        }
      />
      {back}

      {tradeInsOn && <SaleTypeSwitch value={kind} onChange={setKind} />}

      <div className="till">
        <div className="till__main">
          <section className="card stack">
            <h2 className="card__title">Customer</h2>
            <CustomerPicker
              businessId={businessId}
              symbol={symbol}
              customer={customer}
              onChange={setCustomer}
              required={isTradeIn}
            />
          </section>

          <section className="card stack">
            <h2 className="card__title">
              {isTradeIn ? "Product being sold" : "Products"}
            </h2>
            <ProductPicker
              businessId={businessId}
              symbol={symbol}
              onAdd={addProduct}
            />
            <CartTable
              cart={cart}
              quoteLines={quoteLines}
              imageUrls={imageUrls}
              symbol={symbol}
              canAdjust={canAdjust}
              onQty={setQty}
              onPrice={onPrice}
              onResetPrice={resetPrice}
              onRemove={removeLine}
            />
          </section>

          {isTradeIn && (
            <IncomingItemsEditor
              rows={incoming}
              symbol={symbol}
              disabled={busy}
              onPatch={patchIncoming}
              onAdd={addIncoming}
              onRemove={removeIncoming}
              onAddPhotos={addPhotos}
              onRemovePhoto={removePhoto}
            />
          )}
        </div>

        <aside className="till__side" aria-label="Discount, payment and total">
          <section className="card stack">
            <h2 className="card__title">Discount</h2>
            <Field
              label="Promo code (optional)"
              value={promo}
              onChange={(e) => setPromo(e.target.value.toUpperCase())}
              disabled={manualCheck.active}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="characters"
              error={current ? quote?.promo_error || undefined : undefined}
              hint={
                manualCheck.active
                  ? "Clear the manual discount to use a promo code."
                  : customerPct > 0
                    ? `${customerPct}% customer discount applies automatically. A promo code is used only if it is larger.`
                    : "Only one discount applies to a sale."
              }
            />
            {current && quote?.promo_note && (
              <p className="info-note">{quote.promo_note}</p>
            )}

            {canManual && (
              <>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={manualOn}
                    disabled={promoClean !== ""}
                    onChange={(e) => {
                      setManualOn(e.target.checked);
                      if (!e.target.checked)
                        setManual((m) => ({ ...m, value: "" }));
                    }}
                  />
                  Give a manual discount instead
                </label>
                {manualOn && (
                  <div className="form-row form-row--2">
                    <Field
                      as="select"
                      label="Type"
                      value={manual.type}
                      onChange={(e) =>
                        setManual((m) => ({ ...m, type: e.target.value }))
                      }
                    >
                      <option value="percent">Percentage</option>
                      <option value="fixed">Fixed amount</option>
                    </Field>
                    <Field
                      label={
                        manual.type === "percent"
                          ? "Percent (%)"
                          : `Amount (${symbol})`
                      }
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={manual.value}
                      error={manualCheck.error || undefined}
                      onChange={(e) =>
                        setManual((m) => ({ ...m, value: e.target.value }))
                      }
                    />
                  </div>
                )}
              </>
            )}
          </section>

          <section className="card stack">
            <h2 className="card__title">Payment</h2>
            <p className="card__sub">{paymentHint}</p>
            {!(isTradeIn && payoutCents > 0 && paidCents === 0) && (
              <PaymentsEditor
                payments={payments}
                onChange={setPayments}
                totalCents={settled ? dueCents : 0}
                symbol={symbol}
              />
            )}
          </section>

          <section className="card stack">
            <h2 className="card__title">Summary</h2>
            {quoteState.error && (
              <div className="alert alert--danger" role="alert">
                {quoteState.error}
              </div>
            )}
            <SaleSummary
              quote={quote}
              settled={settled}
              symbol={symbol}
              paidCents={paidCents}
              customer={customer}
              promoCode={promo}
              tradeIn={isTradeIn ? { allowanceCents } : null}
            />
            <Field
              label="Sale date"
              type="date"
              value={saleDate}
              max={todayLocal()}
              onChange={(e) => setSaleDate(e.target.value)}
              hint={
                saleDate !== todayLocal()
                  ? "This sale will be dated this day in your reports. Stock is taken off now."
                  : "Change this to record a sale from an earlier day."
              }
            />
            <Field
              as="textarea"
              label="Note (optional)"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            {submitError && (
              <div className="alert alert--danger" role="alert">
                {submitError}
              </div>
            )}
            {blocker && (
              <p className="field__hint" role="status">
                {blocker}
              </p>
            )}
            <button
              type="button"
              className="btn btn--primary btn--block"
              disabled={!canSave}
              onClick={save}
            >
              {busy
                ? "Saving…"
                : quote && settled
                  ? `${isTradeIn ? "Record trade-in" : "Record sale"} · ${formatMoney(quote.total, symbol)}`
                  : isTradeIn
                    ? "Record trade-in"
                    : "Record sale"}
            </button>
          </section>
        </aside>
      </div>
    </>
  );
}
