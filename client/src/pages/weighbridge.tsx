import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useWebSocket } from "@/hooks/use-websocket";
import { Badge } from "@/components/ui/badge";
import { ConfirmationModal } from "@/components/ui/confirmation-modal";
import Header from "@/components/layout/header";
import TicketCard from "@/components/tickets/ticket-card";
import TicketTable from "@/components/tickets/ticket-table";
import type { LoadTicketWithVehicle } from "@shared/schema";

export default function Weighbridge() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"pending" | "received">("pending");
  const [loadingTicketId, setLoadingTicketId] = useState<string | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [lastClickTime, setLastClickTime] = useState<number>(0);

  const { data: pendingTickets = [] } = useQuery<LoadTicketWithVehicle[]>({
    queryKey: ["/api/load-tickets", "pending"],
    staleTime: 30000,
  });

  const { data: receivedTickets = [] } = useQuery<LoadTicketWithVehicle[]>({
    queryKey: ["/api/load-tickets", "received-today"],
    staleTime: 30000,
  });

  // WebSocket for real-time updates
  useWebSocket();

  const receiveTicketMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      const response = await apiRequest("PATCH", `/api/load-tickets/${ticketId}/receive`);
      return response.json();
    },
    onMutate: async (ticketId) => {
      setLoadingTicketId(ticketId);
      
      // Optimistic update - move ticket from pending to received
      await queryClient.cancelQueries({ queryKey: ["/api/load-tickets"] });
      const previousPending = queryClient.getQueryData(["/api/load-tickets", "pending"]);
      const previousReceived = queryClient.getQueryData(["/api/load-tickets", "received-today"]);
      
      const ticketToMove = (previousPending as LoadTicketWithVehicle[])?.find(t => t.id === ticketId);
      if (ticketToMove) {
        queryClient.setQueryData(["/api/load-tickets", "pending"], (old: LoadTicketWithVehicle[] = []) => 
          old.filter(ticket => ticket.id !== ticketId)
        );
        queryClient.setQueryData(["/api/load-tickets", "received-today"], (old: LoadTicketWithVehicle[] = []) => 
          [{ ...ticketToMove, status: 'received' as const, receivedAt: new Date().toISOString() }, ...old]
        );
      }
      
      return { previousPending, previousReceived };
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Load received successfully",
      });
    },
    onError: (error: any, ticketId, context) => {
      // Rollback optimistic updates
      if (context?.previousPending) {
        queryClient.setQueryData(["/api/load-tickets", "pending"], context.previousPending);
      }
      if (context?.previousReceived) {
        queryClient.setQueryData(["/api/load-tickets", "received-today"], context.previousReceived);
      }
      toast({
        title: "Error",
        description: error.message || "Failed to receive load",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setLoadingTicketId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/load-tickets"] });
    },
  });

  const handleReceiveLoad = useCallback((ticketId: string) => {
    // Debounce protection - 500ms
    const now = Date.now();
    if (now - lastClickTime < 500) {
      return;
    }
    setLastClickTime(now);
    
    setSelectedTicketId(ticketId);
    setConfirmModalOpen(true);
  }, [lastClickTime]);

  const handleConfirmReceive = useCallback(() => {
    if (selectedTicketId) {
      receiveTicketMutation.mutate(selectedTicketId);
      setConfirmModalOpen(false);
      setSelectedTicketId(null);
    }
  }, [selectedTicketId, receiveTicketMutation]);

  const currentTickets = activeTab === "pending" ? pendingTickets : receivedTickets;

  return (
    <div className="min-h-screen bg-background">
      <Header title="Weighbridge Dashboard" />
      
      {/* Tabs */}
      <div className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8 overflow-x-auto">
            <button
              onClick={() => setActiveTab("pending")}
              className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                activeTab === "pending"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
              data-testid="pending-tab"
            >
              Pending
              <Badge className="bg-destructive text-destructive-foreground ml-2" data-testid="pending-count">
                {pendingTickets.length}
              </Badge>
            </button>
            <button
              onClick={() => setActiveTab("received")}
              className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                activeTab === "received"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
              data-testid="received-tab"
            >
              Received Today
              <Badge className="bg-muted text-muted-foreground ml-2" data-testid="received-count">
                {receivedTickets.length}
              </Badge>
            </button>
          </nav>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <h2 className="text-lg font-medium text-foreground mb-2">
            {activeTab === "pending" ? "Pending Loads" : "Received Today"}
          </h2>
          <p className="text-muted-foreground">
            {activeTab === "pending" 
              ? "Vehicles waiting to be weighed and received"
              : "Loads processed today"
            }
          </p>
        </div>

        {/* Mobile: Card Layout */}
        {isMobile ? (
          <div className="space-y-4" data-testid={`${activeTab}-mobile-view`}>
            {currentTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                onReceive={handleReceiveLoad}
                isLoading={loadingTicketId === ticket.id}
                showReceiveButton={activeTab === "pending"}
              />
            ))}
          </div>
        ) : (
          /* Desktop: Table Layout */
          <div data-testid={`${activeTab}-desktop-view`}>
            <TicketTable
              tickets={currentTickets}
              onReceive={handleReceiveLoad}
              isLoading={loadingTicketId !== null}
              showReceiveButton={activeTab === "pending"}
            />
          </div>
        )}

        {currentTickets.length === 0 && (
          <div className="text-center py-12" data-testid={`no-${activeTab}-tickets`}>
            <p className="text-muted-foreground">
              {activeTab === "pending" ? "No pending loads" : "No loads received today"}
            </p>
          </div>
        )}
      </main>
      
      {/* Confirmation Modal */}
      <ConfirmationModal
        open={confirmModalOpen}
        onOpenChange={setConfirmModalOpen}
        onConfirm={handleConfirmReceive}
        title="Подтвердите действие"
        description="Вы уверены?"
        confirmText="Подтвердить"
        cancelText="Отмена"
        isLoading={receiveTicketMutation.isPending}
      />
    </div>
  );
}
