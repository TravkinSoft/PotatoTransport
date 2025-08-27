import { 
  pins, 
  vehicles, 
  loadTickets,
  auditLogs,
  type Pin, 
  type InsertPin, 
  type Vehicle, 
  type InsertVehicle,
  type LoadTicket,
  type InsertLoadTicket,
  type VehicleWithTickets,
  type LoadTicketWithVehicle,
  type AuditLog,
  type InsertAuditLog
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, isNull } from "drizzle-orm";
import bcrypt from "bcrypt";

export interface IStorage {
  // PIN management
  createPin(insertPin: InsertPin): Promise<Pin>;
  getPinByHash(pinHash: string): Promise<Pin | undefined>;
  verifyPin(pin: string): Promise<Pin | undefined>;
  getPins(): Promise<Pin[]>;
  updatePin(id: string, updates: Partial<Pick<Pin, 'pinHash' | 'isActive'>>): Promise<Pin>;
  
  // Vehicle management
  getVehicles(): Promise<Vehicle[]>;
  getActiveVehicles(): Promise<VehicleWithTickets[]>;
  getVehicle(id: string): Promise<Vehicle | undefined>;
  createVehicle(insertVehicle: InsertVehicle): Promise<Vehicle>;
  updateVehicle(id: string, updates: Partial<InsertVehicle>): Promise<Vehicle>;
  
  // Load ticket management
  getLoadTickets(): Promise<LoadTicketWithVehicle[]>;
  getLoadTicketsByStatus(status: 'loaded' | 'received'): Promise<LoadTicketWithVehicle[]>;
  getLoadTicketsByDateRange(startDate: Date, endDate: Date): Promise<LoadTicketWithVehicle[]>;
  getActiveTicketForVehicle(vehicleId: string): Promise<LoadTicket | undefined>;
  createLoadTicket(insertTicket: InsertLoadTicket): Promise<LoadTicket>;
  receiveLoadTicket(id: string): Promise<LoadTicket>;
  getTodaysReceivedTickets(): Promise<LoadTicketWithVehicle[]>;
  
  // Audit logging
  createAuditLog(insertAuditLog: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(): Promise<AuditLog[]>;
}

export class DatabaseStorage implements IStorage {
  async createPin(insertPin: InsertPin): Promise<Pin> {
    const pinHash = await bcrypt.hash(insertPin.pin, 10);
    const [pin] = await db
      .insert(pins)
      .values({
        ...insertPin,
        pinHash,
        updatedAt: new Date(),
      })
      .returning();
    return pin;
  }

  async getPinByHash(pinHash: string): Promise<Pin | undefined> {
    const [pin] = await db.select().from(pins).where(eq(pins.pinHash, pinHash));
    return pin || undefined;
  }

  async verifyPin(pin: string): Promise<Pin | undefined> {
    const allPins = await db.select().from(pins).where(eq(pins.isActive, true));
    
    for (const dbPin of allPins) {
      const isValid = await bcrypt.compare(pin, dbPin.pinHash);
      if (isValid) {
        return dbPin;
      }
    }
    
    return undefined;
  }

  async getPins(): Promise<Pin[]> {
    return await db.select().from(pins).orderBy(desc(pins.createdAt));
  }

  async updatePin(id: string, updates: Partial<Pick<Pin, 'pinHash' | 'isActive'>>): Promise<Pin> {
    const [pin] = await db
      .update(pins)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(pins.id, id))
      .returning();
    return pin;
  }

  async getVehicles(): Promise<Vehicle[]> {
    return await db.select().from(vehicles).orderBy(desc(vehicles.createdAt));
  }

  async getActiveVehicles(): Promise<VehicleWithTickets[]> {
    const result = await db
      .select({
        vehicle: vehicles,
        loadTicket: loadTickets,
      })
      .from(vehicles)
      .leftJoin(
        loadTickets,
        and(
          eq(vehicles.id, loadTickets.vehicleId),
          eq(loadTickets.status, 'loaded')
        )
      )
      .where(eq(vehicles.isActive, true))
      .orderBy(vehicles.plate);

    const vehicleMap = new Map<string, VehicleWithTickets>();
    
    for (const row of result) {
      if (!vehicleMap.has(row.vehicle.id)) {
        vehicleMap.set(row.vehicle.id, {
          ...row.vehicle,
          loadTickets: [],
        });
      }
      
      if (row.loadTicket) {
        vehicleMap.get(row.vehicle.id)!.loadTickets.push(row.loadTicket);
      }
    }

    return Array.from(vehicleMap.values());
  }

