import { useEffect, useState } from 'react';
import { getOrientedSize, getProduct, getLayoutTotal } from '../core/planner.js';
import type { RoomDimensions, RoomLayout } from '../types';

interface DetailsPanelProps {
  layout: RoomLayout;
  formatCurrency: (price: number) => string;
  onRoomDimension: (field: keyof RoomDimensions, value: string) => void;
  onRotate: (itemId: string) => void;
  onRemove: (itemId: string) => void;
}

export default function DetailsPanel({ layout, formatCurrency, onRoomDimension, onRotate, onRemove }: DetailsPanelProps) {
  const [widthDraft, setWidthDraft] = useState(String(layout.room.widthFt));
  const [depthDraft, setDepthDraft] = useState(String(layout.room.depthFt));
  const selected = layout.items.find((item) => item.id === layout.selectedId);
  const product = selected ? getProduct(selected.productId) : undefined;
  const size = selected && product ? getOrientedSize(product, selected.rotation) : null;
  const quantities = new Map<string, number>();

  for (const item of layout.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + 1);
  }

  useEffect(() => setWidthDraft(String(layout.room.widthFt)), [layout.room.widthFt]);
  useEffect(() => setDepthDraft(String(layout.room.depthFt)), [layout.room.depthFt]);

  return (
    <aside className="details-panel" aria-label="Room details and shopping list">
      <section className="details-section room-settings">
        <div className="section-title"><div><span className="eyebrow">THE SPACE</span><h2>Room details</h2></div><span className="section-icon" aria-hidden="true">⌂</span></div>
        <div className="dimensions-form">
          <label>Width <span><input type="number" min="8" max="30" step="0.5" value={widthDraft} aria-label="Room width in feet" onChange={(event) => setWidthDraft(event.target.value)} onBlur={() => onRoomDimension('widthFt', widthDraft)} /> <small>ft</small></span></label>
          <span className="dimension-times">×</span>
          <label>Length <span><input type="number" min="8" max="30" step="0.5" value={depthDraft} aria-label="Room length in feet" onChange={(event) => setDepthDraft(event.target.value)} onBlur={() => onRoomDimension('depthFt', depthDraft)} /> <small>ft</small></span></label>
        </div>
        <div className="dimensions-note"><span aria-hidden="true">ⓘ</span> Measurements are approximate.</div>
      </section>

      <section className="details-section selected-section">
        <div className="section-title"><div><span className="eyebrow">ON THE FLOOR</span><h2>Selected piece</h2></div><span className="item-count">{layout.items.length} {layout.items.length === 1 ? 'item' : 'items'}</span></div>
        {!selected || !product || !size ? (
          <div className="empty-selection"><span className="empty-selection-icon">↖</span><strong>Select a piece</strong><span>Choose an item on the floor plan to inspect it.</span></div>
        ) : (
          <>
            <div className="selected-product">
              <div className={`product-swatch tone-${product.tone}`}>{product.icon}</div>
              <div><h3>{product.name}</h3><span>{product.category}</span></div>
            </div>
            <div className="selection-details">
              <div><span>Footprint</span><strong>{size.widthIn}″ × {size.depthIn}″</strong></div>
              <div><span>Price</span><strong>{formatCurrency(product.price)}</strong></div>
            </div>
            <div className="selection-actions">
              <button className="button button-subtle" type="button" aria-label="Rotate selected item" onClick={() => onRotate(selected.id)}>↻ <span>Rotate</span></button>
              <button className="button button-subtle button-remove" type="button" aria-label="Remove selected item" onClick={() => onRemove(selected.id)}>× <span>Remove</span></button>
            </div>
          </>
        )}
        <p className="keyboard-hint">Tip: select an item, then use <kbd>R</kbd> to rotate or arrow keys to nudge.</p>
      </section>

      <section className="details-section list-section">
        <div className="section-title"><div><span className="eyebrow">YOUR LIST</span><h2>Room total</h2></div><span className="list-icon" aria-hidden="true">☷</span></div>
        <div className="total-price">{formatCurrency(getLayoutTotal(layout))}</div>
        <div className="estimate-note">Estimated product total <span aria-hidden="true">ⓘ</span></div>
        <div className="summary-list">
          {quantities.size === 0 ? (
            <p className="summary-empty">Add a piece from the catalog to start your list.</p>
          ) : [...quantities.entries()].map(([productId, quantity]) => {
            const itemProduct = getProduct(productId);
            if (!itemProduct) return null;
            return (
              <div className="summary-row" key={productId}>
                <span className="summary-quantity">{quantity}×</span>
                <span className="summary-name">{itemProduct.name}</span>
                <strong>{formatCurrency(itemProduct.price * quantity)}</strong>
              </div>
            );
          })}
        </div>
        <p className="price-disclaimer">Excludes delivery, assembly and taxes.</p>
      </section>
      <div className="side-note"><span aria-hidden="true">✦</span> A room that feels like you.</div>
    </aside>
  );
}