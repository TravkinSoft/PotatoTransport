import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { storage } from "../storage";

const JWT_SECRET = process.env.JWT_SECRET || "potato-transport-secret-key";

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER";
  };
}

export const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: { message: "Too many authentication attempts, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

export const pinAttemptsStore = new Map<string, { attempts: number; lockUntil?: Date }>();

export function checkPinAttempts(pin: string): boolean {
  const attempts = pinAttemptsStore.get(pin);
  if (!attempts) return true;
  
  if (attempts.lockUntil && attempts.lockUntil > new Date()) {
    return false; // Still locked
  }
  
  if (attempts.lockUntil && attempts.lockUntil <= new Date()) {
    // Lock expired, reset attempts
    pinAttemptsStore.delete(pin);
    return true;
  }
  
  return attempts.attempts < 5;
}

export function recordPinAttempt(pin: string, success: boolean): void {
  if (success) {
    pinAttemptsStore.delete(pin);
    return;
  }
  
  const current = pinAttemptsStore.get(pin) || { attempts: 0 };
  current.attempts += 1;
  
  if (current.attempts >= 5) {
    current.lockUntil = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  }
  
  pinAttemptsStore.set(pin, current);
}

export function generateToken(userId: string, role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER"): string {
  return jwt.sign(
    { id: userId, role },
    JWT_SECRET,
    { expiresIn: "24h" }
  );
}

export function verifyToken(token: string): { id: string; role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER" } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return { id: decoded.id, role: decoded.role };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  
  if (!token) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ message: "Invalid or expired token" });
    return;
  }
  
  req.user = user;
  next();
}

export function requireRole(...roles: ("HARVESTER" | "WEIGHBRIDGE" | "OBSERVER")[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }
    
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }
    
    next();
  };
}
