import { X } from "lucide-react";
import { useSignedUrl } from "../../hooks/useSettingsImages";

function Tile({ path, index, onRemove, disabled }) {
  const url = useSignedUrl("trade-in-photos", path);
  return (
    <div className="photo-tile">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={`Photo ${index + 1}`} />
        </a>
      ) : null}
      {onRemove && (
        <button
          type="button"
          className="photo-tile__remove"
          aria-label={`Remove photo ${index + 1}`}
          disabled={disabled}
          onClick={() => onRemove(path)}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// Saved photos. Pass onRemove to show a remove button on each one.
export default function TradeInPhotos({ paths, onRemove, disabled }) {
  if (!paths?.length) return null;
  return (
    <div className="photo-grid">
      {paths.map((p, i) => (
        <Tile
          key={p}
          path={p}
          index={i}
          onRemove={onRemove}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
