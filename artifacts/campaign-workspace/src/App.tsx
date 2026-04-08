import { Switch, Route, Redirect, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/context/auth-context";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import Campaigns from "@/pages/campaigns";
import CampaignDetail from "@/pages/campaign-detail";
import Templates from "@/pages/templates";
import TemplateEdit from "@/pages/template-edit";
import Leads from "@/pages/leads";
import Senders from "@/pages/senders";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Activate from "@/pages/activate";
import AdminSignups from "@/pages/admin-signups";
import Settings from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Gate() {
  const [loc] = useLocation();
  const { data, loading } = useAuth();

  const isPublic =
    loc === "/" ||
    loc === "/login" ||
    loc === "/signup" ||
    loc.startsWith("/activate");

  if (!loading && data?.user) {
    if (loc === "/" || loc === "/login" || loc === "/signup") {
      return <Redirect to="/dashboard" />;
    }
  }

  if (isPublic) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
        <Route path="/activate" component={Activate} />
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background font-mono text-sm text-muted-foreground uppercase tracking-wider">
        Authenticating…
      </div>
    );
  }

  if (data == null || !data.user) {
    return <Redirect to="/" />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/admin" component={AdminSignups} />
        <Route path="/settings" component={Settings} />
        <Route path="/campaigns" component={Campaigns} />
        <Route path="/campaigns/:id" component={CampaignDetail} />
        <Route path="/templates" component={Templates} />
        <Route path="/templates/:id" component={TemplateEdit} />
        <Route path="/leads" component={Leads} />
        <Route path="/senders" component={Senders} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Gate />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
