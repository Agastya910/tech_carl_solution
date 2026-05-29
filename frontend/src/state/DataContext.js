import React, { createContext, useCallback, useContext, useState } from 'react';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch a page of items from the server. Accepts an AbortController signal so
  // callers can cancel an in-flight request on unmount (prevents setState on an
  // unmounted component). Uses a relative URL so the CRA proxy points it at the
  // backend.
  const fetchItems = useCallback(async ({ q = '', page = 1, limit = 20, signal } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (q) params.set('q', q);

      const res = await fetch(`/api/items?${params.toString()}`, { signal });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();

      setItems(data.items);
      setTotal(data.total);
      setPage(data.page);
      setHasMore(data.hasMore);
    } catch (err) {
      // Aborts are expected on unmount / param change — ignore them.
      if (err.name === 'AbortError') return;
      setError(err.message || 'Something went wrong');
      setItems([]);
      setTotal(0);
      setHasMore(false);
    } finally {
      // Don't flip loading off for an aborted request; the next one owns it.
      if (!signal || !signal.aborted) setLoading(false);
    }
  }, []);

  return (
    <DataContext.Provider
      value={{ items, total, page, limit, hasMore, loading, error, fetchItems }}
    >
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);
