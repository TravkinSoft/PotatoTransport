import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { verifyToken } from "../middleware/auth";

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  role?: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER";
}

export class WebSocketManager {
  private wss: WebSocketServer;
  private clients: Set<AuthenticatedWebSocket> = new Set();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ 
      server,
      path: "/ws"
    });

    this.wss.on("connection", (ws: AuthenticatedWebSocket, req) => {
      console.log("WebSocket connection attempt");

      // Extract token from query params or headers
      const url = new URL(req.url!, `http://${req.headers.host}`);
      const token = url.searchParams.get("token") || req.headers.authorization?.replace("Bearer ", "");

      if (!token) {
        ws.close(1008, "Authentication required");
        return;
      }

      const user = verifyToken(token);
      if (!user) {
        ws.close(1008, "Invalid token");
        return;
      }

      ws.userId = user.id;
      ws.role = user.role;
      this.clients.add(ws);

      console.log(`WebSocket authenticated: ${user.role}`);

      ws.on("close", () => {
        this.clients.delete(ws);
        console.log(`WebSocket disconnected: ${user.role}`);
      });

      ws.on("error", (error) => {
        console.error("WebSocket error:", error);
        this.clients.delete(ws);
      });

      // Send welcome message
      ws.send(JSON.stringify({
        type: "connected",
        message: "Connected to Potato Transport Control"
      }));
    });
  }

  broadcastToRole(role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER", message: any): void {
    const data = JSON.stringify(message);
    this.clients.forEach((client) => {
      if (client.role === role && client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  broadcastToAll(message: any): void {
    const data = JSON.stringify(message);
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  notifyVehicleLoaded(vehicleId: string, ticketId: string): void {
    this.broadcastToAll({
      type: "vehicle_loaded",
      vehicleId,
      ticketId,
      timestamp: new Date().toISOString()
    });
  }

  notifyVehicleReceived(vehicleId: string, ticketId: string): void {
    this.broadcastToAll({
      type: "vehicle_received",
      vehicleId,
      ticketId,
      timestamp: new Date().toISOString()
    });
  }

  notifyVehicleUpdated(vehicle: any): void {
    this.broadcastToAll({
      type: "vehicle_updated",
      vehicle,
      timestamp: new Date().toISOString()
    });
  }

  notifyPinUpdated(pinId: string): void {
    this.broadcastToRole("OBSERVER", {
      type: "pin_updated",
      pinId,
      timestamp: new Date().toISOString()
    });
  }
}

let wsManager: WebSocketManager;

export function initializeWebSocket(server: Server): WebSocketManager {
  wsManager = new WebSocketManager(server);
  return wsManager;
}

export function getWebSocketManager(): WebSocketManager {
  return wsManager;
}
