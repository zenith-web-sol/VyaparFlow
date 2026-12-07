import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, RefreshCw } from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api';
import BrandLogo from '@/components/common/BrandLogo';
import ThemeToggle from '@/components/common/ThemeToggle';

// Temporary Milestone 1 page: proves the client can talk to the API and the
// API can talk to MongoDB. The real landing page arrives in Milestone 4.
export default function StatusPage() {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  const check = useCallback(async () => {
    setState({ loading: true, data: null, error: null });
    try {
      const res = await api.get('/health');
      setState({ loading: false, data: res.data.data, error: null });
    } catch (err) {
      setState({ loading: false, data: null, error: getErrorMessage(err) });
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const dbOk = state.data?.database === 'connected';

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-8 px-4 py-10">
      <header className="flex items-center justify-between">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <Link to="/login" className="inline-flex h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-muted">
            Log in
          </Link>
          <Link to="/register" className="inline-flex h-11 items-center rounded-md border border-field-border px-3 text-sm font-medium hover:bg-muted">
            Sign up
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="rounded-xl border bg-card p-6 shadow-card" aria-live="polite">
        <h1 className="text-2xl font-extrabold">System status</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Milestone 1 foundation check: client, API and database.
        </p>

        <div className="mt-6 space-y-3">
          {state.loading && (
            <p className="flex items-center gap-2 text-sm">
              <Loader2 className="animate-spin" size={18} aria-hidden="true" /> Checking API...
            </p>
          )}

          {state.error && (
            <p className="flex items-start gap-2 text-sm text-danger">
              <XCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              {state.error}
            </p>
          )}

          {state.data && (
            <>
              <StatusRow ok label="API" value={`${state.data.service} (up ${state.data.uptimeSeconds}s)`} />
              <StatusRow ok={dbOk} label="Database" value={state.data.database} />
            </>
          )}
        </div>

        <button
          type="button"
          onClick={check}
          className="bg-brand-gradient mt-6 inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <RefreshCw size={16} aria-hidden="true" /> Check again
        </button>
      </section>
    </main>
  );
}

function StatusRow({ ok, label, value }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <p className="flex items-center gap-2 text-sm">
      <Icon size={18} className={ok ? 'text-success' : 'text-danger'} aria-hidden="true" />
      <span className="font-medium">{label}:</span>
      <span className="tabular text-muted-foreground">{value}</span>
    </p>
  );
}
