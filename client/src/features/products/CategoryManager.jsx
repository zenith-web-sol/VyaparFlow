import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Trash2 } from 'lucide-react';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/store/toastStore';
import Dialog from '@/components/common/Dialog';
import AppButton from '@/components/common/AppButton';
import { Skeleton } from '@/components/common/Skeletons';
import { listCategories, createCategory, renameCategory, deleteCategory } from './productsApi';

// Add, rename and delete categories. A category that products use cannot be
// deleted (the server enforces that too), so the button explains why.
export default function CategoryManager({ onClose, onChanged }) {
  const [categories, setCategories] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [rowError, setRowError] = useState({ id: null, message: '' });
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    try {
      const items = await listCategories();
      setCategories(items);
      setLoadError('');
      return items;
    } catch (error) {
      setLoadError(getErrorMessage(error));
      return null;
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    const items = await load();
    if (items) onChanged(items);
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    const name = newName.trim();
    if (name.length < 2) {
      setAddError('Category name must be at least 2 characters');
      return;
    }
    setAdding(true);
    setAddError('');
    try {
      await createCategory(name);
      setNewName('');
      toast.success('Category added');
      await refresh();
    } catch (error) {
      setAddError(getErrorMessage(error));
    } finally {
      setAdding(false);
    }
  };

  const handleRename = async (event, id) => {
    event.preventDefault();
    const name = editName.trim();
    if (name.length < 2) {
      setRowError({ id, message: 'Category name must be at least 2 characters' });
      return;
    }
    try {
      await renameCategory(id, name);
      setEditingId(null);
      setRowError({ id: null, message: '' });
      toast.success('Category renamed');
      await refresh();
    } catch (error) {
      setRowError({ id, message: getErrorMessage(error) });
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteCategory(id);
      setConfirmId(null);
      toast.success('Category deleted');
      await refresh();
    } catch (error) {
      setConfirmId(null);
      setRowError({ id, message: getErrorMessage(error) });
    }
  };

  return (
    <Dialog
      title="Manage categories"
      description="Group products so they are easy to find."
      onClose={onClose}
      size="sm"
    >
      <form onSubmit={handleAdd} noValidate className="mb-5">
        <label htmlFor="new-category" className="mb-1.5 block text-sm font-medium">
          New category
        </label>
        <div className="flex gap-2">
          <input
            id="new-category"
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            maxLength={60}
            autoComplete="off"
            data-autofocus
            aria-invalid={addError ? 'true' : 'false'}
            aria-describedby={addError ? 'new-category-error' : undefined}
            className="h-11 min-w-0 flex-1 rounded-md border border-field-border bg-card px-3 text-sm focus-visible:border-ring"
          />
          <AppButton type="submit" loading={adding}>
            Add
          </AppButton>
        </div>
        {addError && (
          <p id="new-category-error" role="alert" className="mt-1.5 text-xs text-danger">
            {addError}
          </p>
        )}
      </form>

      {loadError && (
        <p role="alert" className="text-sm text-danger">
          {loadError}
        </p>
      )}
      {!categories && !loadError && (
        <div className="space-y-2">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      )}
      {categories && categories.length === 0 && (
        <p className="text-sm text-muted-foreground">No categories yet. Add your first one above.</p>
      )}

      {categories && categories.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {categories.map((category) => {
            const editing = editingId === category.id;
            const confirming = confirmId === category.id;
            const inUse = category.productCount > 0;
            return (
              <li key={category.id} className="px-3 py-2">
                {editing ? (
                  <form onSubmit={(event) => handleRename(event, category.id)} className="flex gap-2" noValidate>
                    <input
                      type="text"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      maxLength={60}
                      autoComplete="off"
                      aria-label={`New name for ${category.name}`}
                      className="h-11 min-w-0 flex-1 rounded-md border border-field-border bg-card px-3 text-sm focus-visible:border-ring"
                    />
                    <button
                      type="submit"
                      aria-label="Save name"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted"
                    >
                      <Check size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setRowError({ id: null, message: '' });
                      }}
                      className="h-11 rounded-md px-3 text-sm hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{category.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                      </p>
                    </div>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(category.id)}
                          className="h-11 rounded-md px-3 text-sm font-semibold text-danger hover:bg-danger/10"
                        >
                          Confirm delete
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className="h-11 rounded-md px-3 text-sm hover:bg-muted">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(category.id);
                            setEditName(category.name);
                            setRowError({ id: null, message: '' });
                          }}
                          aria-label={`Rename ${category.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted"
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(category.id)}
                          disabled={inUse}
                          aria-label={inUse ? `Delete ${category.name} (in use by products)` : `Delete ${category.name}`}
                          title={inUse ? 'Move or archive its products first' : undefined}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-md text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                )}
                {rowError.id === category.id && (
                  <p role="alert" className="mt-1.5 text-xs text-danger">
                    {rowError.message}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 flex justify-end">
        <AppButton variant="secondary" onClick={onClose}>
          Done
        </AppButton>
      </div>
    </Dialog>
  );
}
