import { useUiStore } from '@/store/uiStore';
import { cn } from '@/lib/utils';
import SidebarContent from './SidebarContent';

// Desktop sidebar (large screens). It sticks to the left edge, and the user can
// collapse it to an icon strip; the choice is remembered.
export default function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 border-e bg-card transition-[width] duration-200 lg:block',
        collapsed ? 'w-[4.5rem]' : 'w-64'
      )}
    >
      <SidebarContent collapsed={collapsed} />
    </aside>
  );
}
