import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./use-auth";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "./use-toast";

// Debounced update function to batch WebSocket updates
function createDebouncedInvalidate() {
  const pending = new Set<string>();
  let timeoutId: NodeJS.Timeout | null = null;

  return (queryKey: string) => {
    pending.add(queryKey);
    
    if (timeoutId) clearTimeout(timeoutId);
    
    timeoutId = setTimeout(() => {
      const keys = Array.from(pending);
      pending.clear();
      
      // Batch invalidate all pending query keys
      keys.forEach(key => {
        queryClient.invalidateQueries({ queryKey: [key] });
      });
    }, 500); // 500ms debounce
  };
}

interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

interface WebSocketContextType {
  isConnected: boolean;
  sendMessage: (message: any) => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const debouncedInvalidate = useRef(createDebouncedInvalidate());

  const connect = () => {
    if (!token || !user) return;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connected");
        setIsConnected(true);
        
        // Clear any existing reconnect timeout
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          handleWebSocketMessage(message);
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      ws.onclose = () => {
        console.log("WebSocket disconnected");
        setIsConnected(false);
        wsRef.current = null;
        
        // Attempt to reconnect after 5 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          if (token && user) {
            connect();
          }
        }, 5000);
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
      };
    } catch (error) {
      console.error("Failed to connect WebSocket:", error);
    }
  };

  const handleWebSocketMessage = (message: WebSocketMessage) => {
    switch (message.type) {
      case "vehicle_loaded":
        // Debounced invalidate vehicle and ticket queries
        debouncedInvalidate.current("/api/vehicles");
        debouncedInvalidate.current("/api/load-tickets");
        
        toast({
          title: "Vehicle Loaded",
          description: "A vehicle has been marked as loaded.",
        });
        break;

      case "vehicle_received":
        // Debounced invalidate vehicle and ticket queries
        debouncedInvalidate.current("/api/vehicles");
        debouncedInvalidate.current("/api/load-tickets");
        
        toast({
          title: "Vehicle Received",
          description: "A vehicle load has been received at weighbridge.",
        });
        break;

      case "vehicle_updated":
        // Debounced invalidate vehicle queries
        debouncedInvalidate.current("/api/vehicles");
        break;

      case "pin_updated":
        // Debounced invalidate PIN queries (Observer only)
        if (user?.role === "OBSERVER") {
          debouncedInvalidate.current("/api/pins");
        }
        break;

      case "connected":
        console.log("WebSocket handshake complete");
        break;

      default:
        console.log("Unhandled WebSocket message:", message);
    }
  };

  const sendMessage = (message: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  };

  useEffect(() => {
    if (token && user) {
      connect();
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [token, user]);

  return (
    <WebSocketContext.Provider value={{ isConnected, sendMessage }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (context === undefined) {
    throw new Error("useWebSocket must be used within a WebSocketProvider");
  }
  return context;
}
