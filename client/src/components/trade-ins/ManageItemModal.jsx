import { useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../ui/Modal";
import { TradeInStatusBadge } from "../sales/SaleBadges";
import TradeInPhotos from "./TradeInPhotos";
import StatusActionForm from "./StatusActionForm";
import ItemDetailsForm from "./ItemDetailsForm";
import ValuationForm from "./ValuationForm";
import { useAuth } from "../../context/AuthContext";
import {
  ACTION_LABELS,
  LIVE_STATUSES,
  STATUS_ACTIONS,
  conditionLabel,
} from "../../data/tradeIns";
import { formatDate, formatMoney, formatQty } from "../../lib/format";

const dateOnly = (v) => (v ? formatDate(`${v}T12:00:00`) : "—");

// item = one row of the trade_in_history view. onChanged(message) is called after a successful change.
export default function ManageItemModal({
  item,
  businessId,
  symbol,
  canFinance,
  onClose,
  onChanged,
}) {
  const { can } = useAuth();
  const [view, setView] = useState("overview"); // overview | details | valuation | an action key
  const live = LIVE_STATUSES.includes(item.status);
  const canStatus = can("sales.trade_in");
  const canValuation =
    can("trade_ins.edit_valuation") && item.status !== "reversed";
  const actions = canStatus ? (STATUS_ACTIONS[item.status] ?? []) : [];
  const specs = Object.entries(item.specs ?? {});
  const back = () => setView("overview");

  let title = item.name;
  if (view === "details") title = live ? "Edit details" : "Edit notes";
  else if (view === "valuation") title = "Edit cost value";
  else if (view !== "overview") title = ACTION_LABELS[view];

  return (
    <Modal open onClose={onClose} title={title}>
      {view === "details" ? (
        <ItemDetailsForm
          item={item}
          businessId={businessId}
          onBack={back}
          onDone={onChanged}
        />
      ) : view === "valuation" ? (
        <ValuationForm
          item={item}
          businessId={businessId}
          symbol={symbol}
          canFinance={canFinance}
          onBack={back}
          onDone={onChanged}
        />
      ) : view !== "overview" ? (
        <StatusActionForm
          action={view}
          item={item}
          businessId={businessId}
          symbol={symbol}
          onBack={back}
          onDone={onChanged}
        />
      ) : (
        <div className="manage__section">
          <div className="badge-row">
            <TradeInStatusBadge status={item.status} />
          </div>

          <dl className="trade-item__facts">
            <div>
              <dt>Condition</dt>
              <dd>{conditionLabel(item.condition)}</dd>
            </div>
            <div>
              <dt>Quantity</dt>
              <dd>{formatQty(item.quantity)}</dd>
            </div>
            <div>
              <dt>Allowance</dt>
              <dd className="trade-item__amount">
                {formatMoney(item.line_value, symbol)}
              </dd>
            </div>
            {canFinance && item.acquisition_cost != null && (
              <div>
                <dt>Cost value (each)</dt>
                <dd className="trade-item__amount">
                  {formatMoney(item.acquisition_cost, symbol)}
                </dd>
              </div>
            )}
            {item.category_name && (
              <div>
                <dt>Category</dt>
                <dd>{item.category_name}</dd>
              </div>
            )}
            {item.identifier && (
              <div>
                <dt>Identifier</dt>
                <dd className="trade-item__id">{item.identifier}</dd>
              </div>
            )}
            {specs.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="trade-item__id">{v}</dd>
              </div>
            ))}
            {item.status === "reserved" && (
              <div>
                <dt>Held for</dt>
                <dd>
                  {item.reserved_customer_name || "—"}
                  {item.reserved_until
                    ? ` until ${dateOnly(item.reserved_until)}`
                    : ""}
                </dd>
              </div>
            )}
          </dl>

          {item.reserved_note && item.status === "reserved" && (
            <p className="trade-item__notes">{item.reserved_note}</p>
          )}
          {item.condition_notes && (
            <p className="trade-item__notes">{item.condition_notes}</p>
          )}
          <TradeInPhotos paths={item.photo_paths} />

          <p className="card__sub">
            <Link to={`/sales/${item.sale_id}`}>Sale {item.sale_label}</Link>
            {" · "}
            <Link to={`/inventory?q=${encodeURIComponent(item.product_name)}`}>
              View in inventory
            </Link>
          </p>

          {(actions.length > 0 || canStatus || canValuation) && (
            <div className="manage__actions">
              {actions.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`btn btn--sm ${a === "write_off" ? "btn--danger-outline" : "btn--secondary"}`}
                  onClick={() => setView(a)}
                >
                  {ACTION_LABELS[a]}
                </button>
              ))}
              {canStatus && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setView("details")}
                >
                  {live ? "Edit details" : "Edit notes"}
                </button>
              )}
              {canValuation && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setView("valuation")}
                >
                  Edit cost value
                </button>
              )}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
