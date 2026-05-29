import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

function ItemDetail() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/items/' + id, { signal: controller.signal })
      .then(res => (res.ok ? res.json() : Promise.reject(res)))
      .then(setItem)
      .catch(err => {
        if (err.name === 'AbortError') return; // unmounted — ignore
        setError(true);
      });

    // Cancel the in-flight request on unmount to avoid setState afterwards.
    return () => controller.abort();
  }, [id]);

  if (error) {
    return (
      <main className="detail-page">
        <p>Item not found.</p>
        <button type="button" onClick={() => navigate('/')}>
          ← Back to items
        </button>
      </main>
    );
  }

  if (!item) {
    return (
      <main className="detail-page">
        <div className="card">
          <div className="skeleton skeleton-line" style={{ width: '50%', height: 28 }} />
          <div className="skeleton skeleton-line" style={{ width: '30%' }} />
          <div className="skeleton skeleton-line" style={{ width: '25%' }} />
        </div>
      </main>
    );
  }

  return (
    <main className="detail-page">
      <Link className="back-link" to="/">
        ← Back to items
      </Link>
      <div className="card">
        <h2>{item.name}</h2>
        <p>
          <strong>Category:</strong> {item.category}
        </p>
        <p>
          <strong>Price:</strong> ${item.price}
        </p>
      </div>
    </main>
  );
}

export default ItemDetail;
