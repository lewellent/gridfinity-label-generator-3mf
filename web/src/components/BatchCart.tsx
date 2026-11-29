import { useState } from "react";
import type { LabelInput } from "../types/label";
import { LabelPreview } from "./LabelPreview";

export interface BatchItem {
  id: string;
  label: LabelInput;
  quantity: number;
}

interface BatchCartProps {
  items: BatchItem[];
  /** How many more copies of the label being edited still fit on the plate. */
  roomLeft: number;
  newestId: string | null;
  baseColor: string;
  markColor: string;
  busy: boolean;
  onQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onDownload: () => void;
}

export function BatchCart({
  items,
  roomLeft,
  newestId,
  baseColor,
  markColor,
  busy,
  onQuantity,
  onRemove,
  onClear,
  onDownload,
}: BatchCartProps) {
  // Phones: the cart is a bar along the bottom that opens into a sheet
  const [open, setOpen] = useState(false);
  const total = items.reduce((n, i) => n + i.quantity, 0);
  const countText = `${total} ${total === 1 ? "label" : "labels"}`;

  return (
    <aside className={`cart${open ? " cart-open" : ""}`} aria-label="Print batch">
      <button type="button" className="cart-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="cart-title">Print batch</span>
        <span className="cart-count">{countText}</span>
      </button>

      <div className="cart-body">
        {items.length === 0 ? (
          <p className="cart-empty">
            Design a label and press <strong>Add to batch</strong>. Everything you add downloads together as one 3MF,
            laid out on a single plate.
          </p>
        ) : (
          <ul className="cart-list">
            {items.map((item) => {
              const units = item.label.labelWidth ?? 1;
              const fullAt = roomLeft <= 0;
              return (
                <li key={item.id} className={`cart-item${item.id === newestId ? " cart-item-new" : ""}`}>
                  <div className="cart-mock">
                    <LabelPreview label={item.label} baseColor={baseColor} markColor={markColor} pxPerMm={6} />
                  </div>
                  <div className="cart-meta">
                    <span className="cart-name">{item.label.title || "Untitled"}</span>
                    <span className="cart-size">
                      {units} {units === 1 ? "unit" : "units"}
                    </span>
                  </div>
                  <div className="cart-actions">
                    <div className="stepper" role="group" aria-label={`Copies of ${item.label.title}`}>
                      <button
                        type="button"
                        aria-label="One fewer copy"
                        disabled={item.quantity <= 1}
                        onClick={() => onQuantity(item.id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span aria-live="polite">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="One more copy"
                        disabled={fullAt}
                        title={fullAt ? "The plate is full" : undefined}
                        onClick={() => onQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <button type="button" className="cart-remove" onClick={() => onRemove(item.id)}>
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="cart-foot">
        {items.length > 0 ? (
          <p className="cart-room">
            {roomLeft > 0
              ? `Room on the plate for about ${roomLeft} more like the one you're editing.`
              : "The plate is full. Download this batch and start another."}
          </p>
        ) : null}
        <button type="button" className="cart-download" disabled={items.length === 0 || busy} onClick={onDownload}>
          {busy ? "Building 3MF…" : `Download batch (${countText})`}
        </button>
        {items.length > 0 ? (
          <button type="button" className="cart-clear" onClick={onClear}>
            Clear batch
          </button>
        ) : null}
      </div>
    </aside>
  );
}
