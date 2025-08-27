import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./hooks/use-auth";
import { WebSocketProvider } from "./hooks/use-websocket";
import { UIProvider } from "./contexts/ui-context";
import ProtectedRoute from "./components/auth/protected-route";

// Pages
import Login from "./pages/login";
import Harvester from "./pages/harvester";
import Weighbridge from "./pages/weighbridge";
import Observer from "./pages/observer";
import Admin from "./pages/admin";
import NotFound from "./pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/harvester">
        <ProtectedRoute allowedRoles={["HARVESTER"]}>
          <Harvester />
        </ProtectedRoute>
      </Route>
      <Route path="/weighbridge">
        <ProtectedRoute allowedRoles={["WEIGHBRIDGE"]}>
          <Weighbridge />
        </ProtectedRoute>
      </Route>
      <Route path="/observer">
        <ProtectedRoute allowedRoles={["OBSERVER"]}>
          <Observer />
        </ProtectedRoute>
      </Route>
      <Route path="/admin">
        <ProtectedRoute allowedRoles={["OBSERVER"]}>
          <Admin />
        </ProtectedRoute>
      </Route>
      <Route path="/">
        <ProtectedRoute allowedRoles={["HARVESTER", "WEIGHBRIDGE", "OBSERVER"]}>
          <div />
        </ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <UIProvider>
        <AuthProvider>
          <WebSocketProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </WebSocketProvider>
        </AuthProvider>
      </UIProvider>
    </QueryClientProvider>
  );
}

export default App;
