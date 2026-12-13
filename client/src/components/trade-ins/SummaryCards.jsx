import { HISTORY_STATUS_FILTERS } from "../../data/tradeIns";
import { formatMoney, formatQty } from "../../lib/format";

function Metric({ label, value, sub, tone }) {
  return (
    <div className="th-metric">
      <span className="th-metric__label">{label}</span>
      <span
        className={`th-metric__value${tone === "loss" ? " th-metric__value--loss" : ""}`}
      >
        {value}
      </span>
      {sub ? (
        <span
          className={`th-metric__sub${tone === "warn" ? " th-metric__sub--warn" : ""}`}
        >
          {sub}
        </span>
      ) : null}
    </div>
  );
}

function Strip({ cols, children }) {
  return (
    <div className="th-strip" style={{ "--cols": cols }}>
      {children}
    </div>
  );
}

export default function SummaryCards({
  summary,
  loading,
  symbol,
  canFinance,
  status,
}) {
  const s = summary;
  const count = (v) => (s ? Number(v ?? 0).toLocaleString("en") : "—");
  const money = (v) => (s ? formatMoney(v, symbol) : "—");

  const acquired = Number(s?.acquired_count ?? 0);
  const revenue = Number(s?.resale_revenue ?? 0);
  const profit =
    canFinance && s?.resale_profit != null ? Number(s.resale_profit) : null;
  const margin =
    profit !== null && revenue > 0 ? (profit / revenue) * 100 : null;
  const reversed = Number(s?.reversed_count ?? 0);
  const overdue = Number(s?.reserved_overdue ?? 0);

  const title =
    status === "all"
      ? "All trade-ins"
      : (HISTORY_STATUS_FILTERS.find((f) => f.value === status)?.label ??
        "Trade-ins");

  return (
    <section className="card th-panel" aria-busy={loading}>
      <div className="th-head">
        <div>
          <span className="th-eyebrow">Trade-in overview</span>
          <h2 className="th-title">{title}</h2>
        </div>
        {reversed > 0 && status !== "reversed" && (
          <span className="th-note">
            {reversed} reversed (voided sales) not counted
          </span>
        )}
      </div>

      <div className="th-hero">
        <span className="th-metric__label">Allowance given</span>
        <span className="th-hero__value">{money(s?.total_allowance)}</span>
        <span className="th-metric__sub">
          {s
            ? `${acquired.toLocaleString("en")} ${acquired === 1 ? "product" : "products"} acquired · ${formatQty(s.acquired_units)} units`
            : " "}
        </span>
      </div>

      <hr className="th-rule" />

      <Strip cols={canFinance ? 4 : 2}>
        <Metric
          label="Products resold"
          value={count(s?.resold_count)}
          sub={s ? `of ${acquired.toLocaleString("en")} acquired` : ""}
        />
        <Metric label="Resale revenue" value={money(revenue)} />
        {canFinance && (
          <Metric
            label="Profit from resale"
            value={profit === null ? "—" : formatMoney(profit, symbol)}
            tone={profit !== null && profit < 0 ? "loss" : undefined}
            sub="After cost value"
          />
        )}
        {canFinance && (
          <Metric
            label="Margin"
            value={margin === null ? "—" : `${margin.toFixed(1)}%`}
            sub="Of resale revenue"
          />
        )}
      </Strip>

      <hr className="th-rule" />

      <span className="th-eyebrow">Stock status</span>
      <Strip cols={4}>
        <Metric
          label="Awaiting inspection"
          value={count(s?.awaiting_inspection)}
        />
        <Metric label="Awaiting repair" value={count(s?.awaiting_repair)} />
        <Metric label="Available" value={count(s?.available)} />
        <Metric
          label="Reserved"
          value={count(s?.reserved)}
          sub={overdue > 0 ? `${overdue} overdue` : ""}
          tone={overdue > 0 ? "warn" : undefined}
        />
      </Strip>
    </section>
  );
}
