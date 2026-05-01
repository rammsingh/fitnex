import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Home from "@/pages/home";
import WalletPage from "@/pages/wallet";
import BookingsPage from "@/pages/bookings";
import BookingDetail from "@/pages/booking-detail";
import FacilityDetail from "@/pages/facility";
import AdminPage from "@/pages/admin";
import AdminPanelPage from "@/pages/admin-panel";
import MarketingPage from "@/pages/marketing";
import PartnerDeskPage from "@/pages/partner-desk";
import PartnerRegisterPage from "@/pages/partner-register";
import ProfilePage from "@/pages/profile";
import Layout from "@/components/layout";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, ...rest }: any) {
  const [location, setLocation] = useLocation();
  const { data, isLoading, isError } = useGetMe({
    query: {
      queryKey: getGetMeQueryKey(),
      retry: false,
    }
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

  return (
    <Layout>
      <Component {...rest} />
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
      <Route path="/admin" component={() => <ProtectedRoute component={AdminPage} />} />
      <Route path="/admin-panel" component={() => <ProtectedRoute component={AdminPanelPage} />} />
      <Route path="/marketing" component={() => <ProtectedRoute component={MarketingPage} />} />
      <Route path="/partner" component={() => <ProtectedRoute component={PartnerDeskPage} />} />
      <Route path="/partner-register" component={PartnerRegisterPage} />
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
