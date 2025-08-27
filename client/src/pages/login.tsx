import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import LoginForm from "@/components/auth/login-form";

export default function Login() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (user) {
      // Redirect to appropriate role page
      const roleRoutes = {
        HARVESTER: "/harvester",
        WEIGHBRIDGE: "/weighbridge",
        OBSERVER: "/observer"
      };
      setLocation(roleRoutes[user.role]);
    }
  }, [user, setLocation]);

  return <LoginForm />;
}
