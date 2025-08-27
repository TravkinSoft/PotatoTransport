import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, LoaderCircle } from "lucide-react";
import { format } from "date-fns";
import type { VehicleWithTickets } from "@shared/schema";

interface VehicleCardProps {
  vehicle: VehicleWithTickets;
  onMarkLoaded?: (vehicleId: string) => void;
  isLoading?: boolean;
  isOptimistic?: boolean;
}

export default function VehicleCard({ vehicle, onMarkLoaded, isLoading, isOptimistic }: VehicleCardProps) {
  const hasActiveTicket = vehicle.loadTickets.length > 0;
  const activeTicket = hasActiveTicket ? vehicle.loadTickets[0] : null;

  return (
    <Card 
      className={`${hasActiveTicket ? 'vehicle-card-loaded' : 'vehicle-card-idle'} shadow-sm`}
      data-testid={`vehicle-card-${vehicle.id}`}
    >
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <h3 className="font-semibold text-lg" data-testid={`vehicle-plate-${vehicle.id}`}>
              {vehicle.plate}
            </h3>
            <p className="text-sm opacity-90" data-testid={`vehicle-driver-${vehicle.id}`}>
              {vehicle.driverName}
            </p>
          </div>
          <Badge 
            className={hasActiveTicket ? 'status-badge-loaded' : 'status-badge-idle'}
            data-testid={`vehicle-status-${vehicle.id}`}
          >
            {hasActiveTicket ? 'LOADED' : 'IDLE'}
          </Badge>
        </div>
        
        {hasActiveTicket && activeTicket ? (
          <div className="flex justify-between items-center">
            <div className="flex items-center text-sm opacity-90">
              <Clock className="w-4 h-4 mr-1" />
              <span data-testid={`vehicle-loaded-time-${vehicle.id}`}>
                Loaded • {format(new Date(activeTicket.loadedAt), "HH:mm")}
              </span>
            </div>
            <Button
              disabled
              className="bg-red-500 text-white opacity-75 cursor-not-allowed"
              data-testid={`vehicle-waiting-button-${vehicle.id}`}
            >
              Loaded - Waiting
            </Button>
          </div>
        ) : (
          <>
            <Button
              onClick={() => onMarkLoaded?.(vehicle.id)}
              disabled={isLoading || isOptimistic}
              className={`
                w-full transition-all duration-200
                ${isOptimistic 
                  ? "bg-red-500 hover:bg-red-600 text-white cursor-wait" 
                  : "bg-green-500 hover:bg-green-600 text-white"
                }
              `}
              data-testid={`vehicle-load-button-${vehicle.id}`}
            >
              {isLoading ? (
                <>
                  <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : isOptimistic ? (
                "Loaded ✓"
              ) : (
                "Mark as Loaded"
              )}
            </Button>
            
          </>
        )}
      </CardContent>
    </Card>
  );
}
