import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, differenceInMinutes } from "date-fns";
import type { LoadTicketWithVehicle } from "@shared/schema";

interface TicketTableProps {
  tickets: LoadTicketWithVehicle[];
  onReceive?: (ticketId: string) => void;
  isLoading?: boolean;
  showReceiveButton?: boolean;
  showSorting?: boolean;
  onSort?: (field: string) => void;
}

export default function TicketTable({ 
  tickets, 
  onReceive, 
  isLoading, 
  showReceiveButton = false,
  showSorting = false,
  onSort
}: TicketTableProps) {
  const calculateWaitTime = (ticket: LoadTicketWithVehicle) => {
    if (ticket.receivedAt) {
      return differenceInMinutes(new Date(ticket.receivedAt), new Date(ticket.loadedAt));
    }
    return differenceInMinutes(new Date(), new Date(ticket.loadedAt));
  };

  return (
    <div className="bg-card rounded-lg shadow-sm border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className={`px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider ${showSorting ? 'cursor-pointer hover:bg-muted/70' : ''}`}>
                Vehicle
              </TableHead>
              <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Driver
              </TableHead>
              <TableHead className={`px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider ${showSorting ? 'cursor-pointer hover:bg-muted/70' : ''}`}>
                Loaded
              </TableHead>
              <TableHead className={`px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider ${showSorting ? 'cursor-pointer hover:bg-muted/70' : ''}`}>
                {showReceiveButton ? 'Wait Time' : 'Received'}
              </TableHead>
              {!showReceiveButton && (
                <TableHead className={`px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider ${showSorting ? 'cursor-pointer hover:bg-muted/70' : ''}`}>
                  Duration
                </TableHead>
              )}
              {showReceiveButton && (
                <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  Action
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {tickets.map((ticket) => (
              <TableRow 
                key={ticket.id} 
                className="hover:bg-muted/30"
                data-testid={`ticket-row-${ticket.id}`}
              >
                <TableCell className="px-6 py-4 text-sm font-medium text-foreground">
                  {ticket.vehicle.plate}
                </TableCell>
                <TableCell className="px-6 py-4 text-sm text-foreground">
                  {ticket.vehicle.driverName}
                </TableCell>
                <TableCell className="px-6 py-4 text-sm text-foreground">
                  {format(new Date(ticket.loadedAt), "HH:mm")}
                </TableCell>
                <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                  {showReceiveButton ? (
                    `${calculateWaitTime(ticket)} min`
                  ) : ticket.receivedAt ? (
                    format(new Date(ticket.receivedAt), "HH:mm")
                  ) : (
                    "-"
                  )}
                </TableCell>
                {!showReceiveButton && (
                  <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                    {ticket.receivedAt ? `${calculateWaitTime(ticket)} min` : "-"}
                  </TableCell>
                )}
                {showReceiveButton && (
                  <TableCell className="px-6 py-4">
                    <Button
                      onClick={() => onReceive?.(ticket.id)}
                      disabled={isLoading}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground"
                      data-testid={`receive-button-${ticket.id}`}
                    >
                      {isLoading ? "Receiving..." : "Receive Load"}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
