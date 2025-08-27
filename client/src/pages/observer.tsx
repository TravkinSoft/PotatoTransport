import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Header from "@/components/layout/header";
import VehicleForm from "@/components/vehicles/vehicle-form";
import VehicleTable from "@/components/vehicles/vehicle-table";
import PinForm from "@/components/pins/pin-form";
import PinTable from "@/components/pins/pin-table";
import { 
  Truck, 
  CheckCircle, 
  Plus, 
  Download, 
  ChevronDown,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { format, startOfDay, endOfDay } from "date-fns";
import type { 
  Vehicle, 
  LoadTicketWithVehicle, 
  InsertVehicle,
  InsertPin 
} from "@shared/schema";

type ActiveTab = "dashboard" | "vehicles" | "pins" | "history";

interface PinData {
  id: string;
  role: "HARVESTER" | "WEIGHBRIDGE" | "ADMIN";
  isActive: boolean;
  createdAt: string;
  maskedPin: string;
}

export default function Observer() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | undefined>();
  
  // History filters
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [sortField, setSortField] = useState("loadedAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Queries
  const { data: pendingTickets = [] } = useQuery<LoadTicketWithVehicle[]>({
    queryKey: ["/api/load-tickets", "pending"],
    refetchInterval: 10000,
  });

  const { data: receivedTodayTickets = [] } = useQuery<LoadTicketWithVehicle[]>({
    queryKey: ["/api/load-tickets", "received-today"],
    refetchInterval: 10000,
  });

  const { data: vehicles = [] } = useQuery<Vehicle[]>({
    queryKey: ["/api/vehicles"],
    refetchInterval: 10000,
  });

  const { data: pins = [] } = useQuery<PinData[]>({
    queryKey: ["/api/pins"],
    refetchInterval: 30000, // Less frequent polling for PINs
  });

  const historyQueryParams = new URLSearchParams();
  if (dateFrom) historyQueryParams.set("date_from", dateFrom);
  if (dateTo) historyQueryParams.set("date_to", dateTo);

  const { data: allTickets = [] } = useQuery<LoadTicketWithVehicle[]>({
    queryKey: ["/api/load-tickets", historyQueryParams.toString()],
    enabled: activeTab === "history",
    refetchInterval: 30000,
  });

  // Filter and sort tickets for history
  let filteredTickets = allTickets;
  if (vehicleFilter && vehicleFilter !== "all") {
    filteredTickets = filteredTickets.filter(ticket => ticket.vehicleId === vehicleFilter);
  }

  // Sort tickets
  const sortedTickets = [...filteredTickets].sort((a, b) => {
    let aValue, bValue;
    
    switch (sortField) {
      case "plate":
        aValue = a.vehicle.plate;
        bValue = b.vehicle.plate;
        break;
      case "loadedAt":
        aValue = new Date(a.loadedAt);
        bValue = new Date(b.loadedAt);
        break;
      case "receivedAt":
        aValue = a.receivedAt ? new Date(a.receivedAt) : new Date(0);
        bValue = b.receivedAt ? new Date(b.receivedAt) : new Date(0);
        break;
      case "duration":
        aValue = a.receivedAt 
          ? new Date(a.receivedAt).getTime() - new Date(a.loadedAt).getTime()
          : 0;
        bValue = b.receivedAt 
          ? new Date(b.receivedAt).getTime() - new Date(b.loadedAt).getTime()
          : 0;
        break;
      default:
        return 0;
    }

    if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
    if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  // Paginate tickets
  const totalPages = Math.ceil(sortedTickets.length / itemsPerPage);
  const paginatedTickets = sortedTickets.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Mutations
  const createVehicleMutation = useMutation({
    mutationFn: async (data: InsertVehicle) => {
      const response = await apiRequest("POST", "/api/vehicles", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vehicles"] });
      toast({
        title: "Success",
        description: "Vehicle created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create vehicle",
        variant: "destructive",
      });
    },
  });

  const updateVehicleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertVehicle> }) => {
      const response = await apiRequest("PATCH", `/api/vehicles/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vehicles"] });
      toast({
        title: "Success",
        description: "Vehicle updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update vehicle",
        variant: "destructive",
      });
    },
  });

  const createPinMutation = useMutation({
    mutationFn: async (data: InsertPin) => {
      const response = await apiRequest("POST", "/api/pins", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pins"] });
      toast({
        title: "Success",
        description: "PIN created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create PIN",
        variant: "destructive",
      });
    },
  });

  const updatePinMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PATCH", `/api/pins/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pins"] });
      toast({
        title: "Success",
        description: "PIN updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update PIN",
        variant: "destructive",
      });
    },
  });

  // Handlers
  const handleVehicleSubmit = async (data: InsertVehicle) => {
    if (editingVehicle) {
      await updateVehicleMutation.mutateAsync({ id: editingVehicle.id, data });
    } else {
      await createVehicleMutation.mutateAsync(data);
    }
    setEditingVehicle(undefined);
  };

  const handleEditVehicle = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setVehicleFormOpen(true);
  };

  const handleDeactivateVehicle = (vehicle: Vehicle) => {
    updateVehicleMutation.mutate({
      id: vehicle.id,
      data: { isActive: false }
    });
  };

  const handlePinSubmit = async (data: InsertPin) => {
    await createPinMutation.mutateAsync(data);
  };

  const handleResetPin = (pin: PinData) => {
    const newPin = prompt("Enter new PIN (4-6 digits):");
    if (newPin && /^\d{4,6}$/.test(newPin)) {
      updatePinMutation.mutate({
        id: pin.id,
        data: { pin: newPin }
      });
    } else if (newPin) {
      toast({
        title: "Invalid PIN",
        description: "PIN must be 4-6 digits",
        variant: "destructive",
      });
    }
  };

  const handleDeactivatePin = (pin: PinData) => {
    updatePinMutation.mutate({
      id: pin.id,
      data: { isActive: false }
    });
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
    setCurrentPage(1);
  };

  const handleExportHistory = async () => {
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      if (vehicleFilter && vehicleFilter !== "all") params.set("vehicle_id", vehicleFilter);

      const response = await fetch(`/api/export/history?${params.toString()}`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("auth_token")}`,
        },
      });

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `transport-history-${format(new Date(), "yyyy-MM-dd")}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Success",
        description: "History exported successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to export history",
        variant: "destructive",
      });
    }
  };

  const renderDashboard = () => (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Pending Status Card */}
        <Card className="shadow-sm border border-border" data-testid="pending-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Pending Loads</p>
                <p className="text-3xl font-bold text-destructive" data-testid="pending-count">
                  {pendingTickets.length}
                </p>
              </div>
              <div className="bg-destructive/10 p-3 rounded-lg">
                <Truck className="w-6 h-6 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Received Today Card */}
        <Card className="shadow-sm border border-border" data-testid="received-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Received Today</p>
                <p className="text-3xl font-bold text-success" data-testid="received-count">
                  {receivedTodayTickets.length}
                </p>
              </div>
              <div className="bg-success/10 p-3 rounded-lg">
                <CheckCircle className="w-6 h-6 text-success" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Current Activity */}
      <Card className="shadow-sm border border-border overflow-hidden">
        <CardHeader className="px-6 py-4 border-b border-border">
          <CardTitle className="text-lg font-medium text-foreground">Current Activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground">
                    Vehicle
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground">
                    Driver
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground">
                    Time
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border">
                {[...pendingTickets, ...receivedTodayTickets]
                  .sort((a, b) => new Date(b.loadedAt).getTime() - new Date(a.loadedAt).getTime())
                  .slice(0, 10)
                  .map((ticket) => (
                  <TableRow key={ticket.id} data-testid={`activity-row-${ticket.id}`}>
                    <TableCell className="px-6 py-4 text-sm font-medium text-foreground">
                      {ticket.vehicle.plate}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-foreground">
                      {ticket.vehicle.driverName}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Badge 
                        className={ticket.status === 'loaded' ? 'status-badge-loaded' : 'bg-success text-success-foreground'}
                      >
                        {ticket.status.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                      {format(new Date(ticket.loadedAt), "HH:mm")}
                    </TableCell>
                  </TableRow>
                ))}
                {[...pendingTickets, ...receivedTodayTickets].length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="px-6 py-8 text-center text-muted-foreground">
                      No recent activity
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </main>
  );

  const renderVehicles = () => (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-lg font-medium text-foreground mb-2">Vehicle Management</h2>
          <p className="text-muted-foreground">Manage vehicles and drivers</p>
        </div>
        <Button
          onClick={() => {
            setEditingVehicle(undefined);
            setVehicleFormOpen(true);
          }}
          className="bg-primary hover:bg-primary/90 text-primary-foreground"
          data-testid="add-vehicle-button"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Vehicle
        </Button>
      </div>

      <VehicleTable
        vehicles={vehicles}
        showActions={true}
        onEdit={handleEditVehicle}
        onDeactivate={handleDeactivateVehicle}
      />

      <VehicleForm
        open={vehicleFormOpen}
        onOpenChange={setVehicleFormOpen}
        onSubmit={handleVehicleSubmit}
        vehicle={editingVehicle}
        isLoading={createVehicleMutation.isPending || updateVehicleMutation.isPending}
      />
    </main>
  );

  const renderPins = () => (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-lg font-medium text-foreground mb-2">PIN Management</h2>
          <p className="text-muted-foreground">Manage user PIN codes and access</p>
        </div>
        <Button
          onClick={() => setPinFormOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground"
          data-testid="add-pin-button"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add PIN
        </Button>
      </div>

      <PinTable
        pins={pins}
        onReset={handleResetPin}
        onDeactivate={handleDeactivatePin}
        isLoading={updatePinMutation.isPending}
      />

      <PinForm
        open={pinFormOpen}
        onOpenChange={setPinFormOpen}
        onSubmit={handlePinSubmit}
        isLoading={createPinMutation.isPending}
      />
    </main>
  );

  const renderHistory = () => (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 space-y-4 lg:space-y-0">
        <div>
          <h2 className="text-lg font-medium text-foreground mb-2">Transport History</h2>
          <p className="text-muted-foreground">Complete history of all transport operations</p>
        </div>
        <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4 w-full lg:w-auto">
          {/* Date Range Filter */}
          <div className="flex space-x-2">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-sm"
              data-testid="date-from-filter"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-sm"
              data-testid="date-to-filter"
            />
          </div>
          {/* Vehicle Filter */}
          <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
            <SelectTrigger className="text-sm min-w-[140px]" data-testid="vehicle-filter">
              <SelectValue placeholder="All Vehicles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Vehicles</SelectItem>
              {vehicles.map((vehicle) => (
                <SelectItem key={vehicle.id} value={vehicle.id}>
                  {vehicle.plate}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* Export Button */}
          <Button
            onClick={handleExportHistory}
            variant="secondary"
            className="whitespace-nowrap"
            data-testid="export-history-button"
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* History Table */}
      <Card className="shadow-sm border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead 
                  className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider cursor-pointer hover:bg-muted/70"
                  onClick={() => handleSort("plate")}
                  data-testid="sort-plate"
                >
                  Plate <ChevronDown className="w-4 h-4 inline ml-1" />
                </TableHead>
                <TableHead className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  Driver
                </TableHead>
                <TableHead 
                  className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider cursor-pointer hover:bg-muted/70"
                  onClick={() => handleSort("loadedAt")}
                  data-testid="sort-loaded-at"
                >
                  Loaded At <ChevronDown className="w-4 h-4 inline ml-1" />
                </TableHead>
                <TableHead 
                  className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider cursor-pointer hover:bg-muted/70"
                  onClick={() => handleSort("receivedAt")}
                  data-testid="sort-received-at"
                >
                  Received At <ChevronDown className="w-4 h-4 inline ml-1" />
                </TableHead>
                <TableHead 
                  className="px-6 py-3 text-left text-sm font-medium text-muted-foreground uppercase tracking-wider cursor-pointer hover:bg-muted/70"
                  onClick={() => handleSort("duration")}
                  data-testid="sort-duration"
                >
                  Duration <ChevronDown className="w-4 h-4 inline ml-1" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border">
              {paginatedTickets.map((ticket) => {
                const duration = ticket.receivedAt 
                  ? Math.round((new Date(ticket.receivedAt).getTime() - new Date(ticket.loadedAt).getTime()) / (1000 * 60))
                  : null;
                
                return (
                  <TableRow key={ticket.id} className="hover:bg-muted/30" data-testid={`history-row-${ticket.id}`}>
                    <TableCell className="px-6 py-4 text-sm font-medium text-foreground">
                      {ticket.vehicle.plate}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-foreground">
                      {ticket.vehicle.driverName}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-foreground">
                      {format(new Date(ticket.loadedAt), "yyyy-MM-dd HH:mm")}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-foreground">
                      {ticket.receivedAt ? format(new Date(ticket.receivedAt), "yyyy-MM-dd HH:mm") : "-"}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-muted-foreground">
                      {duration !== null ? `${duration} min` : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
              {paginatedTickets.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                    No history records found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
              {Math.min(currentPage * itemsPerPage, sortedTickets.length)} of{" "}
              {sortedTickets.length} results
            </div>
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                data-testid="previous-page"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                data-testid="next-page"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </main>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header title="Observer Dashboard" />
      
      {/* Navigation Tabs */}
      <div className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8 overflow-x-auto">
            {([
              { key: "dashboard", label: "Dashboard" },
              { key: "vehicles", label: "Vehicles" },
              { key: "pins", label: "PIN Management" },
              { key: "history", label: "History" },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
                data-testid={`${key}-tab`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "dashboard" && renderDashboard()}
      {activeTab === "vehicles" && renderVehicles()}
      {activeTab === "pins" && renderPins()}
      {activeTab === "history" && renderHistory()}
    </div>
  );
}
