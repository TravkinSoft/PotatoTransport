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
import { RotateCcw, UserX } from "lucide-react";
import { format } from "date-fns";

interface PinData {
  id: string;
  role: "HARVESTER" | "WEIGHBRIDGE" | "OBSERVER";
  isActive: boolean;
  createdAt: string;
  maskedPin: string;
}

interface PinTableProps {
  pins: PinData[];
  onReset?: (pin: PinData) => void;
  onDeactivate?: (pin: PinData) => void;
  isLoading?: boolean;
}

export default function PinTable({ pins, onReset, onDeactivate, isLoading }: PinTableProps) {
  return (
    <div className="bg-card rounded-lg shadow-sm border border-border overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              PIN (Masked)
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Role
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Status
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Created
            </TableHead>
            <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {pins.map((pin) => (
            <TableRow 
              key={pin.id} 
              className="hover:bg-muted/30"
              data-testid={`pin-row-${pin.id}`}
            >
              <TableCell className="px-6 py-4 text-sm font-mono text-foreground">
                {pin.maskedPin}
              </TableCell>
              <TableCell className="px-6 py-4 text-sm text-foreground">
                {pin.role}
              </TableCell>
              <TableCell className="px-6 py-4">
                <Badge 
                  variant={pin.isActive ? "default" : "secondary"}
                  className={pin.isActive ? "bg-success text-success-foreground" : ""}
                >
                  {pin.isActive ? "Active" : "Inactive"}
                </Badge>
              </TableCell>
              <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                {format(new Date(pin.createdAt), "yyyy-MM-dd")}
              </TableCell>
              <TableCell className="px-6 py-4">
                <div className="flex space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onReset?.(pin)}
                    disabled={isLoading}
                    className="text-primary hover:text-primary/80"
                    data-testid={`reset-pin-${pin.id}`}
                  >
                    <RotateCcw className="w-4 h-4 mr-1" />
                    Reset
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeactivate?.(pin)}
                    disabled={isLoading}
                    className="text-destructive hover:text-destructive/80"
                    data-testid={`deactivate-pin-${pin.id}`}
                  >
                    <UserX className="w-4 h-4 mr-1" />
                    Deactivate
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
