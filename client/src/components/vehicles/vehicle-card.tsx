import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, LoaderCircle } from "lucide-react";
import { format } from "date-fns";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import type { VehicleWithTickets } from "@shared/schema";

interface VehicleCardProps {
  vehicle: VehicleWithTickets;
  onMarkLoaded?: (vehicleId: string) => void;
  isLoading?: boolean;
  isOptimistic?: boolean;
}

export default function VehicleCard({ vehicle, onMarkLoaded, isLoading, isOptimistic }: VehicleCardProps) {
  const [showConfirm, setShowConfirm] = useState(false);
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
              className="bg-white/20 text-white opacity-50 cursor-not-allowed"
              data-testid={`vehicle-waiting-button-${vehicle.id}`}
            >
              Waiting for Receipt
            </Button>
          </div>
        ) : (
          <>
            <Button
              onClick={() => setShowConfirm(true)}
              disabled={isLoading || isOptimistic}
              className={`
                w-full transition-all duration-200
                ${isOptimistic 
                  ? "bg-green-500 text-white cursor-wait" 
                  : "bg-white/20 hover:bg-white/30 text-white"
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
            
            <ConfirmationModal
              open={showConfirm}
              onOpenChange={setShowConfirm}
              onConfirm={() => {
                onMarkLoaded?.(vehicle.id);
                setShowConfirm(false);
              }}
              title="Confirm Load"
              description={`Are you sure you want to mark ${vehicle.plate} (${vehicle.driverName}) as loaded? This action will create a load ticket.`}
              confirmText="Mark as Loaded"
              isLoading={isLoading}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
