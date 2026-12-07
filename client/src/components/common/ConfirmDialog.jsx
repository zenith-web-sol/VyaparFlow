import { useState } from 'react';
import Dialog from './Dialog';
import AppButton from './AppButton';
import { t } from '@/lib/i18n';

// "Are you sure?" window. onConfirm may be async; the button shows a spinner and
// the window cannot be closed until it finishes. onConfirm should handle its own
// errors (for example with a toast) and close the dialog by updating the parent.
export default function ConfirmDialog({ title, description, confirmLabel = t('Confirm'), onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} description={description} onClose={onClose} size="sm" dismissible={!busy}>
      <div className="flex flex-wrap justify-end gap-2">
        <AppButton variant="secondary" onClick={onClose} disabled={busy} data-autofocus>
          {t('Cancel')}
        </AppButton>
        <AppButton onClick={handleConfirm} loading={busy}>
          {confirmLabel}
        </AppButton>
      </div>
    </Dialog>
  );
}
