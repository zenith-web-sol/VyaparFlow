import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { t } from '@/lib/i18n';

export default function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? t('Switch to light theme') : t('Switch to dark theme')}
      className="inline-flex h-11 w-11 items-center justify-center rounded-md border bg-card text-foreground transition-colors hover:bg-muted"
    >
      {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
