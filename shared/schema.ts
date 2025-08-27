import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const roleEnum = pgEnum("role", ["HARVESTER", "WEIGHBRIDGE", "OBSERVER"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["loaded", "received"]);
export const auditActionEnum = pgEnum("audit_action", ["LOGIN", "LOGOUT", "CREATE_VEHICLE", "LOAD_VEHICLE", "RECEIVE_LOAD", "PIN_CREATED", "PIN_DEACTIVATED", "EXPORT_DATA"]);

export const pins = pgTable("pins", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  role: roleEnum("role").notNull(),
  pinHash: text("pin_hash").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const vehicles = pgTable("vehicles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  plate: text("plate").notNull().unique(),
  driverName: text("driver_name").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const loadTickets = pgTable("load_tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vehicleId: varchar("vehicle_id").notNull().references(() => vehicles.id),
  status: ticketStatusEnum("status").default("loaded").notNull(),
  loadedAt: timestamp("loaded_at").defaultNow().notNull(),
  receivedAt: timestamp("received_at"),
  lastStateAt: timestamp("last_state_at").defaultNow().notNull(),
  createdBy: varchar("created_by").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  action: auditActionEnum("action").notNull(),
  role: roleEnum("role").notNull(),
  details: text("details"),
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const vehicleRelations = relations(vehicles, ({ many }) => ({
  loadTickets: many(loadTickets),
}));

export const loadTicketRelations = relations(loadTickets, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [loadTickets.vehicleId],
    references: [vehicles.id],
  }),
}));

export const insertPinSchema = createInsertSchema(pins).omit({
  id: true,
  pinHash: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  pin: z.string().length(4).regex(/^\d+$/, "PIN must be exactly 4 digits"),
});

export const insertVehicleSchema = createInsertSchema(vehicles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertLoadTicketSchema = createInsertSchema(loadTickets).omit({
  id: true,
  status: true,
  loadedAt: true,
  receivedAt: true,
  lastStateAt: true,
  updatedAt: true,
});

export const authPinSchema = z.object({
  pin: z.string().length(4).regex(/^\d+$/, "PIN must be exactly 4 digits"),
});

export const adminAuthSchema = z.object({
  adminKey: z.string().min(1, "Admin key required"),
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  createdAt: true,
});

export type Pin = typeof pins.$inferSelect;
export type InsertPin = z.infer<typeof insertPinSchema>;
export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = z.infer<typeof insertVehicleSchema>;
export type LoadTicket = typeof loadTickets.$inferSelect;
export type InsertLoadTicket = z.infer<typeof insertLoadTicketSchema>;
export type AuthPin = z.infer<typeof authPinSchema>;
export type AdminAuth = z.infer<typeof adminAuthSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;

export type VehicleWithTickets = Vehicle & {
  loadTickets: LoadTicket[];
};

export type LoadTicketWithVehicle = LoadTicket & {
  vehicle: Vehicle;
};
