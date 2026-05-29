import React, { useEffect, useRef, useState } from 'react';
import { FixedSizeList } from 'react-window';
import { useData } from '../state/DataContext';
import { Link } from 'react-router-dom';

const PAGE_SIZE = 20;
const ROW_HEIGHT = 56;
const LIST_HEIGHT = 480;

function Items() {
  const { items, total, hasMore, loading, error, fetchItems } = useData();

  // `query` is the live input value; `debouncedQuery` is what we actually send
  // to the server (debounced so we don't fire a request on every keystroke).
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  // Bumped to force a refetch (e.g. the Retry button) without changing q/page.
  const [reloadKey, setReloadKey] = useState(0);

  // Debounce the search box. Reset to page 1 whenever the term changes.
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Single source of fetching: re-runs on search/page change. The
  // AbortController cleanup is the real memory-leak fix — an in-flight request
  // is cancelled if the component unmounts or the inputs change before it
  // resolves, so we never setState on an unmounted component.
  useEffect(() => {
    const controller = new AbortController();
    fetchItems({ q: debouncedQuery, page, limit: PAGE_SIZE, signal: controller.signal });
    return () => controller.abort();
  }, [debouncedQuery, page, reloadKey, fetchItems]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const Row = ({ index, style }) => {
    const item = items[index];
    return (
      <div style={style} role="listitem" className="item-row">
        <Link className="item-link" to={'/items/' + item.id}>
          <span className="item-name">{item.name}</span>
          <span className="item-meta">
            {item.category} · ${item.price}
          </span>
        </Link>
      </div>
    );
  };

  return (
    <main className="items-page">
      <div className="toolbar">
        <label className="search" htmlFor="item-search">
          <span className="visually-hidden">Search items</span>
          <input
            id="item-search"
            type="search"
            placeholder="Search items by name…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoComplete="off"
          />
        </label>
      </div>

      <p className="result-count" aria-live="polite">
        {loading
          ? 'Loading…'
          : `${total} item${total === 1 ? '' : 's'}${debouncedQuery ? ` matching “${debouncedQuery}”` : ''}`}
      </p>

      {error ? (
        <div className="state state-error" role="alert">
          <p>Couldn’t load items: {error}</p>
          <button type="button" onClick={() => setReloadKey(k => k + 1)}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <SkeletonList />
      ) : items.length === 0 ? (
        <div className="state state-empty">
          <p>No items match your search.</p>
        </div>
      ) : (
        <div role="list" className="item-list">
          <FixedSizeList
            height={Math.min(LIST_HEIGHT, items.length * ROW_HEIGHT)}
            itemCount={items.length}
            itemSize={ROW_HEIGHT}
            width="100%"
          >
            {Row}
          </FixedSizeList>
        </div>
      )}

      <nav className="pagination" aria-label="Pagination">
        <button
          type="button"
          onClick={() => setPage(p => Math.max(1, p - 1))}
          disabled={page <= 1 || loading}
        >
          ← Prev
        </button>
        <span className="page-indicator">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => setPage(p => p + 1)}
          disabled={!hasMore || loading}
        >
          Next →
        </button>
      </nav>
    </main>
  );
}

// Animated shimmer placeholder rows shown while a request is in flight.
function SkeletonList() {
  const rows = useRef(Array.from({ length: 8 })).current;
  return (
    <div className="item-list" aria-hidden="true">
      {rows.map((_, i) => (
        <div key={i} className="item-row skeleton-row">
          <div className="skeleton skeleton-line" style={{ width: '60%' }} />
          <div className="skeleton skeleton-line" style={{ width: '30%' }} />
        </div>
      ))}
    </div>
  );
}

export default Items;
