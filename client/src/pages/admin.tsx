import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/use-mobile";
import { useWebSocket } from "@/hooks/use-websocket";
import { useFlipAnimation } from "@/hooks/use-flip-animation";
import Header from "@/components/layout/header";
import type { VehicleWithTickets } from "@shared/schema";

type FilterType = "all" | "idle" | "loaded";

interface VehicleRow {
  id: string;
  plate: string;
  driverName: string;
  status: "idle" | "loaded";
  loadedAt?: string;
  lastStateAt: string;
}

export default function Admin() {
  const isMobile = useIsMobile();
  const [filter, setFilter] = useState<FilterType>("all");
  
  const { data: vehicles = [], isLoading } = useQuery<VehicleWithTickets[]>({
    queryKey: ["/api/vehicles"],
    staleTime: 30000,
  });

  // WebSocket for real-time updates
  useWebSocket();

  // Transform vehicles into rows with proper status and timestamps
  const rows = useMemo(() => {
    return vehicles.map(vehicle => {
      const hasActiveTicket = vehicle.loadTickets.some(ticket => ticket.status === 'loaded');
      const activeTicket = vehicle.loadTickets.find(ticket => ticket.status === 'loaded');
      
      return {
        id: vehicle.id,
        plate: vehicle.plate,
        driverName: vehicle.driverName,
        status: hasActiveTicket ? "loaded" as const : "idle" as const,
        loadedAt: activeTicket?.loadedAt ? activeTicket.loadedAt.toString() : undefined,
        lastStateAt: (activeTicket?.lastStateAt || vehicle.updatedAt).toString(),
      } satisfies VehicleRow;
    });
  }, [vehicles]);

  // Sort rows according to spec: Idle first (by lastStateAt DESC), then Loaded (by loadedAt ASC)
  const sortedRows = useMemo(() => {
    const idleRows = rows
      .filter(row => row.status === "idle")
      .sort((a, b) => new Date(b.lastStateAt).getTime() - new Date(a.lastStateAt).getTime());
    
    const loadedRows = rows
      .filter(row => row.status === "loaded")
      .sort((a, b) => {
        if (!a.loadedAt || !b.loadedAt) return 0;
        return new Date(a.loadedAt).getTime() - new Date(b.loadedAt).getTime();
      });
    
    return [...idleRows, ...loadedRows];
  }, [rows]);

  // Apply filter
  const filteredRows = useMemo(() => {
    if (filter === "all") return sortedRows;
    return sortedRows.filter(row => row.status === filter);
  }, [sortedRows, filter]);

  // Calculate counters
  const counters = useMemo(() => {
    const idle = rows.filter(row => row.status === "idle").length;
    const loaded = rows.filter(row => row.status === "loaded").length;
    return { idle, loaded };
  }, [rows]);

  // FLIP animation for smooth reordering
  const containerRef = useFlipAnimation<HTMLDivElement>([filteredRows], 250);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header title="Admin Dashboard" />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="animate-pulse space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 bg-muted rounded-lg" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header title="Admin Dashboard" />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Counters - Compact */}
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-medium text-foreground">
            <span className="text-green-600">Idle: {counters.idle}</span>
            <span className="mx-2 text-muted-foreground">|</span>
            <span className="text-red-600">Loaded: {counters.loaded}</span>
          </div>
          
          {/* Filter Chips - Compact */}
          <div className="flex gap-1">
            {([
              { key: "all", label: "All" },
              { key: "idle", label: "Idle" },
              { key: "loaded", label: "Loaded" },
            ] as const).map(({ key, label }) => (
              <Button
                key={key}
                size="sm"
                variant={filter === key ? "default" : "outline"}
                onClick={() => setFilter(key)}
                className="h-8 px-3 text-xs"
                data-testid={`filter-${key}`}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        {/* Vehicle List - Compact */}
        <div ref={containerRef} className="space-y-1">
          {filteredRows.map((row) => (
            <div
              key={row.id}
              data-flip-id={row.id}
              className={`
                flex items-center justify-between px-3 py-2 rounded border
                transition-all duration-200
                ${row.status === "idle" 
                  ? "bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800" 
                  : "bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800"
                }
              `}
              style={{ minHeight: "48px", maxHeight: "56px" }}
              data-testid={`vehicle-row-${row.id}`}
            >
              <div className="flex items-center min-w-0 flex-1">
                <div className="font-medium text-foreground text-sm mr-3 min-w-0">
                  {row.plate}
                </div>
                <div className="text-muted-foreground text-xs truncate">
                  {row.driverName}
                </div>
              </div>
              
              <div className="flex items-center">
                <Badge
                  variant={row.status === "idle" ? "secondary" : "destructive"}
                  className={`
                    text-xs px-2 py-1
                    ${row.status === "idle" 
                      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100" 
                      : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100"
                    }
                  `}
                >
                  {row.status === "loaded" && row.loadedAt
                    ? `Loaded • ${format(new Date(row.loadedAt), "HH:mm")}`
                    : "Idle"
                  }
                </Badge>
              </div>
            </div>
          ))}
        </div>

        {filteredRows.length === 0 && !isLoading && (
          <div className="text-center py-8" data-testid="no-vehicles-message">
            <p className="text-muted-foreground text-sm">
              {filter === "all" ? "No vehicles found" : `No ${filter} vehicles found`}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}