import { useEffect, useRef, useState } from "react";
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
  // Narrow screens: an icon in the top right opens the cart as a drawer
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const total = items.reduce((n, i) => n + i.quantity, 0);
  const countText = `${total} ${total === 1 ? "label" : "labels"}`;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    fabRef.current?.focus();
  }

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className="cart-fab"
        aria-label={`Open print batch (${countText})`}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          <rect
            x="3"
            y="12.5"
            width="18"
            height="6.5"
            rx="1.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M5.5 9.5h13M8 6h8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
        {total > 0 ? <span className="cart-badge">{total}</span> : null}
      </button>
      {open ? <div className="cart-backdrop" onClick={close} /> : null}
      <aside
        className={`cart${open ? " cart-open" : ""}`}
        aria-label="Print batch"
      >
        <div className="cart-head">
          <span className="cart-title">Print batch</span>
          <span className="cart-count">{countText}</span>
          <button
            ref={closeRef}
            type="button"
            className="cart-close"
            aria-label="Close print batch"
            onClick={close}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="cart-body">
          {items.length === 0 ? (
            <p className="cart-empty">
              Design a label and press <strong>Add to batch</strong>. Everything
              you add downloads together as one 3MF, laid out on a single plate.
            </p>
          ) : (
            <ul className="cart-list">
              {items.map((item) => {
                const units = item.label.labelWidth ?? 1;
                const fullAt = roomLeft <= 0;
                return (
                  <li
                    key={item.id}
                    className={`cart-item${item.id === newestId ? " cart-item-new" : ""}`}
                  >
                    <div className="cart-mock">
                      <LabelPreview
                        label={item.label}
                        baseColor={baseColor}
                        markColor={markColor}
                        pxPerMm={6}
                      />
                    </div>
                    <div className="cart-meta">
                      <span className="cart-name">
                        {item.label.title || "Untitled"}
                      </span>
                      <span className="cart-size">
                        {units} {units === 1 ? "unit" : "units"} wide
                      </span>
                    </div>
                    <div className="cart-actions">
                      <div
                        className="stepper"
                        role="group"
                        aria-label={`Copies of ${item.label.title}`}
                      >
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
                      <button
                        type="button"
                        className="cart-remove"
                        onClick={() => onRemove(item.id)}
                      >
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
          <button
            type="button"
            className="cart-download"
            disabled={items.length === 0 || busy}
            onClick={onDownload}
          >
            {busy ? "Building 3MF…" : `Download batch (${countText})`}
          </button>
          {items.length > 0 ? (
            <button type="button" className="cart-clear" onClick={onClear}>
              Clear batch
            </button>
          ) : null}
        </div>
      </aside>
    </>
  );
}
