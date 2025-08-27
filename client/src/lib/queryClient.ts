import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("auth_token");
  const headers: HeadersInit = {
    "Content-Type": "application/json"
  };
  
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  
  return headers;
}

// Enhanced API client with retries and timeout
class ApiClient {
  private async fetchWithRetry(
    url: string, 
    options: RequestInit, 
    retries = 3
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
    
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeout);
      
      if (!response.ok && retries > 0 && response.status >= 500) {
        // Retry on server errors
        await new Promise(resolve => setTimeout(resolve, 1000 * (4 - retries))); // Exponential backoff
        return this.fetchWithRetry(url, options, retries - 1);
      }
      
      return response;
    } catch (error: any) {
      clearTimeout(timeout);
      
      if (retries > 0 && (error.name === 'NetworkError' || error.name === 'AbortError')) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (4 - retries)));
        return this.fetchWithRetry(url, options, retries - 1);
      }
      
      throw error;
    }
  }
  
  async request(
    method: string,
    url: string,
    data?: unknown
  ): Promise<Response> {
    const response = await this.fetchWithRetry(url, {
      method,
      headers: getAuthHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });

    if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Authentication required");
    }

    await throwIfResNotOk(response);
    return response;
  }
}

const apiClient = new ApiClient();

function handleUnauthorized() {
  localStorage.removeItem("auth_token");
  localStorage.removeItem("auth_user");
  
  toast({
    title: "Session expired",
    description: "Please log in again.",
    variant: "destructive",
  });
  
  // Redirect to login
  window.location.href = "/login";
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  return apiClient.request(method, url, data);
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    try {
      const res = await apiClient.request("GET", queryKey.join("/") as string);
      return await res.json();
    } catch (error: any) {
      if (error.message === "Authentication required" && unauthorizedBehavior === "returnNull") {
        return null;
      }
      throw error;
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
