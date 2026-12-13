import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Field from "../../components/ui/Field";
import Pagination from "../../components/ui/Pagination";
import ExportButton from "../../components/reports/ExportButton";
import SummaryCards from "../../components/trade-ins/SummaryCards";
import CustomerFilter from "../../components/trade-ins/CustomerFilter";
import HistoryTable from "../../components/trade-ins/HistoryTable";
import ManageItemModal from "../../components/trade-ins/ManageItemModal";
import { useAuth } from "../../context/AuthContext";
import { useCategories } from "../../hooks/useCategories";
import { useDebounced } from "../../hooks/useDebounced";
import { useListQuery } from "../../hooks/useListQuery";
import { getCustomer } from "../../data/customers";
import {
  HISTORY_SORTS,
  HISTORY_STATUS_FILTERS,
  TRADE_IN_STATUS_LABELS,
  conditionLabel,
  getTradeInSummary,
  listTradeInHistory,
} from "../../data/tradeIns";
import { csvDateTime, csvMoney } from "../../lib/csv";
import { todayInLagos } from "../../lib/analytics";

const INITIAL_LIST = { rows: [], total: 0, error: "" };
const INITIAL_TOTALS = { summary: null, error: "" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (v) => DATE_RE.test(v ?? "") && !Number.isNaN(Date.parse(v));

export default function TradeInsPage() {
  const { business, can } = useAuth();
  const businessId = business.id;
  const symbol = business.currency_symbol ?? "₦";
  const canFinance = can("finance.view");
  const canExport = can("reports.view");
  const canSell = can("sales.create");
  const { categories, waitingForNetwork } = useCategories();

  // Filters live in the URL, so back/forward and bookmarks work.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const rawStatus = params.get("status");
  const status = HISTORY_STATUS_FILTERS.some((s) => s.value === rawStatus)
    ? rawStatus
    : "all";
  const rawCustomer = params.get("customer") ?? "";
  const customer = UUID.test(rawCustomer) ? rawCustomer : "";
  const rawCategory = params.get("category") ?? "";
  const category = UUID.test(rawCategory) ? rawCategory : "";
  const from = validDate(params.get("from")) ? params.get("from") : "";
  const to = validDate(params.get("to")) ? params.get("to") : "";
  const rawSort = params.get("sort");
  const sort = HISTORY_SORTS[rawSort] ? rawSort : "newest";
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value == null) next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in changes)) next.delete("page"); // any filter change returns to page 1
    setParams(next, { replace: true });
  }

  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebounced(search, 300);
  useEffect(() => {
    if (debouncedSearch.trim() !== q) update({ q: debouncedSearch.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // The URL carries the customer id; look up the name to show who it is.
  const [customerName, setCustomerName] = useState("");
  useEffect(() => {
    if (!customer) return;
    let cancelled = false;
    getCustomer(businessId, customer).then(({ data }) => {
      if (!cancelled) setCustomerName(data?.name ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, [businessId, customer]);

  const [notice, setNotice] = useState("");
  const [managed, setManaged] = useState(null);

  const list = useListQuery(
    listTradeInHistory,
    {
      businessId,
      q,
      status,
      from,
      to,
      customerId: customer,
      categoryId: category,
      sort,
      page,
    },
    INITIAL_LIST,
  );
  const totals = useListQuery(
    getTradeInSummary,
    {
      businessId,
      status,
      from,
      to,
      customerId: customer,
      categoryId: category,
    },
    INITIAL_TOTALS,
  );

  const filtered = Boolean(
    q || status !== "all" || customer || category || from || to,
  );
  const badRange = Boolean(from && to && from > to);

  function clearFilters() {
    setSearch("");
    setParams({}, { replace: true });
  }

  // CSV of exactly what the filters show. Cost and profit only with finance.view.
  const exportColumns = useMemo(() => {
    const cols = [
      { header: "Sale number", value: (r) => r.sale_label },
      { header: "Date and time", value: (r) => csvDateTime(r.sold_at) },
      { header: "Customer", value: (r) => r.customer_name },
      { header: "Incoming product", value: (r) => r.name },
      { header: "Category", value: (r) => r.category_name ?? "" },
      { header: "Condition", value: (r) => conditionLabel(r.condition) },
      { header: "Identifier", value: (r) => r.identifier ?? "" },
      { header: "Quantity", value: (r) => r.quantity },
      {
        header: `Allowance (${symbol})`,
        value: (r) => csvMoney(r.line_value),
      },
      { header: "Product given out", value: (r) => r.given_out ?? "" },
      {
        header: `Cash received (${symbol})`,
        value: (r) => csvMoney(r.cash_received),
      },
      {
        header: "Status",
        value: (r) => TRADE_IN_STATUS_LABELS[r.status] ?? r.status,
      },
      {
        header: `Resale revenue (${symbol})`,
        value: (r) =>
          Number(r.resale_units) > 0 ? csvMoney(r.resale_revenue) : "",
      },
      { header: "Resale sale", value: (r) => r.resale_sale_label ?? "" },
      {
        header: "Resale date",
        value: (r) => (r.resale_sold_at ? csvDateTime(r.resale_sold_at) : ""),
      },
    ];
    if (canFinance)
      cols.push(
        {
          header: `Cost value each (${symbol})`,
          value: (r) =>
            r.acquisition_cost == null ? "" : csvMoney(r.acquisition_cost),
        },
        {
          header: `Resale profit (${symbol})`,
          value: (r) =>
            r.resale_profit == null ? "" : csvMoney(r.resale_profit),
        },
      );
    return cols;
  }, [symbol, canFinance]);

  const fetchExportPage = (pg, pageSize) =>
    listTradeInHistory({
      businessId,
      q,
      status,
      from,
      to,
      customerId: customer,
      categoryId: category,
      sort,
      page: pg,
      pageSize,
    });

  return (
    <>
      <PageHeader
        title="Trade-ins"
        subtitle="Products you took in from customers, and what happened to them"
      />

      {notice && (
        <div className="alert alert--success" role="status">
          {notice}{" "}
          <button
            type="button"
            className="link-btn"
            onClick={() => setNotice("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <SummaryCards
        summary={totals.summary}
        loading={totals.loading}
        symbol={symbol}
        canFinance={canFinance}
        status={status}
      />
      {totals.error && (
        <div className="alert alert--danger" role="alert">
          Could not load the summary: {totals.error}
        </div>
      )}

      <section className="card toolbar">
        <div className="toolbar__top">
          <div className="toolbar__search">
            <Search size={16} aria-hidden="true" />
            <input
              className="input"
              type="search"
              aria-label="Search trade-ins"
              placeholder="Search product, identifier, customer or sale number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canExport && (
            <div className="toolbar__actions">
              <ExportButton
                filename={`ledgerly-trade-ins-${todayInLagos()}.csv`}
                columns={exportColumns}
                fetchPage={fetchExportPage}
                disabled={list.total === 0}
              />
            </div>
          )}
        </div>

        <div className="toolbar__filters toolbar__filters--sales">
          <Field
            as="select"
            label="Status"
            value={status}
            onChange={(e) =>
              update({ status: e.target.value === "all" ? "" : e.target.value })
            }
          >
            {HISTORY_STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Field>
          <CustomerFilter
            businessId={businessId}
            customerId={customer}
            customerName={customerName}
            onChange={(id) => update({ customer: id })}
          />
          <Field
            as="select"
            label="Category"
            value={category}
            disabled={waitingForNetwork}
            onChange={(e) => update({ category: e.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Field>
          <Field
            as="select"
            label="Sort by"
            value={sort}
            onChange={(e) =>
              update({
                sort: e.target.value === "newest" ? "" : e.target.value,
              })
            }
          >
            {Object.entries(HISTORY_SORTS).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </Field>
          <Field
            label="From"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => update({ from: e.target.value })}
          />
          <Field
            label="To"
            type="date"
            value={to}
            min={from || undefined}
            error={
              badRange ? "The end date is before the start date." : undefined
            }
            onChange={(e) => update({ to: e.target.value })}
          />
        </div>
      </section>

      <section className="card" aria-busy={list.loading}>
        {list.error ? (
          <div className="alert alert--danger" role="alert">
            Could not load trade-ins: {list.error}{" "}
            {page > 1 && (
              <button
                type="button"
                className="link-btn"
                onClick={() => update({ page: "" })}
              >
                Back to page 1
              </button>
            )}
          </div>
        ) : list.loading && list.rows.length === 0 ? (
          <div className="empty">
            <div className="spinner" style={{ margin: "0 auto" }} />
          </div>
        ) : list.total === 0 ? (
          <div className="empty">
            <h2 className="card__title">
              {filtered
                ? "No trade-ins match your filters"
                : "No trade-ins yet"}
            </h2>
            <p className="card__sub">
              {filtered
                ? "Try a different search, a wider date range, or clear the filters."
                : "When a customer pays part of a sale with their own product, it is recorded here."}
            </p>
            <div
              className="kit-row"
              style={{ justifyContent: "center", marginTop: "var(--space-4)" }}
            >
              {filtered && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
              {!filtered && canSell && (
                <Link to="/sales/new" className="btn btn--primary">
                  New sale
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <HistoryTable
              rows={list.rows}
              symbol={symbol}
              canFinance={canFinance}
              onManage={setManaged}
            />
            <Pagination
              page={page}
              total={list.total}
              onPage={(n) => update({ page: n > 1 ? String(n) : "" })}
            />
          </>
        )}
      </section>
      {managed && (
        <ManageItemModal
          key={managed.id}
          item={managed}
          businessId={businessId}
          symbol={symbol}
          canFinance={canFinance}
          onClose={() => setManaged(null)}
          onChanged={(message) => {
            setManaged(null);
            setNotice(message);
            list.reload();
            totals.reload();
          }}
        />
      )}
    </>
  );
}
