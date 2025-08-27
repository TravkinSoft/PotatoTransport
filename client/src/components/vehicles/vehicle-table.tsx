import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Edit, UserX } from "lucide-react";
import { format } from "date-fns";
import type { Vehicle, VehicleWithTickets } from "@shared/schema";

interface VehicleTableProps {
  vehicles: (Vehicle | VehicleWithTickets)[];
  showActions?: boolean;
  onEdit?: (vehicle: Vehicle) => void;
  onDeactivate?: (vehicle: Vehicle) => void;
  onMarkLoaded?: (vehicleId: string) => void;
  loadingVehicleId?: string | null;
  optimisticVehicleIds?: Set<string>;
}

export default function VehicleTable({ 
  vehicles, 
  showActions = false, 
  onEdit, 
  onDeactivate,
  onMarkLoaded,
  loadingVehicleId,
  optimisticVehicleIds = new Set()
}: VehicleTableProps) {
  const getVehicleStatus = (vehicle: Vehicle | VehicleWithTickets) => {
    if ('loadTickets' in vehicle && vehicle.loadTickets.length > 0) {
      return 'LOADED';
    }
    return 'IDLE';
  };

  const getLoadedTime = (vehicle: VehicleWithTickets) => {
    if (vehicle.loadTickets && vehicle.loadTickets.length > 0) {
      return format(new Date(vehicle.loadTickets[0].loadedAt), "HH:mm");
    }
    return "-";
  };

  return (
    <div className="bg-card rounded-lg shadow-sm border border-border overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Vehicle
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Driver
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Status
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {showActions ? "Created" : "Loaded Time"}
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {vehicles.map((vehicle) => {
            const status = getVehicleStatus(vehicle);
            const isVehicleWithTickets = 'loadTickets' in vehicle;
            
            return (
              <TableRow 
                key={vehicle.id} 
                data-flip-id={vehicle.id}
                className="hover:bg-muted/30"
                data-testid={`vehicle-row-${vehicle.id}`}
              >
                <TableCell className="px-6 py-4 text-sm font-medium text-foreground">
                  {vehicle.plate}
                </TableCell>
                <TableCell className="px-6 py-4 text-sm text-foreground">
                  {vehicle.driverName}
                </TableCell>
                <TableCell className="px-6 py-4">
                  <Badge 
                    className={status === 'LOADED' ? 'status-badge-loaded' : 'status-badge-idle'}
                  >
                    {status}
                  </Badge>
                </TableCell>
                <TableCell className="px-6 py-4 text-sm text-foreground">
                  {showActions ? (
                    format(new Date(vehicle.createdAt), "yyyy-MM-dd")
                  ) : (
                    isVehicleWithTickets ? getLoadedTime(vehicle) : "-"
                  )}
                </TableCell>
                <TableCell className="px-6 py-4">
                  {showActions ? (
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit?.(vehicle)}
                        className="text-primary hover:text-primary/80"
                        data-testid={`edit-vehicle-${vehicle.id}`}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeactivate?.(vehicle)}
                        className="text-destructive hover:text-destructive/80"
                        data-testid={`deactivate-vehicle-${vehicle.id}`}
                      >
                        <UserX className="w-4 h-4 mr-1" />
                        Deactivate
                      </Button>
                    </div>
                  ) : status === 'IDLE' ? (
                    <Button
                      onClick={() => onMarkLoaded?.(vehicle.id)}
                      disabled={loadingVehicleId === vehicle.id || optimisticVehicleIds.has(vehicle.id)}
                      className={`
                        transition-all duration-200
                        ${optimisticVehicleIds.has(vehicle.id)
                          ? "bg-red-500 hover:bg-red-600 text-white"
                          : "bg-green-500 hover:bg-green-600 text-white"
                        }
                      `}
                      data-testid={`mark-loaded-${vehicle.id}`}
                    >
                      {loadingVehicleId === vehicle.id ? "Loading..." : 
                       optimisticVehicleIds.has(vehicle.id) ? "Loaded ✓" : "Mark as Loaded"}
                    </Button>
                  ) : (
                    <Button
                      disabled
                      className="bg-red-500 text-white opacity-75 cursor-not-allowed"
                      data-testid={`waiting-${vehicle.id}`}
                    >
                      Loaded - Waiting
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
