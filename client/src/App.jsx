import { Fragment, lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useLocaleStore } from '@/store/localeStore';
import { ALL_ITEMS } from '@/lib/navigation';
import { ROLES } from '@/lib/roles';
import GuestRoute from '@/routes/GuestRoute';
import ProtectedRoute from '@/routes/ProtectedRoute';
import RoleRoute from '@/routes/RoleRoute';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import RouteMeta from '@/components/common/RouteMeta';
import LaunchOverlay from '@/components/common/LaunchOverlay';
import LaunchOnLogin from '@/components/common/LaunchOnLogin';
import FullScreenLoader from '@/components/common/FullScreenLoader';
import AppShell from '@/components/layout/AppShell';
import StatusPage from '@/pages/StatusPage';
import NotFound from '@/pages/NotFound';
import ComingSoonPage from '@/pages/app/ComingSoonPage';
import LoginPage from '@/features/auth/LoginPage';
import RegisterPage from '@/features/auth/RegisterPage';
import ForgotPasswordPage from '@/features/auth/ForgotPasswordPage';

// Pages are loaded on demand so each visit only downloads what it needs.
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'));
const DashboardPage = lazy(() => import('@/pages/app/DashboardPage'));
const AccountPage = lazy(() => import('@/pages/app/AccountPage'));
const ProductsPage = lazy(() => import('@/features/products/ProductsPage'));
const StockHistoryPage = lazy(() => import('@/features/stock/StockHistoryPage'));
const CustomersPage = lazy(() => import('@/features/customers/CustomersPage'));
const CustomerDetailPage = lazy(() => import('@/features/customers/CustomerDetailPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage'));
const OrdersPage = lazy(() => import('@/features/orders/OrdersPage'));
const NewOrderPage = lazy(() => import('@/features/orders/NewOrderPage'));
const OrderDetailPage = lazy(() => import('@/features/orders/OrderDetailPage'));
const SuppliersPage = lazy(() => import('@/features/suppliers/SuppliersPage'));
const SupplierDetailPage = lazy(() => import('@/features/suppliers/SupplierDetailPage'));
const PurchasesPage = lazy(() => import('@/features/purchases/PurchasesPage'));
const PurchaseFormPage = lazy(() => import('@/features/purchases/PurchaseFormPage'));
const BillingPage = lazy(() => import('@/features/billing/BillingPage'));
const TeamPage = lazy(() => import('@/features/team/TeamPage'));
const ActivityPage = lazy(() => import('@/features/activity/ActivityPage'));
const PurchaseDetailPage = lazy(() => import('@/features/purchases/PurchaseDetailPage'));

// Modules that are not built yet get a "not available yet" page, generated from
// the navigation list. Owner-only ones sit behind RoleRoute.
const placeholderRoute = (item) => (
  <Route key={item.path} path={item.path} element={<ComingSoonPage item={item} />} />
);
const sharedPlaceholders = ALL_ITEMS.filter((item) => item.placeholder && !item.ownerOnly);
const ownerPlaceholders = ALL_ITEMS.filter((item) => item.placeholder && item.ownerOnly);

const maskIds = (event) => ({ ...event, url: event.url.replace(/[a-f0-9]{24}/gi, ':id') });

export default function App() {
  const bootstrap = useAuthStore((state) => state.bootstrap);

  // On every page load, try to restore the session through the refresh cookie.
  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Changing language or currency redraws every screen once, through this key.
  const localeVersion = useLocaleStore((state) => state.version);

  return (
    <BrowserRouter>
      <RouteMeta />
      <LaunchOverlay />
      <LaunchOnLogin />
      <Fragment key={localeVersion}>
      <Suspense fallback={<FullScreenLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/status" element={<StatusPage />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/app" element={<DashboardPage />} />
              <Route path="/app/account" element={<AccountPage />} />
              <Route path="/app/products" element={<ProductsPage />} />
              <Route path="/app/stock" element={<StockHistoryPage />} />
              <Route path="/app/customers" element={<CustomersPage />} />
              <Route path="/app/customers/:id" element={<CustomerDetailPage />} />
              <Route path="/app/orders" element={<OrdersPage />} />
              <Route path="/app/orders/new" element={<NewOrderPage />} />
              <Route path="/app/orders/:id" element={<OrderDetailPage />} />
              {sharedPlaceholders.map(placeholderRoute)}

              <Route element={<RoleRoute roles={[ROLES.OWNER]} />}>
                <Route path="/app/analytics" element={<AnalyticsPage />} />
                <Route path="/app/settings" element={<SettingsPage />} />
                <Route path="/app/team" element={<TeamPage />} />
                <Route path="/app/billing" element={<BillingPage />} />
                <Route path="/app/activity" element={<ActivityPage />} />
                <Route path="/app/suppliers" element={<SuppliersPage />} />
                <Route path="/app/suppliers/:id" element={<SupplierDetailPage />} />
                <Route path="/app/purchases" element={<PurchasesPage />} />
                <Route path="/app/purchases/new" element={<PurchaseFormPage />} />
                <Route path="/app/purchases/:id" element={<PurchaseDetailPage />} />
                <Route path="/app/purchases/:id/edit" element={<PurchaseFormPage />} />
                {ownerPlaceholders.map(placeholderRoute)}
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </Fragment>
      {/* Visitor and speed statistics. They only report when the site runs on Vercel
          with Analytics switched on, so they do nothing on localhost. Record ids in
          app URLs (a customer or order id) are replaced by ":id" before sending. */}
      <Analytics beforeSend={maskIds} />
      <SpeedInsights beforeSend={maskIds} />
    </BrowserRouter>
  );
}
