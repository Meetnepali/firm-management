import { lazy } from "react";
import { createRootRoute, createRoute, createRouter, Outlet, redirect, useParams } from "@tanstack/react-router";
import { LoginPage } from "@/features/auth/LoginPage";
import { FirmSelectionPage } from "@/features/firm-select/FirmSelectionPage";
import { firmsQuery, queryClient } from "@/shared/api";
import { useSession } from "@/shared/session/store";
import { AppLayout } from "./AppLayout";
import { ErrorPage } from "./ErrorPage";
import { NotFoundPage } from "./NotFoundPage";

// Route-level code splitting: each feature loads on first visit (AppLayout provides the Suspense boundary).
const AnalyticsPage = lazy(() => import("@/features/analytics/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const MaterialAnalysisPage = lazy(() => import("@/features/analytics/MaterialAnalysisPage").then((m) => ({ default: m.MaterialAnalysisPage })));
const ProductFullViewPage = lazy(() => import("@/features/analytics/ProductFullViewPage").then((m) => ({ default: m.ProductFullViewPage })));
const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const InvoiceFormPage = lazy(() => import("@/features/invoice/InvoiceFormPage").then((m) => ({ default: m.InvoiceFormPage })));
const InvoiceRegisterPage = lazy(() => import("@/features/invoice/InvoiceRegisterPage").then((m) => ({ default: m.InvoiceRegisterPage })));
const ReportsPage = lazy(() => import("@/features/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const SetupPage = lazy(() => import("@/features/setup/SetupPage").then((m) => ({ default: m.SetupPage })));
const QuickEntryPage = lazy(() => import("@/features/vouchers/QuickEntryPage").then((m) => ({ default: m.QuickEntryPage })));
const VoucherFormPage = lazy(() => import("@/features/vouchers/VoucherFormPage").then((m) => ({ default: m.VoucherFormPage })));
const VoucherListPage = lazy(() => import("@/features/vouchers/VoucherListPage").then((m) => ({ default: m.VoucherListPage })));

// Routes are intentionally not registered for type-safe links yet: `to` is a plain string everywhere.
const useSlug = (name: string): string => (useParams({ strict: false }) as Record<string, string>)[name] ?? "";

/** Unknown URL: inside the app shell when a firm is open, on its own otherwise. */
function RootNotFound() {
  const open = useSession((s) => !!s.user && !!s.firmId);
  return open ? (
    <AppLayout>
      <NotFoundPage />
    </AppLayout>
  ) : (
    <NotFoundPage />
  );
}

const root = createRootRoute({ component: Outlet, notFoundComponent: RootNotFound });

const index = createRoute({
  getParentRoute: () => root,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});

const login = createRoute({ getParentRoute: () => root, path: "/login", component: LoginPage });

const firms = createRoute({
  getParentRoute: () => root,
  path: "/firms",
  beforeLoad: () => {
    if (!useSession.getState().user) throw redirect({ to: "/login" });
  },
  component: FirmSelectionPage,
});

const app = createRoute({
  getParentRoute: () => root,
  id: "app",
  beforeLoad: async () => {
    const { user, firmId } = useSession.getState();
    if (!user) throw redirect({ to: "/login" });
    if (!firmId) throw redirect({ to: "/firms" });
    // A firm id that no longer exists (stale storage, "Reset demo data") sends the user to pick again.
    const firms = await queryClient.ensureQueryData(firmsQuery()).catch(() => null);
    if (firms && !firms.some((f) => f.id === firmId)) {
      useSession.getState().clearFirm();
      throw redirect({ to: "/firms" });
    }
  },
  component: AppLayout,
});

const page = (path: string, component: () => React.JSX.Element) => createRoute({ getParentRoute: () => app, path, component });

const appRoutes = [
  page("/dashboard", () => <DashboardPage />),

  page("/cash", () => <VoucherListPage book="cash" />),
  page("/cash/new", () => <VoucherFormPage book="cash" />),
  page("/cash/quick", () => <QuickEntryPage book="cash" />),
  page("/bank", () => <VoucherListPage book="bank" />),
  page("/bank/new", () => <VoucherFormPage book="bank" />),
  page("/bank/quick", () => <QuickEntryPage book="bank" />),

  page("/sales", () => <InvoiceFormPage kind="sales" />),
  page("/purchase", () => <InvoiceFormPage kind="purchase" />),
  page("/sales/register", () => <InvoiceRegisterPage kind="sales" />),
  page("/purchase/register", () => <InvoiceRegisterPage kind="purchase" />),
  page("/sales/$invoiceId", () => <InvoiceFormPage kind="sales" invoiceId={useSlug("invoiceId")} />),
  page("/purchase/$invoiceId", () => <InvoiceFormPage kind="purchase" invoiceId={useSlug("invoiceId")} />),

  page("/reports", () => <ReportsPage />),
  page("/reports/$slug", () => <ReportsPage slug={useSlug("slug")} />),

  page("/analytics", () => <AnalyticsPage slug="stock-analytics" />),
  page("/analytics/stock-analytics/materials", () => <MaterialAnalysisPage />),
  page("/analytics/stock-analytics/materials/$productId", () => <ProductFullViewPage productId={useSlug("productId")} />),
  page("/analytics/$slug", () => <AnalyticsPage slug={useSlug("slug")} />),

  page("/setup", () => <SetupPage />),
  page("/masters/$slug", () => <SetupPage section="masters" slug={useSlug("slug")} />),
  page("/settings/$slug", () => <SetupPage section="settings" slug={useSlug("slug")} />),
];

export const router = createRouter({
  routeTree: root.addChildren([index, login, firms, app.addChildren(appRoutes)]),
  defaultPreload: "intent",
  defaultErrorComponent: ErrorPage,
  defaultNotFoundComponent: NotFoundPage,
});
