import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  History,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  SearchX,
  Tags,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useApiList } from '@/hooks/useApiList';
import { toast } from '@/store/toastStore';
import { ROLES } from '@/lib/roles';
import { getErrorMessage } from '@/lib/api';
import { cn, formatINR } from '@/lib/utils';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import Dialog from '@/components/common/Dialog';
import SelectField from '@/components/common/SelectField';
import DataTable from '@/components/common/DataTable';
import Pagination from '@/components/common/Pagination';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listProducts, listCategories, archiveProduct, restoreProduct } from './productsApi';
import AdjustStockDialog from '@/features/stock/AdjustStockDialog';
import ProductHistoryDialog from '@/features/stock/ProductHistoryDialog';
import ProductFormDialog from './ProductFormDialog';
import CategoryManager from './CategoryManager';

const PAGE_SIZE = 20;
const SORT_OPTIONS = [
  ['name', 'Name (A to Z)'],
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['stock_asc', 'Stock: low to high'],
  ['stock_desc', 'Stock: high to low'],
];

export default function ProductsPage() {
  const isOwner = useAuthStore((state) => state.user?.role) === ROLES.OWNER;
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters live in the address bar, so a reload or the Back button keeps them.
  const q = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? '';
  const status = searchParams.get('status') ?? 'active';
  const lowOnly = searchParams.get('low') === '1';
  const sort = searchParams.get('sort') ?? 'name';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const hasFilters = Boolean(q || category || lowOnly || status !== 'active');

  const setParam = useCallback(
    (key, value) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page'); // a new filter starts again at page 1
          return next;
        },
        { replace: true }
      ),
    [setSearchParams]
  );

  // Search box: wait until the person pauses typing before asking the server.
  const [searchText, setSearchText] = useState(q);
  useEffect(() => {
    if (searchText.trim() === q) return undefined;
    const timer = setTimeout(() => setParam('q', searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText, q, setParam]);

  // ---- data ----
  const [categories, setCategories] = useState([]);

  const apiParams = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: q || undefined,
      category: category || undefined,
      status,
      lowStock: lowOnly ? 'true' : undefined,
      sort,
    }),
    [page, q, category, status, lowOnly, sort]
  );
  const list = useApiList(listProducts, apiParams);
  const reload = list.reload;

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => {}); // the filter just stays empty; the products list shows its own error
  }, []);

  // If the last product on the last page goes away, step back a page.
  const pages = list.data?.pagination.pages ?? 1;
  useEffect(() => {
    if (list.data && !list.loading && page > pages) setParam('page', pages > 1 ? String(pages) : '');
  }, [list.data, list.loading, page, pages, setParam]);

  // ---- dialogs ----
  const [formState, setFormState] = useState({ open: false, product: null });
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [adjusting, setAdjusting] = useState(null);
  const [viewingHistory, setViewingHistory] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const handleSaved = (product, { isEdit, imageProblem }) => {
    toast.success(isEdit ? 'Product updated' : 'Product added');
    if (imageProblem) toast.error(`The product was saved, but its picture was not: ${imageProblem}`);
    setFormState({ open: false, product: null });
    reload();
  };

  const confirmArchive = async () => {
    setArchiveBusy(true);
    try {
      await archiveProduct(archiving.id);
      toast.success('Product archived');
      setArchiving(null);
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
      setArchiving(null);
    } finally {
      setArchiveBusy(false);
    }
  };

  const handleRestore = async (product) => {
    try {
      await restoreProduct(product.id);
      toast.success('Product restored');
      reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const clearFilters = () => {
    setSearchText('');
    setSearchParams({}, { replace: true });
  };

  const handleAdjusted = ({ product }) => {
    toast.success(`Stock updated: ${product.name} now has ${product.stock} ${product.unit}`);
    setAdjusting(null);
    reload();
  };

  const items = list.data?.items ?? [];

  const columns = [
    {
      key: 'product',
      header: 'Product',
      cell: (product) => (
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
            {product.image ? (
              <img src={product.image.url} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <Package size={18} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium">{product.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {product.sku}
              {!product.isActive && (
                <span className="ms-2 rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">Archived</span>
              )}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', className: 'text-muted-foreground', cell: (product) => product.category?.name ?? 'None' },
    { key: 'price', header: 'Price', align: 'right', className: 'tabular', cell: (product) => formatINR(product.sellingPrice) },
    ...(isOwner
      ? [
          {
            key: 'cost',
            header: 'Cost',
            align: 'right',
            className: 'tabular text-muted-foreground',
            cell: (product) => formatINR(product.costPrice),
          },
        ]
      : []),
    { key: 'stock', header: 'Stock', align: 'right', cell: (product) => <StockBadge product={product} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (product) => (
        <div className="flex justify-end gap-1">
          <RowButton icon={History} label="History" name={product.name} onClick={() => setViewingHistory(product)} />
          {isOwner && (
            <>
              <RowButton icon={PackagePlus} label="Adjust" name={product.name} onClick={() => setAdjusting(product)} />
              <RowButton icon={Pencil} label="Edit" name={product.name} onClick={() => setFormState({ open: true, product })} />
              {product.isActive ? (
                <RowButton icon={Archive} label="Archive" name={product.name} onClick={() => setArchiving(product)} />
              ) : (
                <RowButton icon={ArchiveRestore} label="Restore" name={product.name} onClick={() => handleRestore(product)} />
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        description="Your catalogue, prices and stock levels."
        actions={
          isOwner && (
            <>
              <AppButton variant="secondary" onClick={() => setCategoriesOpen(true)}>
                <Tags size={16} aria-hidden="true" />
                Categories
              </AppButton>
              <AppButton onClick={() => setFormState({ open: true, product: null })}>
                <Plus size={16} aria-hidden="true" />
                Add product
              </AppButton>
            </>
          )
        }
      />

      <form
        role="search"
        aria-label="Filter products"
        onSubmit={(event) => event.preventDefault()}
        className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end"
      >
        <div>
          <label htmlFor="product-search" className="mb-1.5 block text-sm font-medium">
            Search
          </label>
          <input
            id="product-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Name or SKU"
            autoComplete="off"
            className="h-11 w-full rounded-md border border-field-border bg-card px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring"
          />
        </div>
        <SelectField label="Category" value={category} onChange={(event) => setParam('category', event.target.value)}>
          <option value="">All categories</option>
          <option value="none">No category</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Show" value={status} onChange={(event) => setParam('status', event.target.value === 'active' ? '' : event.target.value)}>
          <option value="active">Active products</option>
          <option value="archived">Archived products</option>
          <option value="all">All products</option>
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(event) => setParam('sort', event.target.value === 'name' ? '' : event.target.value)}>
          {SORT_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <label className="flex h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(event) => setParam('low', event.target.checked ? '1' : '')}
            className="h-5 w-5 accent-[var(--primary)]"
          />
          Low stock only
        </label>
      </form>

      {/* Body */}
      {!list.data && list.loading && <TableSkeleton rows={6} columns={isOwner ? 6 : 4} />}

      {list.error && (
        <EmptyState
          icon={AlertCircle}
          title="Could not load products"
          description={list.error}
          action={<AppButton onClick={reload}>Try again</AppButton>}
        />
      )}

      {list.data && !list.error && items.length === 0 && (
        hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="No products match"
            description="Try a different search or remove some filters."
            action={<AppButton variant="secondary" onClick={clearFilters}>Clear filters</AppButton>}
          />
        ) : (
          <EmptyState
            icon={Package}
            title="No products yet"
            description={isOwner ? 'Add your first product to start tracking prices and stock.' : 'The owner has not added any products yet.'}
            action={
              isOwner && (
                <AppButton onClick={() => setFormState({ open: true, product: null })}>
                  <Plus size={16} aria-hidden="true" />
                  Add your first product
                </AppButton>
              )
            }
          />
        )
      )}

      {list.data && !list.error && items.length > 0 && (
        <div aria-busy={list.loading} className={cn('transition-opacity', list.loading && 'opacity-60')}>
          <DataTable
            caption="Products, with price and stock"
            columns={columns}
            rows={items}
            getRowKey={(product) => product.id}
            minWidth="48rem"
            rowClassName={(product) => (product.isActive ? undefined : 'bg-muted/30')}
          />
          <Pagination pagination={list.data.pagination} onPageChange={(next) => setParam('page', next > 1 ? String(next) : '')} />
        </div>
      )}

      {formState.open && (
        <ProductFormDialog
          product={formState.product}
          categories={categories}
          onClose={() => setFormState({ open: false, product: null })}
          onSaved={handleSaved}
        />
      )}

      {adjusting && <AdjustStockDialog product={adjusting} onClose={() => setAdjusting(null)} onSaved={handleAdjusted} />}
      {viewingHistory && <ProductHistoryDialog product={viewingHistory} onClose={() => setViewingHistory(null)} />}

      {categoriesOpen && <CategoryManager onClose={() => setCategoriesOpen(false)} onChanged={setCategories} />}

      {archiving && (
        <Dialog
          title={`Archive ${archiving.name}?`}
          description="It disappears from your product list and from new orders. Past orders keep it, and you can restore it any time."
          onClose={() => setArchiving(null)}
          size="sm"
          dismissible={!archiveBusy}
        >
          <div className="flex flex-wrap justify-end gap-2">
            <AppButton variant="secondary" onClick={() => setArchiving(null)} disabled={archiveBusy} data-autofocus>
              Cancel
            </AppButton>
            <AppButton onClick={confirmArchive} loading={archiveBusy}>
              Archive
            </AppButton>
          </div>
        </Dialog>
      )}
    </>
  );
}

function RowButton({ icon: Icon, label, name, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} ${name}`}
      className="inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium hover:bg-muted"
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  );
}

// Shows the number plus a word when something needs attention, so the meaning
// never depends on colour alone.
function StockBadge({ product }) {
  const out = product.stock === 0;
  const low = !out && product.stock <= product.lowStockThreshold;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="tabular">
        {product.stock} {product.unit}
      </span>
      {(out || low) && (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-semibold',
            out ? 'bg-danger/15 text-danger' : 'bg-warning/15 text-warning'
          )}
        >
          {out ? 'Out of stock' : 'Low'}
        </span>
      )}
    </span>
  );
}
