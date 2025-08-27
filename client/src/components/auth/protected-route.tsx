import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: ("HARVESTER" | "WEIGHBRIDGE" | "OBSERVER")[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        setLocation("/login");
        return;
      }

      if (!allowedRoles.includes(user.role)) {
        // Redirect to appropriate role page
        const roleRoutes = {
          HARVESTER: "/harvester",
          WEIGHBRIDGE: "/weighbridge",
          OBSERVER: "/observer"
        };
        setLocation(roleRoutes[user.role]);
        return;
      }

      // If user is on root path, redirect to their role page
      if (window.location.pathname === "/") {
        const roleRoutes = {
          HARVESTER: "/harvester",
          WEIGHBRIDGE: "/weighbridge",
          OBSERVER: "/observer"
        };
        setLocation(roleRoutes[user.role]);
      }
    }
  }, [user, isLoading, allowedRoles, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return null;
  }

  return <>{children}</>;
}
