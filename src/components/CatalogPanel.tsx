import { useEffect, useRef, useState } from 'react';
import { PRODUCTS } from '../core/planner.js';

const categories = ['All', 'Living', 'Bedroom', 'Dining', 'Storage', 'Decor'];

interface CatalogPanelProps {
  onAddProduct: (productId: string) => void;
  formatCurrency: (price: number) => string;
}

export default function CatalogPanel({ onAddProduct, formatCurrency }: CatalogPanelProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleProducts = PRODUCTS.filter((product) => {
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    const matchesSearch = `${product.name} ${product.category}`.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesSearch;
  });

  return (
    <aside className="catalog-panel" aria-label="Furniture catalog">
      <div className="panel-intro">
        <span className="eyebrow">MAKE IT YOURS</span>
        <h1>Find your fit.</h1>
        <p>Pick a piece and add it to your room.</p>
      </div>
      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input
          ref={searchRef}
          type="search"
          placeholder="Search furniture"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <kbd>⌘ K</kbd>
      </label>
      <nav className="filter-list" aria-label="Furniture categories">
        {categories.map((category) => (
          <button
            className={`filter-chip${activeCategory === category ? ' is-active' : ''}`}
            key={category}
            type="button"
            aria-pressed={activeCategory === category}
            onClick={() => setActiveCategory(category)}
          >
            {category}
          </button>
        ))}
      </nav>
      <div className="catalog-heading">
        <span>Pieces for your space</span>
        <span className="catalog-count">{visibleProducts.length}</span>
      </div>
      <div className="catalog-list">
        {visibleProducts.length === 0 ? (
          <div className="catalog-empty">No pieces match that search.</div>
        ) : visibleProducts.map((product) => (
          <article className="catalog-card" key={product.id}>
            <div className={`catalog-swatch tone-${product.tone}`} aria-hidden="true">{product.icon}</div>
            <div className="catalog-info">
              <h3>{product.name}</h3>
              <span>{product.widthIn}″ × {product.depthIn}″</span>
              <strong>{formatCurrency(product.price)}</strong>
            </div>
            <button
              className="add-button"
              type="button"
              aria-label={`Add ${product.name}`}
              title="Add to room"
              onClick={() => onAddProduct(product.id)}
            >
              +
            </button>
          </article>
        ))}
      </div>
      <div className="catalog-tip"><span aria-hidden="true">✳</span><span>Good to know: all pieces are shown to scale.</span></div>
    </aside>
  );
}