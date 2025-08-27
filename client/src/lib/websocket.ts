import { AuthService } from "./auth";

export interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

export type WebSocketMessageHandler = (message: WebSocketMessage) => void;

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 5000;
  private messageHandlers: Set<WebSocketMessageHandler> = new Set();
  private isConnecting = false;

  constructor() {
    this.connect();
  }

  private connect(): void {
    if (this.isConnecting || this.isConnected()) {
      return;
    }

    const token = AuthService.getToken();
    if (!token) {
      console.warn("Cannot connect to WebSocket: No auth token available");
      return;
    }

    this.isConnecting = true;

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log("WebSocket connected");
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.clearReconnectTimeout();
      };

      this.ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      this.ws.onclose = (event) => {
        console.log("WebSocket disconnected", event.code, event.reason);
        this.isConnecting = false;
        this.ws = null;
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error("WebSocket error:", error);
        this.isConnecting = false;
      };
    } catch (error) {
      console.error("Failed to create WebSocket connection:", error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private handleMessage(message: WebSocketMessage): void {
    console.log("WebSocket message received:", message.type);
    this.messageHandlers.forEach(handler => {
      try {
        handler(message);
      } catch (error) {
        console.error("Error in WebSocket message handler:", error);
      }
    });
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("Max WebSocket reconnection attempts reached");
      return;
    }

    if (this.reconnectTimeout) {
      return;
    }

    const delay = this.reconnectInterval * Math.pow(2, this.reconnectAttempts);
    console.log(`Scheduling WebSocket reconnect in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);
    
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.reconnectAttempts++;
      this.connect();
    }, delay);
  }

  private clearReconnectTimeout(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public send(message: any): void {
    if (this.isConnected() && this.ws) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn("Cannot send WebSocket message: Not connected");
    }
  }

  public addMessageHandler(handler: WebSocketMessageHandler): void {
    this.messageHandlers.add(handler);
  }

  public removeMessageHandler(handler: WebSocketMessageHandler): void {
    this.messageHandlers.delete(handler);
  }

  public disconnect(): void {
    this.clearReconnectTimeout();
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnection
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public reconnect(): void {
    this.disconnect();
    this.reconnectAttempts = 0;
    this.connect();
  }
}

// Singleton instance
let wsClient: WebSocketClient | null = null;

export function getWebSocketClient(): WebSocketClient {
  if (!wsClient) {
    wsClient = new WebSocketClient();
  }
  return wsClient;
}

export function disconnectWebSocket(): void {
  if (wsClient) {
    wsClient.disconnect();
    wsClient = null;
  }
}

// Message type constants
export const WS_MESSAGE_TYPES = {
  CONNECTED: "connected",
  VEHICLE_LOADED: "vehicle_loaded",
  VEHICLE_RECEIVED: "vehicle_received",
  VEHICLE_UPDATED: "vehicle_updated",
  PIN_UPDATED: "pin_updated",
} as const;

// Utility functions for specific message types
export function onVehicleLoaded(handler: (data: { vehicleId: string; ticketId: string; timestamp: string }) => void): () => void {
  const messageHandler: WebSocketMessageHandler = (message) => {
    if (message.type === WS_MESSAGE_TYPES.VEHICLE_LOADED) {
      handler(message as unknown as { vehicleId: string; ticketId: string; timestamp: string });
    }
  };
  
  getWebSocketClient().addMessageHandler(messageHandler);
  
  return () => {
    getWebSocketClient().removeMessageHandler(messageHandler);
  };
}

export function onVehicleReceived(handler: (data: { vehicleId: string; ticketId: string; timestamp: string }) => void): () => void {
  const messageHandler: WebSocketMessageHandler = (message) => {
    if (message.type === WS_MESSAGE_TYPES.VEHICLE_RECEIVED) {
      handler(message as unknown as { vehicleId: string; ticketId: string; timestamp: string });
    }
  };
  
  getWebSocketClient().addMessageHandler(messageHandler);
  
  return () => {
    getWebSocketClient().removeMessageHandler(messageHandler);
  };
}

export function onVehicleUpdated(handler: (data: { vehicle: any; timestamp: string }) => void): () => void {
  const messageHandler: WebSocketMessageHandler = (message) => {
    if (message.type === WS_MESSAGE_TYPES.VEHICLE_UPDATED) {
      handler(message as unknown as { vehicle: any; timestamp: string });
    }
  };
  
  getWebSocketClient().addMessageHandler(messageHandler);
  
  return () => {
    getWebSocketClient().removeMessageHandler(messageHandler);
  };
}

export function onPinUpdated(handler: (data: { pinId: string; timestamp: string }) => void): () => void {
  const messageHandler: WebSocketMessageHandler = (message) => {
    if (message.type === WS_MESSAGE_TYPES.PIN_UPDATED) {
      handler(message as unknown as { pinId: string; timestamp: string });
    }
  };
  
  getWebSocketClient().addMessageHandler(messageHandler);
  
  return () => {
    getWebSocketClient().removeMessageHandler(messageHandler);
  };
}
