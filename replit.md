# Overview

This is a Progressive Web Application (PWA) for potato transport control, managing the workflow from field to weighbridge. The system features three distinct user roles (HARVESTER, WEIGHBRIDGE, OBSERVER) with PIN-based authentication and real-time updates via WebSocket connections. Built as a full-stack TypeScript application with React frontend and Express backend.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **Routing**: Wouter for client-side routing with role-based protected routes
- **State Management**: TanStack Query for server state management and caching
- **UI Framework**: shadcn/ui components built on Radix UI primitives with Tailwind CSS
- **PWA Features**: Service worker implementation for offline functionality and caching strategies
- **Responsive Design**: Mobile-first approach supporting devices from 360px to 1280px+

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Authentication**: JWT-based authentication with bcrypt for PIN hashing
- **Rate Limiting**: Express rate limiting for authentication endpoints
- **Real-time Updates**: WebSocket server for live data synchronization
- **API Design**: RESTful endpoints with role-based authorization middleware

## Data Layer
- **Database**: PostgreSQL with Neon serverless connection
- **Schema Design**: Three main entities - pins (authentication), vehicles (transport units), load_tickets (workflow tracking)
- **Relationships**: One-to-many relationship between vehicles and load tickets
- **Migration Strategy**: Drizzle Kit for database schema management

## Authentication & Authorization
- **PIN-based Authentication**: 4-6 digit PIN codes with bcrypt hashing
- **Role-based Access Control**: Three roles (HARVESTER, WEIGHBRIDGE, OBSERVER) with distinct permissions
- **Security Features**: PIN lockout after failed attempts, rate limiting, JWT token validation
- **Session Management**: JWT tokens with role-based route protection

## Real-time Communication
- **WebSocket Integration**: Live updates for ticket status changes and vehicle operations
- **Connection Management**: Authenticated WebSocket connections with automatic reconnection
- **Event Broadcasting**: Role-specific event distribution for relevant updates

## PWA Implementation
- **Service Worker**: Comprehensive caching strategy for offline functionality
- **Manifest**: Configured for installable app experience with shortcuts
- **Offline Capabilities**: Cached static resources and API responses with offline queue

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling
- **Database Driver**: @neondatabase/serverless for optimized serverless connections

## Frontend Libraries
- **React Ecosystem**: React 18, React DOM, React Hook Form with Zod validation
- **UI Components**: Radix UI primitives, Lucide icons, Tailwind CSS
- **State Management**: TanStack Query for server state, custom hooks for client state
- **Build Tools**: Vite with TypeScript support, PostCSS for CSS processing

## Backend Dependencies
- **Authentication**: jsonwebtoken, bcrypt for secure PIN handling
- **Security**: express-rate-limit, helmet (implied for security headers)
- **Database**: Drizzle ORM, PostgreSQL connection pooling
- **WebSocket**: ws library for real-time communication
- **Utilities**: date-fns for date manipulation, zod for schema validation

## Development Tools
- **TypeScript**: Full type safety across frontend and backend
- **ESBuild**: Fast bundling for production builds
- **Development Server**: Vite dev server with HMR support
- **Code Quality**: TSX for TypeScript execution, path mapping for clean imports