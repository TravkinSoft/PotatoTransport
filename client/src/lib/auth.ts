import { apiRequest } from "./queryClient";

export interface AuthResponse {
  token: string;
  role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN";
  user: {
    id: string;
    role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN";
  };
}

export class AuthService {
  private static TOKEN_KEY = "auth_token";
  private static USER_KEY = "auth_user";

  static async authenticateWithPin(pin: string): Promise<AuthResponse> {
    const response = await apiRequest("POST", "/api/auth/pin", { pin });
    const data = await response.json();
    
    // Store auth data
    localStorage.setItem(this.TOKEN_KEY, data.token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(data.user));
    
    return data;
  }

  static getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  static getUser(): { id: string; role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN" } | null {
    const userData = localStorage.getItem(this.USER_KEY);
    if (!userData) return null;
    
    try {
      return JSON.parse(userData);
    } catch {
      return null;
    }
  }

  static isAuthenticated(): boolean {
    return Boolean(this.getToken() && this.getUser());
  }

  static logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }

  static getAuthHeaders(): Record<string, string> {
    const token = this.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  static hasRole(role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN"): boolean {
    const user = this.getUser();
    return user?.role === role;
  }

  static hasAnyRole(roles: ("HARVESTER" | "WEIGHBRIDGE" | "ADMIN")[]): boolean {
    const user = this.getUser();
    return user ? roles.includes(user.role) : false;
  }

  static getRoleRoute(role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN"): string {
    const routes = {
      HARVESTER: "/harvester",
      WEIGHBRIDGE: "/weighbridge",
      ADMIN: "/admin"
    };
    return routes[role];
  }

  static getCurrentUserRoute(): string {
    const user = this.getUser();
    return user ? this.getRoleRoute(user.role) : "/login";
  }
}

// Update queryClient to include auth headers automatically
export function updateQueryClientWithAuth() {
  // This function is kept for compatibility but auth headers
  // are handled directly by the apiRequest function in queryClient
}
