import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useWebSocket } from "@/hooks/use-websocket";
import Header from "@/components/layout/header";
import VehicleCard from "@/components/vehicles/vehicle-card";
import VehicleTable from "@/components/vehicles/vehicle-table";
import VehicleListVirtualized from "@/components/vehicles/vehicle-list-virtualized";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { VehicleWithTickets } from "@shared/schema";

export default function Harvester() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [loadingVehicleId, setLoadingVehicleId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    vehicleId: string;
    vehiclePlate: string;
  }>({ open: false, vehicleId: "", vehiclePlate: "" });

  const { data: vehicles = [], isLoading } = useQuery<VehicleWithTickets[]>({
    queryKey: ["/api/vehicles"],
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // WebSocket for real-time updates (no more polling)
  useWebSocket();

  const loadTicketMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      const response = await apiRequest("POST", "/api/load-tickets", { vehicleId });
      return response.json();
    },
    onMutate: async (vehicleId) => {
      setLoadingVehicleId(vehicleId);
      
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ["/api/vehicles"] });
      const previousVehicles = queryClient.getQueryData(["/api/vehicles"]);
      
      queryClient.setQueryData(["/api/vehicles"], (old: VehicleWithTickets[] = []) => 
        old.map(vehicle => 
          vehicle.id === vehicleId 
            ? { ...vehicle, loadTickets: [{ vehicleId, status: 'loaded' as const, id: 'temp' } as any] }
            : vehicle
        )
      );
      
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
      toast({
        title: "Error",
        description: error.message || "Failed to mark vehicle as loaded",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setLoadingVehicleId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/vehicles"] });
    },
  });

  const handleMarkLoaded = useCallback((vehicleId: string, vehiclePlate: string) => {
    setConfirmDialog({ open: true, vehicleId, vehiclePlate });
  }, []);

  const confirmMarkLoaded = useCallback(() => {
    if (confirmDialog.vehicleId) {
      loadTicketMutation.mutate(confirmDialog.vehicleId);
      setConfirmDialog({ open: false, vehicleId: "", vehiclePlate: "" });
    }
  }, [confirmDialog.vehicleId, loadTicketMutation]);

  // Memoize filtered vehicles for performance
  const idleVehicles = useMemo(() => 
    vehicles?.filter(vehicle => vehicle.loadTickets.length === 0 || 
      !vehicle.loadTickets.some(ticket => ticket.status === 'loaded')) || [], 
    [vehicles]
  );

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
          <div className="space-y-4" data-testid="vehicles-mobile-view">
            {idleVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                onMarkLoaded={handleMarkLoaded}
                isLoading={loadingVehicleId === vehicle.id}
              />
            ))}
          </div>
        ) : idleVehicles.length > 10 ? (
          /* Desktop: Virtualized List for many vehicles */
          <div data-testid="vehicles-virtualized-view">
            <VehicleListVirtualized
              vehicles={idleVehicles}
              onMarkLoaded={handleMarkLoaded}
              loadingVehicleId={loadingVehicleId}
              height={600}
            />
          </div>
        ) : (
          /* Desktop: Table Layout for few vehicles */
          <div data-testid="vehicles-desktop-view">
            <VehicleTable
              vehicles={idleVehicles}
              onMarkLoaded={handleMarkLoaded}
              isLoading={loadingVehicleId !== null}
            />
          </div>
        )}

        {idleVehicles.length === 0 && !isLoading && (
          <div className="text-center py-12" data-testid="no-vehicles-message">
            <p className="text-muted-foreground">No active vehicles found</p>
          </div>
        )}
      </main>

      <ConfirmationDialog
        open={confirmDialog.open}
        onOpenChange={(open) => setConfirmDialog(prev => ({ ...prev, open }))}
        title="Confirm Load Vehicle"
        description={`Are you sure you want to mark vehicle ${confirmDialog.vehiclePlate} as loaded?`}
        confirmText="Mark as Loaded"
        onConfirm={confirmMarkLoaded}
        isLoading={loadingVehicleId === confirmDialog.vehicleId}
      />
    </div>
  );
}
