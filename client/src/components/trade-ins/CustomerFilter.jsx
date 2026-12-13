import { useState } from "react";
import { Search } from "lucide-react";
import { useDebounced } from "../../hooks/useDebounced";
import { useListQuery } from "../../hooks/useListQuery";
import { searchCustomers } from "../../data/customers";

const EMPTY_SEARCH = { rows: [], error: "" };
const searchFor = ({ businessId, text }) =>
  searchCustomers({ businessId, q: text });

// onChange(id, name); onChange("", "") clears the choice.
export default function CustomerFilter({
  businessId,
  label = "Customer",
  placeholder = "Any customer",
  customerId,
  customerName,
  onChange,
}) {
  const [term, setTerm] = useState("");
  const debounced = useDebounced(term, 250);
  const text = debounced.trim();
  const state = useListQuery(searchFor, { businessId, text }, EMPTY_SEARCH, {
    enabled: Boolean(text),
  });

  if (customerId) {
    return (
      <div className="field">
        <span className="field__label">{label}</span>
        <div className="chosen">
          <div className="chosen__body">
            <strong className="product-cell__name">
              {customerName || "Selected customer"}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onChange("", "")}
          >
            Clear
          </button>
        </div>
      </div>
    );
  }

  const showing = term.trim() !== "";
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="toolbar__search">
        <Search size={16} aria-hidden="true" />
        <input
          className="input"
          type="search"
          aria-label={`Search ${label.toLowerCase()}`}
          placeholder={placeholder}
          autoComplete="off"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      {showing && state.error && (
        <p className="field__error" role="alert">
          Could not search customers: {state.error}
        </p>
      )}
      {showing && !state.error && (
        <>
          {state.rows.length === 0 && !state.loading ? (
            <p className="field__hint">No customers match “{term.trim()}”.</p>
          ) : (
            <ul className="pick-list" aria-busy={state.loading}>
              {state.rows.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="pick-item"
                    onClick={() => {
                      onChange(c.id, c.name);
                      setTerm("");
                    }}
                  >
                    <span className="pick-item__body">
                      <span className="product-cell__name">{c.name}</span>
                      <span className="product-cell__sub">
                        {c.phone || "No phone number"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
