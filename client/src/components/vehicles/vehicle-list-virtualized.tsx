import { memo } from "react";
import { FixedSizeList as List } from "react-window";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";
import type { VehicleWithTickets } from "@shared/schema";

interface VehicleItemProps {
  index: number;
  style: React.CSSProperties;
  data: {
    vehicles: VehicleWithTickets[];
    onMarkLoaded: (vehicleId: string) => void;
    loadingVehicleId: string | null;
    optimisticVehicleIds?: Set<string>;
    dense?: boolean;
  };
}

const VehicleItem = memo(({ index, style, data }: VehicleItemProps) => {
  const { vehicles, onMarkLoaded, loadingVehicleId, optimisticVehicleIds = new Set(), dense } = data;
  const vehicle = vehicles[index];
  
  if (!vehicle) return null;

  const hasActiveTicket = vehicle.loadTickets.some(ticket => ticket.status === 'loaded');
  const isLoading = loadingVehicleId === vehicle.id;
  const isOptimistic = optimisticVehicleIds.has(vehicle.id);

  const itemHeight = dense ? 44 : 80;
  const buttonSize = dense ? "sm" : "default";
  const textSize = dense ? "text-sm" : "text-base";

  return (
    <div style={style} className="px-4">
      <div className={`flex items-center justify-between p-4 bg-card rounded-lg border shadow-sm ${dense ? 'py-2' : 'py-4'}`}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">
              <Badge variant={hasActiveTicket ? "destructive" : "secondary"}>
                {hasActiveTicket ? "Loaded" : "Idle"}
              </Badge>
            </div>
            <div className="min-w-0 flex-1">
              <p className={`font-medium text-foreground truncate ${textSize}`}>
                {vehicle.plate}
              </p>
              <p className={`text-muted-foreground truncate ${dense ? 'text-xs' : 'text-sm'}`}>
                Driver: {vehicle.driverName}
              </p>
              {hasActiveTicket && (
                <p className={`text-muted-foreground ${dense ? 'text-xs' : 'text-sm'}`}>
                  Loaded: {format(new Date(vehicle.loadTickets[0].loadedAt), "HH:mm")}
                </p>
              )}
            </div>
          </div>
        </div>
        
        {!hasActiveTicket && (
          <Button 
            onClick={() => onMarkLoaded(vehicle.id)}
            disabled={isLoading || isOptimistic}
            size={buttonSize}
            className={`
              ${dense ? "h-8 px-3 text-xs" : ""}
              transition-all duration-200
              ${isOptimistic
                ? "bg-green-500 text-white"
                : ""
              }
            `}
            data-testid={`load-vehicle-${vehicle.id}`}
          >
            {isLoading ? (
              <>
                <Loader2 className={`animate-spin ${dense ? 'h-3 w-3 mr-1' : 'h-4 w-4 mr-2'}`} />
                Loading...
              </>
            ) : isOptimistic ? (
              "Loaded ✓"
            ) : (
              "Mark as Loaded"
            )}
          </Button>
        )}
      </div>
    </div>
  );
});

VehicleItem.displayName = 'VehicleItem';

interface VehicleListVirtualizedProps {
  vehicles: VehicleWithTickets[];
  onMarkLoaded: (vehicleId: string) => void;
  loadingVehicleId: string | null;
  optimisticVehicleIds?: Set<string>;
  dense?: boolean;
  height?: number;
}

export default function VehicleListVirtualized({ 
  vehicles, 
  onMarkLoaded, 
  loadingVehicleId,
  optimisticVehicleIds = new Set(), 
  dense = false,
  height = 400 
}: VehicleListVirtualizedProps) {
  const itemHeight = dense ? 52 : 88; // Including padding
  
  const itemData = {
    vehicles,
    onMarkLoaded,
    loadingVehicleId,
    optimisticVehicleIds,
    dense
  };

  if (vehicles.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground">
        No vehicles available
      </div>
    );
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <List
        height={Math.min(height, vehicles.length * itemHeight)}
        width="100%"
        itemCount={vehicles.length}
        itemSize={itemHeight}
        itemData={itemData}
        overscanCount={5}
      >
        {VehicleItem}
      </List>
    </div>
  );
}