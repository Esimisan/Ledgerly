const OPTIONS = [
  ["standard", "New sale"],
  ["trade_in", "Trade-in / Exchange"],
];

export default function SaleTypeSwitch({ value, onChange }) {
  return (
    <div
      className="segmented type-switch"
      role="radiogroup"
      aria-label="Transaction type"
    >
      {OPTIONS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
