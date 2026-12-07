import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Truck,
  ClipboardList,
  BarChart3,
  History,
  UserCog,
  Settings,
  CircleUser,
  ArrowLeftRight,
  CreditCard,
} from 'lucide-react';
import { ROLES } from '@/lib/roles';

// ONE list drives the sidebar, the search dialog and the routes, so they can
// never disagree. `placeholder: true` means the page is not built yet and shows
// a "not available yet" screen; remove the flag when the real page is added.
// `ownerOnly` hides the item from staff (the server still enforces access).
export const NAV_GROUPS = [
  {
    id: 'overview',
    label: null,
    items: [
      { label: 'Dashboard', path: '/app', end: true, icon: LayoutDashboard, keywords: 'home overview summary' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    items: [
      {
        label: 'Products',
        path: '/app/products',
        icon: Package,
        keywords: 'stock sku categories items inventory',
        description: 'Add products, set prices and keep track of stock levels.',
      },
      {
        label: 'Stock history',
        path: '/app/stock',
        icon: ArrowLeftRight,
        keywords: 'ledger movements adjustments in out inventory log',
      },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    items: [
      {
        label: 'Orders',
        path: '/app/orders',
        icon: ShoppingCart,
        keywords: 'sales invoices bills',
        description: 'Create orders, follow their status and see your sales history.',
      },
      {
        label: 'Customers',
        path: '/app/customers',
        icon: Users,
        keywords: 'buyers clients balance',
        description: 'Keep customer details, purchase history and outstanding balances.',
      },
    ],
  },
  {
    id: 'purchasing',
    label: 'Purchasing',
    ownerOnly: true,
    items: [
      {
        label: 'Suppliers',
        path: '/app/suppliers',
        icon: Truck,
        keywords: 'vendors contacts',
        description: 'Keep supplier details and what you have bought from each.',
      },
      {
        label: 'Purchase orders',
        path: '/app/purchases',
        icon: ClipboardList,
        keywords: 'buying restock replenish',
        description: 'Order stock from suppliers and receive it into your inventory.',
      },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    items: [
      {
        label: 'Analytics',
        path: '/app/analytics',
        icon: BarChart3,
        keywords: 'reports revenue profit charts',
        description: 'See revenue, profit, best sellers and inventory value.',
        ownerOnly: true,
      },
      {
        label: 'Activity log',
        path: '/app/activity',
        icon: History,
        keywords: 'audit history changes',
        description: 'See who changed what, and when.',
        ownerOnly: true,
      },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    ownerOnly: true,
    items: [
      {
        label: 'Team',
        path: '/app/team',
        icon: UserCog,
        keywords: 'staff users roles permissions',
        description: 'Add staff accounts and manage what each person can do.',
      },
      {
        label: 'Billing',
        path: '/app/billing',
        icon: CreditCard,
        keywords: 'plan upgrade payment receipt subscription razorpay',
        description: 'Choose a plan, pay with UPI, NetBanking or card, and download receipts.',
      },
      {
        label: 'Settings',
        path: '/app/settings',
        icon: Settings,
        keywords: 'business tax currency invoice',
        description: 'Set your business details, tax and invoice options.',
      },
    ],
  },
];

// Reached from the profile menu, not shown in the sidebar.
export const ACCOUNT_ITEM = {
  label: 'Account',
  path: '/app/account',
  icon: CircleUser,
  keywords: 'profile session password me',
};

// Flat list with the group's ownerOnly flag folded into each item.
export const ALL_ITEMS = [
  ...NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({ ...item, ownerOnly: Boolean(item.ownerOnly || group.ownerOnly) }))
  ),
  ACCOUNT_ITEM,
];

const canSee = (entry, role) => !entry.ownerOnly || role === ROLES.OWNER;

export const getVisibleGroups = (role) =>
  NAV_GROUPS.filter((group) => canSee(group, role))
    .map((group) => ({ ...group, items: group.items.filter((item) => canSee(item, role)) }))
    .filter((group) => group.items.length > 0);

export const getSearchItems = (role) => ALL_ITEMS.filter((item) => canSee(item, role));

// Also matches pages below an item (/app/customers/123 -> Customers), except the
// dashboard, which would otherwise match everything.
export const findItemByPath = (pathname) =>
  ALL_ITEMS.find((item) => item.path === pathname) ??
  ALL_ITEMS.find((item) => !item.end && pathname.startsWith(`${item.path}/`));
