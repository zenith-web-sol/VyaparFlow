import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import { getVisibleGroups } from '@/lib/navigation';
import { cn, getInitials } from '@/lib/utils';
import BrandLogo from '@/components/common/BrandLogo';
import { t } from '@/lib/i18n';

const linkBase =
  'flex h-11 items-center gap-3 rounded-md px-2.5 text-sm font-medium transition-colors';
const linkActive = 'bg-primary/10 font-semibold text-primary';
const linkIdle = 'text-muted-foreground hover:bg-muted hover:text-foreground';

// The inside of the sidebar. Used twice: in the fixed desktop sidebar (can
// collapse to icons) and in the mobile drawer (always full width, with a close
// button instead of the collapse button).
export default function SidebarContent({ collapsed = false, onNavigate, onClose }) {
  const user = useAuthStore((state) => state.user);
  const business = useAuthStore((state) => state.business);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const groups = getVisibleGroups(user?.role);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4">
        <BrandLogo compact={collapsed} />
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close menu')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted"
          >
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className={cn(
          'mx-3 mt-4 flex items-center gap-3 rounded-lg border p-2.5',
          collapsed && 'justify-center border-transparent p-0'
        )}
      >
        <span
          title={collapsed ? business?.name : undefined}
          className="bg-brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-sm font-bold text-primary-foreground"
        >
          {getInitials(business?.name)}
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{business?.name}</p>
            <p className="text-xs capitalize text-muted-foreground">{user?.role}</p>
          </div>
        )}
      </div>

      <nav aria-label={t('Main')} className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group, index) => (
          <div key={group.id} className={index > 0 ? 'mt-5' : undefined}>
            {group.label && !collapsed && (
              <p className="mb-1.5 px-2.5 text-xs font-medium text-muted-foreground">{t(group.label)}</p>
            )}
            {group.label && collapsed && <div className="mx-2 mb-2 border-t" aria-hidden="true" />}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.end}
                      onClick={onNavigate}
                      title={collapsed ? t(item.label) : undefined}
                      className={({ isActive }) =>
                        cn(linkBase, isActive ? linkActive : linkIdle, collapsed && 'justify-center px-0')
                      }
                    >
                      <Icon size={18} className="shrink-0" aria-hidden="true" />
                      <span className={collapsed ? 'sr-only' : undefined}>{t(item.label)}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {!onClose && (
        <div className="border-t p-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
            className={cn(linkBase, linkIdle, 'w-full', collapsed && 'justify-center px-0')}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose size={18} aria-hidden="true" />
                {t('Collapse')}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
