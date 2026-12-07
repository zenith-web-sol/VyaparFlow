import { Link } from 'react-router-dom';
import { useLaunchStore } from '@/store/launchStore';

// A link that opens the app with the launch transition. Ctrl/Cmd-click, middle-click
// and "open in new tab" still behave like a normal link.
export default function LaunchLink({ to, onClick, children, ...props }) {
  const start = useLaunchStore((state) => state.start);
  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    start(to, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
  };
  return (
    <Link to={to} onClick={handleClick} {...props}>
      {children}
    </Link>
  );
}
