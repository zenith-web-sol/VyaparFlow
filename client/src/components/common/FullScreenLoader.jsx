import { Loader2 } from 'lucide-react';

// Shown while the app checks whether the visitor already has a session.
export default function FullScreenLoader() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center">
      <Loader2 size={28} className="animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
