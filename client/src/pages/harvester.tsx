import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import Header from "@/components/layout/header";
import VehicleCard from "@/components/vehicles/vehicle-card";
import VehicleTable from "@/components/vehicles/vehicle-table";
import type { VehicleWithTickets } from "@shared/schema";

export default function Harvester() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [loadingVehicleId, setLoadingVehicleId] = useState<string | null>(null);

  const { data: vehicles = [], isLoading } = useQuery<VehicleWithTickets[]>({
    queryKey: ["/api/vehicles"],
    refetchInterval: 10000, // Fallback polling every 10 seconds
  });

  const loadTicketMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      setLoadingVehicleId(vehicleId);
      const response = await apiRequest("POST", "/api/load-tickets", { vehicleId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vehicles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/load-tickets"] });
      toast({
        title: "Success",
        description: "Vehicle marked as loaded successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to mark vehicle as loaded",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setLoadingVehicleId(null);
    },
  });

  const handleMarkLoaded = (vehicleId: string) => {
    loadTicketMutation.mutate(vehicleId);
  };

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
            {vehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                onMarkLoaded={handleMarkLoaded}
                isLoading={loadingVehicleId === vehicle.id}
              />
            ))}
          </div>
        ) : (
          /* Desktop: Table Layout */
          <div data-testid="vehicles-desktop-view">
            <VehicleTable
              vehicles={vehicles}
              onMarkLoaded={handleMarkLoaded}
              isLoading={loadingVehicleId !== null}
            />
          </div>
        )}

        {vehicles.length === 0 && !isLoading && (
          <div className="text-center py-12" data-testid="no-vehicles-message">
            <p className="text-muted-foreground">No active vehicles found</p>
          </div>
        )}
      </main>
    </div>
  );
}
