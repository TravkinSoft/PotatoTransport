import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";

export default function RootRedirect() {
  const { user, isLoading } = useAuth();
  
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        // Redirect to login using window.location to avoid wouter issues
        window.location.href = "/login";
        return;
      }

      // Redirect authenticated users to their role page
      const roleRoutes: { [key: string]: string } = {
        HARVESTER: "/harvester",
        WEIGHBRIDGE: "/weighbridge", 
        ADMIN: "/admin"
      };
      
      const targetRoute = roleRoutes[user.role];
      if (targetRoute) {
        window.location.href = targetRoute;
      }
    }
  }, [user, isLoading]);

  // Show loader while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin" />
    </div>
  );
}