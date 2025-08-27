import { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "./use-toast";

interface User {
  id: string;
  role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER";
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (pin: string) => Promise<void>;
  loginAdmin: (adminKey: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    // Check for existing token in localStorage
    const storedToken = localStorage.getItem("auth_token");
    const storedUser = localStorage.getItem("auth_user");
    
    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
      } catch (error) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
      }
    }
    
    setIsLoading(false);
  }, []);

  const login = async (pin: string) => {
    try {
      setIsLoading(true);
      const response = await apiRequest("POST", "/api/auth/pin", { pin });
      const data = await response.json();
      
      setToken(data.token);
      setUser(data.user);
      
      localStorage.setItem("auth_token", data.token);
      localStorage.setItem("auth_user", JSON.stringify(data.user));
      
      // Redirect to role-specific page
      const roleRoutes = {
        HARVESTER: "/harvester",
        WEIGHBRIDGE: "/weighbridge",
        OBSERVER: "/observer"
      };
      
      setLocation(roleRoutes[data.user.role as keyof typeof roleRoutes]);
      
      toast({
        title: "Login successful",
        description: `Welcome, ${data.user.role.toLowerCase()}!`,
      });
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error.message || "Invalid PIN",
        variant: "destructive",
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const loginAdmin = async (adminKey: string) => {
    try {
      setIsLoading(true);
      const response = await apiRequest("POST", "/api/auth/admin", { adminKey });
      const data = await response.json();
      
      setToken(data.token);
      setUser(data.user);
      
      localStorage.setItem("auth_token", data.token);
      localStorage.setItem("auth_user", JSON.stringify(data.user));
      
      setLocation("/observer");
      
      toast({
        title: "Admin login successful",
        description: "Welcome, Administrator!",
      });
    } catch (error: any) {
      toast({
        title: "Admin login failed",
        description: error.message || "Invalid admin key",
        variant: "destructive",
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    setLocation("/login");
    
    toast({
      title: "Logged out",
      description: "You have been successfully logged out.",
    });
  };

  return (
    <AuthContext.Provider value={{ user, token, login, loginAdmin, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
