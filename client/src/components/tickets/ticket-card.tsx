import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { format, differenceInMinutes } from "date-fns";
import type { LoadTicketWithVehicle } from "@shared/schema";

interface TicketCardProps {
  ticket: LoadTicketWithVehicle;
  onReceive?: (ticketId: string) => void;
  isLoading?: boolean;
  showReceiveButton?: boolean;
}

export default function TicketCard({ 
  ticket, 
  onReceive, 
  isLoading, 
  showReceiveButton = false 
}: TicketCardProps) {
  const waitTime = differenceInMinutes(new Date(), new Date(ticket.loadedAt));
  const duration = ticket.receivedAt 
    ? differenceInMinutes(new Date(ticket.receivedAt), new Date(ticket.loadedAt))
    : null;

  return (
    <Card 
      className={`shadow-sm border ${ticket.status === 'loaded' ? 'border-destructive' : 'border-border'}`}
      data-testid={`ticket-card-${ticket.id}`}
    >
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <h3 className="font-semibold text-lg" data-testid={`ticket-plate-${ticket.id}`}>
              {ticket.vehicle.plate}
            </h3>
            <p className="text-sm text-muted-foreground" data-testid={`ticket-driver-${ticket.id}`}>
              {ticket.vehicle.driverName}
            </p>
          </div>
          <Badge 
            className={ticket.status === 'loaded' ? 'status-badge-loaded' : 'bg-success text-success-foreground'}
            data-testid={`ticket-status-${ticket.id}`}
          >
            {ticket.status === 'loaded' ? 'LOADED' : 'RECEIVED'}
          </Badge>
        </div>
        
        <div className="space-y-2 text-sm text-muted-foreground mb-4">
          <div className="flex items-center">
            <Clock className="w-4 h-4 mr-1" />
            <span data-testid={`ticket-loaded-time-${ticket.id}`}>
              Loaded: {format(new Date(ticket.loadedAt), "HH:mm")}
            </span>
          </div>
          
          {ticket.receivedAt && (
            <p data-testid={`ticket-received-time-${ticket.id}`}>
              Received: {format(new Date(ticket.receivedAt), "HH:mm")}
            </p>
          )}
          
          {duration !== null ? (
            <p data-testid={`ticket-duration-${ticket.id}`}>
              Duration: {duration} min
            </p>
          ) : (
            <p data-testid={`ticket-wait-time-${ticket.id}`}>
              Wait time: {waitTime} min
            </p>
          )}
        </div>
        
        {showReceiveButton && ticket.status === 'loaded' && (
          <Button
            onClick={() => onReceive?.(ticket.id)}
            disabled={isLoading}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            data-testid={`receive-ticket-${ticket.id}`}
          >
            {isLoading ? "Receiving..." : "Receive Load"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
