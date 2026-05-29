import React, { useEffect, useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Items from './Items';
import ItemDetail from './ItemDetail';
import { DataProvider } from '../state/DataContext';

// Resolve the initial theme: stored preference first, then OS setting.
function getInitialTheme() {
  const stored = typeof localStorage !== 'undefined' && localStorage.getItem('theme');
  if (stored === 'light' || stored === 'dark') return stored;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function App() {
  const [theme, setTheme] = useState(getInitialTheme);

  // Reflect the theme on <html> so the CSS tokens swap, and persist the choice.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      /* ignore storage errors (e.g. private mode) */
    }
  }, [theme]);

  return (
    <DataProvider>
      <header className="app-header">
        <Link className="brand" to="/">
          🛍️ Items Catalog
        </Link>
        <button
          type="button"
          className="theme-toggle"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </header>
      <Routes>
        <Route path="/" element={<Items />} />
        <Route path="/items/:id" element={<ItemDetail />} />
      </Routes>
    </DataProvider>
  );
}

export default App;
