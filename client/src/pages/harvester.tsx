import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useWebSocket } from "@/hooks/use-websocket";
import { useAuth } from "@/hooks/use-auth";
import Header from "@/components/layout/header";
import VehicleCard from "@/components/vehicles/vehicle-card";
import VehicleTable from "@/components/vehicles/vehicle-table";
import VehicleListVirtualized from "@/components/vehicles/vehicle-list-virtualized";
import { useFlipAnimation, preserveFocus } from "@/hooks/use-flip-animation";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import type { VehicleWithTickets } from "@shared/schema";

export default function Harvester() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const { user } = useAuth();
  const [loadingVehicleId, setLoadingVehicleId] = useState<string | null>(null);
  const [optimisticVehicleIds, setOptimisticVehicleIds] = useState<Set<string>>(new Set());
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [lastClickTime, setLastClickTime] = useState<number>(0);

  const { data: vehicles = [], isLoading } = useQuery<VehicleWithTickets[]>({
    queryKey: ["/api/vehicles"],
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // WebSocket for real-time updates (no more polling)
  useWebSocket();

  const loadTicketMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      const response = await apiRequest("POST", "/api/load-tickets", { 
        vehicleId,
        createdBy: user?.role || 'HARVESTER'
      });
      return response.json();
    },
    onMutate: async (vehicleId) => {
      setLoadingVehicleId(vehicleId);
      setOptimisticVehicleIds(prev => new Set(prev).add(vehicleId));
      
      // Preserve focus for smooth UX
      const restoreFocus = preserveFocus();
      
      // Optimistic update - immediately move to loaded state
      await queryClient.cancelQueries({ queryKey: ["/api/vehicles"] });
      const previousVehicles = queryClient.getQueryData(["/api/vehicles"]);
      
      queryClient.setQueryData(["/api/vehicles"], (old: VehicleWithTickets[] = []) => 
        old.map(vehicle => 
          vehicle.id === vehicleId 
            ? { 
                ...vehicle, 
                loadTickets: [{ 
                  vehicleId, 
                  status: 'loaded' as const, 
                  id: 'temp-' + vehicleId,
                  loadedAt: new Date().toISOString(),
                  lastStateAt: new Date().toISOString()
                } as any] 
              }
            : vehicle
        )
      );
      
      // Restore focus after DOM update
      setTimeout(restoreFocus, 0);
      
      return { previousVehicles };
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Vehicle marked as loaded successfully",
      });
    },
    onError: (error: any, vehicleId, context) => {
      // Rollback optimistic update
      if (context?.previousVehicles) {
        queryClient.setQueryData(["/api/vehicles"], context.previousVehicles);
      }
      setOptimisticVehicleIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(vehicleId);
        return newSet;
      });
      toast({
        title: "Error",
        description: error.message || "Failed to mark vehicle as loaded",
        variant: "destructive",
      });
    },
    onSettled: (data, error, vehicleId) => {
      setLoadingVehicleId(null);
      // Clear optimistic state after a delay for smooth UX
      setTimeout(() => {
        setOptimisticVehicleIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(vehicleId);
          return newSet;
        });
      }, 500);
      queryClient.invalidateQueries({ queryKey: ["/api/vehicles"] });
    },
  });

  const handleMarkLoaded = useCallback((vehicleId: string) => {
    // Debounce protection - 500ms
    const now = Date.now();
    if (now - lastClickTime < 500) {
      return;
    }
    setLastClickTime(now);
    
    setSelectedVehicleId(vehicleId);
    setConfirmModalOpen(true);
  }, [lastClickTime]);

  const handleConfirmLoad = useCallback(() => {
    if (selectedVehicleId) {
      loadTicketMutation.mutate(selectedVehicleId);
      setConfirmModalOpen(false);
      setSelectedVehicleId(null);
    }
  }, [selectedVehicleId, loadTicketMutation]);

  // Group and sort vehicles properly - Idle on top, Loaded on bottom
  const { idleVehicles, loadedVehicles } = useMemo(() => {
    if (!vehicles) return { idleVehicles: [], loadedVehicles: [] };
    
    const idle: VehicleWithTickets[] = [];
    const loaded: VehicleWithTickets[] = [];
    
    vehicles.forEach(vehicle => {
      const hasActiveTicket = vehicle.loadTickets?.some(ticket => ticket.status === 'loaded');
      if (hasActiveTicket) {
        loaded.push(vehicle);
      } else {
        idle.push(vehicle);
      }
    });
    
    // Sort idle by last_state_at DESC (newest first)
    // Sort loaded by loadedAt ASC (oldest first - queue order)
    idle.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    loaded.sort((a, b) => {
      const aLoadedAt = a.loadTickets?.[0]?.loadedAt || a.updatedAt;
      const bLoadedAt = b.loadTickets?.[0]?.loadedAt || b.updatedAt;
      return new Date(aLoadedAt).getTime() - new Date(bLoadedAt).getTime();
    });
    
    return { idleVehicles: idle, loadedVehicles: loaded };
  }, [vehicles]);

  // Combined sorted list for display
  const sortedVehicles = useMemo(() => [
    ...idleVehicles,
    ...loadedVehicles
  ], [idleVehicles, loadedVehicles]);

  // FLIP animation for smooth reordering
  const containerRef = useFlipAnimation<HTMLDivElement>([sortedVehicles], 250);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header title="Harvester Dashboard" />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-24 bg-muted rounded-lg" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header title="Harvester Dashboard" />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <h2 className="text-lg font-medium text-foreground mb-2">Vehicle Status</h2>
          <p className="text-muted-foreground">Mark vehicles as loaded when ready for transport</p>
        </div>

        {/* Mobile: Card Layout */}
        {isMobile ? (
          <div ref={containerRef as React.RefObject<HTMLDivElement>} className="space-y-4" data-testid="vehicles-mobile-view">
            {sortedVehicles.map((vehicle) => {
              const isLoaded = vehicle.loadTickets?.some(ticket => ticket.status === 'loaded');
              const isLoading = loadingVehicleId === vehicle.id;
              const isOptimistic = optimisticVehicleIds.has(vehicle.id);
              
              return (
                <div
                  key={vehicle.id}
                  data-flip-id={vehicle.id}
                  className={`transition-colors duration-200 ${
                    isLoaded || isOptimistic ? 'bg-red-50 dark:bg-red-950' : 'bg-green-50 dark:bg-green-950'
                  }`}
                >
                  <VehicleCard
                    vehicle={vehicle}
                    onMarkLoaded={handleMarkLoaded}
                    isLoading={isLoading}
                    isOptimistic={isOptimistic}
                  />
                </div>
              );
            })}
          </div>
        ) : sortedVehicles.length > 10 ? (
          /* Desktop: Virtualized List for many vehicles */
          <div ref={containerRef as React.RefObject<HTMLDivElement>} data-testid="vehicles-virtualized-view">
            <VehicleListVirtualized
              vehicles={sortedVehicles}
              onMarkLoaded={handleMarkLoaded}
              loadingVehicleId={loadingVehicleId}
              optimisticVehicleIds={optimisticVehicleIds}
              height={600}
            />
          </div>
        ) : (
          /* Desktop: Table Layout for few vehicles */
          <div ref={containerRef as React.RefObject<HTMLDivElement>} data-testid="vehicles-desktop-view">
            <VehicleTable
              vehicles={sortedVehicles}
              onMarkLoaded={handleMarkLoaded}
              loadingVehicleId={loadingVehicleId}
              optimisticVehicleIds={optimisticVehicleIds}
            />
          </div>
        )}

        {sortedVehicles.length === 0 && !isLoading && (
          <div className="text-center py-12" data-testid="no-vehicles-message">
            <p className="text-muted-foreground">No active vehicles found</p>
          </div>
        )}
      </main>
      
      {/* Confirmation Modal */}
      <ConfirmationModal
        open={confirmModalOpen}
        onOpenChange={setConfirmModalOpen}
        onConfirm={handleConfirmLoad}
        title="Подтвердите действие"
        description="Вы уверены?"
        confirmText="Подтвердить"
        cancelText="Отмена"
        isLoading={loadTicketMutation.isPending}
      />
    </div>
  );
}
