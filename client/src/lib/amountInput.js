// "1500000.5" -> "1,500,000.5". Keeps digits and one dot, at most 2 decimals.
export function formatAmountInput(value, maxDecimals = 2) {
  const s = String(value ?? "").replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  let int = dot === -1 ? s : s.slice(0, dot);
  const dec =
    dot === -1
      ? null
      : s
          .slice(dot + 1)
          .replace(/\./g, "")
          .slice(0, maxDecimals);
  int = int.replace(/^0+(?=\d)/, ""); // "007" -> "7"
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (dec === null) return grouped;
  return `${grouped === "" ? "0" : grouped}.${dec}`;
}

// onChange helper: formats the text and puts the cursor back where it was.
export function handleMoneyChange(e, setValue) {
  const el = e.target;
  const raw = el.value;
  const caret = el.selectionStart ?? raw.length;
  const digitsBefore = raw.slice(0, caret).replace(/[^\d.]/g, "").length;
  const next = formatAmountInput(raw);
  setValue(next);
  requestAnimationFrame(() => {
    let seen = 0;
    let pos = 0;
    while (pos < next.length && seen < digitsBefore) {
      if (/[\d.]/.test(next[pos])) seen += 1;
      pos += 1;
    }
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      /* the field may have unmounted */
    }
  });
}
