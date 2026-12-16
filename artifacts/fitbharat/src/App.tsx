import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { Suspense, lazy, useEffect } from "react";

import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Home from "@/pages/home";
import Layout from "@/components/layout";

// Route-level code splitting for faster initial load & smaller JS bundle chunks
const WalletPage = lazy(() => import("@/pages/wallet"));
const BookingsPage = lazy(() => import("@/pages/bookings"));
const BookingDetail = lazy(() => import("@/pages/booking-detail"));
const FacilityDetail = lazy(() => import("@/pages/facility"));
const AdminPage = lazy(() => import("@/pages/admin"));
const AdminPanelPage = lazy(() => import("@/pages/admin-panel"));
const MarketingPage = lazy(() => import("@/pages/marketing"));
const PartnerDeskPage = lazy(() => import("@/pages/partner-desk"));
const PartnerRegisterPage = lazy(() => import("@/pages/partner-register"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const SupportPage = lazy(() => import("@/pages/support"));
const GrowthCommandCentre = lazy(() => import("@/pages/growth-command-centre"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function PageSpinner() {
  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center bg-background">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
}

function ProtectedRoute({ component: Component, allowedRoles, ...rest }: any) {
  const [, setLocation] = useLocation();
  const { data, isLoading, isError } = useGetMe({
    query: {
      queryKey: getGetMeQueryKey(),
      retry: false,
    },
  });

  useEffect(() => {
    if (isError) {
      setLocation("/login");
    }
  }, [isError, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data?.user) return null;

  if (allowedRoles && !allowedRoles.includes(data.user.role)) {
    return (
      <Layout>
        <div className="max-w-md mx-auto mt-16 p-6 bg-white rounded-xl border border-red-200 text-center space-y-3">
          <h2 className="text-xl font-bold text-red-700">Access Denied</h2>
          <p className="text-sm text-muted-foreground">
            Your account role ({data.user.role}) does not have permission to access this section.
          </p>
          <button
            onClick={() => setLocation("/")}
            className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground px-4 py-2 hover:bg-primary/90"
          >
            Back to Discover
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Suspense fallback={<PageSpinner />}>
        <Component {...rest} />
      </Suspense>
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={() => <ProtectedRoute component={Home} />} />
      <Route path="/facility/:id" component={(props: any) => <ProtectedRoute component={FacilityDetail} {...props} />} />
      <Route path="/wallet" component={() => <ProtectedRoute component={WalletPage} />} />
      <Route path="/bookings" component={() => <ProtectedRoute component={BookingsPage} />} />
      <Route path="/bookings/:id" component={(props: any) => <ProtectedRoute component={BookingDetail} {...props} />} />
      <Route path="/support" component={() => <ProtectedRoute component={SupportPage} />} />
      <Route path="/admin" component={() => <ProtectedRoute component={AdminPage} allowedRoles={["PARTNER", "ADMIN"]} />} />
      <Route path="/admin-panel" component={() => <ProtectedRoute component={AdminPanelPage} allowedRoles={["ADMIN"]} />} />
      <Route path="/marketing" component={() => <ProtectedRoute component={MarketingPage} allowedRoles={["MARKETING", "ADMIN"]} />} />
      <Route path="/growth" component={() => <ProtectedRoute component={GrowthCommandCentre} allowedRoles={["MARKETING", "ADMIN"]} />} />
      <Route path="/partner" component={() => <ProtectedRoute component={PartnerDeskPage} allowedRoles={["PARTNER", "ADMIN"]} />} />
      <Route
        path="/partner-register"
        component={() => (
          <Suspense fallback={<PageSpinner />}>
            <PartnerRegisterPage />
          </Suspense>
        )}
      />
      <Route path="/profile" component={() => <ProtectedRoute component={ProfilePage} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