  async getVehicle(id: string): Promise<Vehicle | undefined> {
    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.id, id));
    return vehicle || undefined;
  }

  async createVehicle(insertVehicle: InsertVehicle): Promise<Vehicle> {
    const [vehicle] = await db
      .insert(vehicles)
      .values({
        ...insertVehicle,
        updatedAt: new Date(),
      })
      .returning();
    return vehicle;
  }

  async updateVehicle(id: string, updates: Partial<InsertVehicle>): Promise<Vehicle> {
    const [vehicle] = await db
      .update(vehicles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    return vehicle;
  }

  async getLoadTickets(): Promise<LoadTicketWithVehicle[]> {
    const result = await db
      .select({
        loadTicket: loadTickets,
        vehicle: vehicles,
      })
      .from(loadTickets)
      .innerJoin(vehicles, eq(loadTickets.vehicleId, vehicles.id))
      .orderBy(desc(loadTickets.loadedAt));

    return result.map(row => ({
      ...row.loadTicket,
      vehicle: row.vehicle,
    }));
  }

  async getLoadTicketsByStatus(status: 'loaded' | 'received'): Promise<LoadTicketWithVehicle[]> {
    const result = await db
      .select({
        loadTicket: loadTickets,
        vehicle: vehicles,
      })
      .from(loadTickets)
      .innerJoin(vehicles, eq(loadTickets.vehicleId, vehicles.id))
      .where(eq(loadTickets.status, status))
      .orderBy(desc(loadTickets.loadedAt));

    return result.map(row => ({
      ...row.loadTicket,
      vehicle: row.vehicle,
    }));
  }

  async getLoadTicketsByDateRange(startDate: Date, endDate: Date): Promise<LoadTicketWithVehicle[]> {
    const result = await db
      .select({
        loadTicket: loadTickets,
        vehicle: vehicles,
      })
      .from(loadTickets)
      .innerJoin(vehicles, eq(loadTickets.vehicleId, vehicles.id))
      .where(and(
        sql`${loadTickets.loadedAt} >= ${startDate}`,
        sql`${loadTickets.loadedAt} <= ${endDate}`
      ))
      .orderBy(desc(loadTickets.loadedAt));

    return result.map(row => ({
      ...row.loadTicket,
      vehicle: row.vehicle,
    }));
  }

  async getActiveTicketForVehicle(vehicleId: string): Promise<LoadTicket | undefined> {
    const [ticket] = await db
      .select()
      .from(loadTickets)
      .where(and(
        eq(loadTickets.vehicleId, vehicleId),
        eq(loadTickets.status, 'loaded')
      ));
    return ticket || undefined;
  }

  async createLoadTicket(insertTicket: InsertLoadTicket & { createdBy: string }): Promise<LoadTicket> {
    const now = new Date();
    const [ticket] = await db
      .insert(loadTickets)
      .values({
        ...insertTicket,
        lastStateAt: now,
        updatedAt: now,
      })
      .returning();
    return ticket;
  }

  async receiveLoadTicket(id: string): Promise<LoadTicket> {
    const now = new Date();
    const [ticket] = await db
      .update(loadTickets)
      .set({
        status: 'received',
        receivedAt: now,
        lastStateAt: now,
        updatedAt: now,
      })
      .where(eq(loadTickets.id, id))
      .returning();
    return ticket;
  }

  async getTodaysReceivedTickets(): Promise<LoadTicketWithVehicle[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const result = await db
      .select({
        loadTicket: loadTickets,
        vehicle: vehicles,
      })
      .from(loadTickets)
      .innerJoin(vehicles, eq(loadTickets.vehicleId, vehicles.id))
      .where(and(
        eq(loadTickets.status, 'received'),
        sql`${loadTickets.receivedAt} >= ${today}`,
        sql`${loadTickets.receivedAt} < ${tomorrow}`
      ))
      .orderBy(desc(loadTickets.receivedAt));

    return result.map(row => ({
      ...row.loadTicket,
      vehicle: row.vehicle,
    }));
  }

  async createAuditLog(insertAuditLog: InsertAuditLog): Promise<AuditLog> {
    const [auditLog] = await db
      .insert(auditLogs)
      .values(insertAuditLog)
      .returning();
    return auditLog;
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    return await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt));
  }
}

export const storage = new DatabaseStorage();
