import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  insertPinSchema, 
  insertVehicleSchema, 
  insertLoadTicketSchema,
  authPinSchema,
  adminAuthSchema,
  insertAuditLogSchema
} from "@shared/schema";
import { 
  requireAuth, 
  requireRole, 
  authLimiter, 
  checkPinAttempts, 
  recordPinAttempt, 
  generateToken,
  type AuthRequest 
} from "./middleware/auth";
import { initializeWebSocket, getWebSocketManager } from "./utils/websocket";
import { format } from "date-fns";
import * as XLSX from "xlsx";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Initialize WebSocket
  initializeWebSocket(httpServer);

  // Authentication routes
  app.post("/api/auth/admin", authLimiter, async (req, res) => {
    try {
      const { adminKey } = adminAuthSchema.parse(req.body);
      
      // Check admin key (hardcoded for security)
      if (adminKey !== "ADMIN2024") {
        await storage.createAuditLog({
          action: "LOGIN",
          role: "OBSERVER",
          details: "Failed admin login attempt",
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        });
        return res.status(401).json({ message: "Invalid admin key" });
      }
      
      // Create observer admin session
      const token = generateToken("admin", "OBSERVER");
      
      await storage.createAuditLog({
        action: "LOGIN",
        role: "OBSERVER",
        details: "Admin login successful",
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      res.json({ 
        token, 
        role: "OBSERVER",
        user: { id: "admin", role: "OBSERVER" }
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Invalid request" });
    }
  });

  app.post("/api/auth/pin", authLimiter, async (req, res) => {
    try {
      const { pin } = authPinSchema.parse(req.body);
      
      if (!checkPinAttempts(pin)) {
        return res.status(429).json({ 
          message: "PIN locked due to too many failed attempts. Please try again in 10 minutes." 
        });
      }
      
      const pinRecord = await storage.verifyPin(pin);
      
      if (!pinRecord || !pinRecord.isActive) {
        recordPinAttempt(pin, false);
        return res.status(401).json({ message: "Invalid PIN" });
      }
      
      recordPinAttempt(pin, true);
      const token = generateToken(pinRecord.id, pinRecord.role);
      
      await storage.createAuditLog({
        action: "LOGIN",
        role: pinRecord.role,
        details: `PIN login successful for ${pinRecord.role}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      res.json({ 
        token, 
        role: pinRecord.role,
        user: { id: pinRecord.id, role: pinRecord.role }
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Invalid request" });
    }
  });

  // Vehicle routes
  app.get("/api/vehicles", requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.user?.role === "HARVESTER" || req.user?.role === "WEIGHBRIDGE") {
        const vehicles = await storage.getActiveVehicles();
        res.json(vehicles);
      } else {
        const vehicles = await storage.getVehicles();
        res.json(vehicles);
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch vehicles" });
    }
  });

  app.post("/api/vehicles", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const vehicleData = insertVehicleSchema.parse(req.body);
      const vehicle = await storage.createVehicle(vehicleData);
      
      await storage.createAuditLog({
        action: "CREATE_VEHICLE",
        role: req.user!.role,
        details: `Created vehicle ${vehicle.plate} (${vehicle.driverName})`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      // Notify all clients of new vehicle
      getWebSocketManager().notifyVehicleUpdated(vehicle);
      
      res.status(201).json(vehicle);
    } catch (error: any) {
      if (error.message?.includes("duplicate key")) {
        res.status(409).json({ message: "Vehicle with this plate already exists" });
      } else {
        res.status(400).json({ message: error.message || "Invalid vehicle data" });
      }
    }
  });

  app.patch("/api/vehicles/:id", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const updates = insertVehicleSchema.partial().parse(req.body);
      const vehicle = await storage.updateVehicle(id, updates);
      
      // Notify all clients of vehicle update
      getWebSocketManager().notifyVehicleUpdated(vehicle);
      
      res.json(vehicle);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update vehicle" });
    }
  });

  // Load ticket routes
  app.post("/api/load-tickets", requireAuth, requireRole("HARVESTER"), async (req: AuthRequest, res) => {
    try {
      const ticketData = insertLoadTicketSchema.parse(req.body);
      
      // Check if vehicle already has an active ticket
      const existingTicket = await storage.getActiveTicketForVehicle(ticketData.vehicleId);
      if (existingTicket) {
        return res.status(409).json({ 
          message: "Vehicle already has an active load ticket" 
        });
      }
      
      const ticket = await storage.createLoadTicket({
        ...ticketData,
        createdBy: ticketData.createdBy || req.user!.role
      });
      
      await storage.createAuditLog({
        action: "LOAD_VEHICLE",
        role: req.user!.role,
        details: `Vehicle loaded - Ticket ${ticket.id}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      // Notify all clients of new load
      getWebSocketManager().notifyVehicleLoaded(ticketData.vehicleId, ticket.id);
      
      res.status(201).json(ticket);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to create load ticket" });
    }
  });

  app.patch("/api/load-tickets/:id/receive", requireAuth, requireRole("WEIGHBRIDGE"), async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const ticket = await storage.receiveLoadTicket(id);
      
      await storage.createAuditLog({
        action: "RECEIVE_LOAD",
        role: req.user!.role,
        details: `Load received - Ticket ${ticket.id}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      // Notify all clients of received load
      getWebSocketManager().notifyVehicleReceived(ticket.vehicleId, ticket.id);
      
      res.json(ticket);
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to receive load ticket" });
    }
  });

  app.get("/api/load-tickets", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { status, date_from, date_to } = req.query;
      
      let tickets;
      if (status && (status === "loaded" || status === "received")) {
        tickets = await storage.getLoadTicketsByStatus(status);
      } else if (date_from && date_to) {
        const startDate = new Date(date_from as string);
        const endDate = new Date(date_to as string);
        tickets = await storage.getLoadTicketsByDateRange(startDate, endDate);
      } else {
        tickets = await storage.getLoadTickets();
      }
      
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch load tickets" });
    }
  });

  app.get("/api/load-tickets/pending", requireAuth, async (req: AuthRequest, res) => {
    try {
      const tickets = await storage.getLoadTicketsByStatus("loaded");
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch pending tickets" });
    }
  });

  app.get("/api/load-tickets/received-today", requireAuth, async (req: AuthRequest, res) => {
    try {
      const tickets = await storage.getTodaysReceivedTickets();
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch today's received tickets" });
    }
  });

  // PIN management routes (Observer only)
  app.get("/api/pins", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const pins = await storage.getPins();
      // Mask PIN values for security
      const maskedPins = pins.map(pin => ({
        ...pin,
        pinHash: undefined,
        maskedPin: pin.pinHash.slice(-2).padStart(pin.pinHash.length, '*')
      }));
      res.json(maskedPins);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch PINs" });
    }
  });

  app.post("/api/pins", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const pinData = insertPinSchema.parse(req.body);
      const pin = await storage.createPin(pinData);
      
      await storage.createAuditLog({
        action: "PIN_CREATED",
        role: req.user!.role,
        details: `Created new ${pin.role} PIN`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      // Notify observers of PIN update
      getWebSocketManager().notifyPinUpdated(pin.id);
      
      res.status(201).json({ 
        ...pin, 
        pinHash: undefined,
        maskedPin: '****' + pinData.pin.slice(-2)
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Invalid PIN data" });
    }
  });

  app.patch("/api/pins/:id", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const updates: any = {};
      
      if (req.body.pin) {
        const bcrypt = await import("bcrypt");
        updates.pinHash = await bcrypt.hash(req.body.pin, 10);
      }
      
      if (typeof req.body.isActive === "boolean") {
        updates.isActive = req.body.isActive;
      }
      
      const pin = await storage.updatePin(id, updates);
      
      await storage.createAuditLog({
        action: updates.isActive === false ? "PIN_DEACTIVATED" : "PIN_CREATED",
        role: req.user!.role,
        details: `Updated ${pin.role} PIN - ${updates.isActive === false ? 'deactivated' : 'modified'}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      // Notify observers of PIN update
      getWebSocketManager().notifyPinUpdated(pin.id);
      
      res.json({ 
        ...pin, 
        pinHash: undefined,
        maskedPin: req.body.pin ? '****' + req.body.pin.slice(-2) : undefined
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Failed to update PIN" });
    }
  });

  // Export routes
  app.get("/api/export/history", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const { date_from, date_to, vehicle_id, format: exportFormat = 'csv' } = req.query;
      
      let tickets;
      if (date_from && date_to) {
        const startDate = new Date(date_from as string);
        const endDate = new Date(date_to as string);
        tickets = await storage.getLoadTicketsByDateRange(startDate, endDate);
      } else {
        tickets = await storage.getLoadTickets();
      }
      
      // Filter by vehicle if specified
      if (vehicle_id) {
        tickets = tickets.filter(ticket => ticket.vehicleId === vehicle_id);
      }

      await storage.createAuditLog({
        action: "EXPORT_DATA",
        role: req.user!.role,
        details: `Exported ${tickets.length} records in ${exportFormat} format`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });
      
      if (exportFormat === 'excel' || exportFormat === 'xlsx') {
        // Generate Excel file
        const workbook = XLSX.utils.book_new();
        const worksheetData = [
          ["Plate", "Driver", "Loaded At", "Received At", "Duration (minutes)", "Status"]
        ];
        
        tickets.forEach(ticket => {
          const loadedAt = format(new Date(ticket.loadedAt), "yyyy-MM-dd HH:mm");
          const receivedAt = ticket.receivedAt 
            ? format(new Date(ticket.receivedAt), "yyyy-MM-dd HH:mm")
            : "";
          const duration = ticket.receivedAt 
            ? Math.round((new Date(ticket.receivedAt).getTime() - new Date(ticket.loadedAt).getTime()) / (1000 * 60))
            : "";
          
          worksheetData.push([
            ticket.vehicle.plate,
            ticket.vehicle.driverName,
            loadedAt,
            receivedAt,
            duration.toString(),
            ticket.status
          ]);
        });
        
        const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
        XLSX.utils.book_append_sheet(workbook, worksheet, "Transport History");
        
        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="transport-history-${format(new Date(), "yyyy-MM-dd")}.xlsx"`);
        res.send(buffer);
      } else {
        // Generate CSV
        const csvHeaders = "Plate,Driver,Loaded At,Received At,Duration (minutes),Status\n";
        const csvRows = tickets.map(ticket => {
          const loadedAt = format(new Date(ticket.loadedAt), "yyyy-MM-dd HH:mm");
          const receivedAt = ticket.receivedAt 
            ? format(new Date(ticket.receivedAt), "yyyy-MM-dd HH:mm")
            : "";
          const duration = ticket.receivedAt 
            ? Math.round((new Date(ticket.receivedAt).getTime() - new Date(ticket.loadedAt).getTime()) / (1000 * 60))
            : "";
          
          return `"${ticket.vehicle.plate}","${ticket.vehicle.driverName}","${loadedAt}","${receivedAt}","${duration}","${ticket.status}"`;
        }).join("\n");
        
        const csv = csvHeaders + csvRows;
        
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="transport-history-${format(new Date(), "yyyy-MM-dd")}.csv"`);
        res.send(csv);
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to export data" });
    }
  });

  // Audit log routes
  app.get("/api/audit-logs", requireAuth, requireRole("OBSERVER"), async (req: AuthRequest, res) => {
    try {
      const auditLogs = await storage.getAuditLogs();
      res.json(auditLogs);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch audit logs" });
    }
  });

  return httpServer;
}
