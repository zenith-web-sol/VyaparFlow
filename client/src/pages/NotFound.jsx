import { Link } from 'react-router-dom';
import { t } from '@/lib/i18n';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-5xl font-extrabold">404</h1>
      <p className="text-muted-foreground">{t('This page does not exist.')}</p>
      <Link to="/" className="text-primary underline underline-offset-4">
        {t('Back to home')}
      </Link>
    </main>
  );
}
