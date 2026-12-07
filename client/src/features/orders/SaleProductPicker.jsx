import { useEffect, useId, useState } from 'react';
import { listProducts } from '@/features/products/productsApi';
import { formatINR } from '@/lib/utils';

// Search active products by name or SKU. Products with no stock cannot be picked.
export default function SaleProductPicker({ excludeIds, onPick }) {
  const inputId = useId();
  const [text, setText] = useState('');
  const [state, setState] = useState({ items: [], loading: false, error: '' });

  useEffect(() => {
    const term = text.trim();
    if (!term) {
      setState({ items: [], loading: false, error: '' });
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState((previous) => ({ ...previous, loading: true, error: '' }));
      listProducts({ search: term, limit: 8, status: 'active' }, { signal: controller.signal })
        .then((data) => setState({ items: data.items, loading: false, error: '' }))
        .catch((error) => {
          if (error.code === 'ERR_CANCELED') return;
          setState({ items: [], loading: false, error: 'Could not search products. Try again.' });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  const results = state.items.filter((product) => !excludeIds.includes(product.id));

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
        Add a product
      </label>
      <input
        id={inputId}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search by name or SKU"
        autoComplete="off"
        className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
      />
      <div aria-live="polite" className="mt-2">
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {text.trim() && !state.loading && !state.error && results.length === 0 && <p className="text-sm text-muted-foreground">No matching products to add.</p>}
        {results.length > 0 && (
          <ul className="divide-y rounded-md border bg-card">
            {results.map((product) => {
              const soldOut = product.stock < 1;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      onPick(product);
                      setText('');
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{product.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {product.sku} · {soldOut ? 'Out of stock' : `${product.stock} ${product.unit} in stock`}
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-sm">{formatINR(product.sellingPrice)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
