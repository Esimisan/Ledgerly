import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { prepareImage } from "../../lib/settingsImages";
import {
  MAX_PHOTOS,
  PHOTO_MAX_SIDE,
  makePhoto,
  revokePhoto,
} from "../../lib/tradeInInput";

// Photos stay on this device until the trade-in is recorded; then they are uploaded.
export default function IncomingPhotos({ photos, onAdd, onRemove, disabled }) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const room = MAX_PHOTOS - photos.length;

  async function pick(files) {
    const chosen = files.slice(0, room);
    if (chosen.length === 0) return;
    setError("");
    setWorking(true);
    const added = [];
    for (const file of chosen) {
      const res = await prepareImage(file, PHOTO_MAX_SIDE);
      if (res.error) setError(res.error);
      else added.push(makePhoto(res));
    }
    setWorking(false);
    if (added.length) onAdd(added);
  }

  return (
    <div className="incoming__group">
      <span className="incoming__label">Photos (optional)</span>
      <div className="photo-grid">
        {photos.map((p, i) => (
          <div className="photo-tile" key={p.key}>
            <img src={p.url} alt={`Photo ${i + 1}`} />
            <button
              type="button"
              className="photo-tile__remove"
              aria-label={`Remove photo ${i + 1}`}
              disabled={disabled}
              onClick={() => {
                revokePhoto(p);
                onRemove(p.key);
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <div>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={disabled || working || room <= 0}
          onClick={() => input.current?.click()}
        >
          <Camera size={16} aria-hidden="true" />{" "}
          {working ? "Preparing…" : "Add photos"}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          pick(files);
        }}
      />
      <p className="field__hint">
        Up to {MAX_PHOTOS} photos. They are resized for you.
      </p>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
