import { 
  useGetBotStatus, 
  getGetBotStatusQueryKey,
  useGetBotLogs,
  getGetBotLogsQueryKey,
  useStartBot,
  useStopBot
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Power, PowerOff, Activity, Users, Server, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

function formatUptime(seconds: number | null | undefined): string {
  if (!seconds) return "0s";
  const d = Math.floor(seconds / (3600*24));
  const h = Math.floor(seconds % (3600*24) / 3600);
  const m = Math.floor(seconds % 3600 / 60);
  
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function Dashboard() {
  const queryClient = useQueryClient();

  const { data: status, isLoading: statusLoading } = useGetBotStatus({
    query: {
      queryKey: getGetBotStatusQueryKey(),
      refetchInterval: 5000,
    }
  });

  const { data: logs, isLoading: logsLoading } = useGetBotLogs({
    query: {
      queryKey: getGetBotLogsQueryKey(),
      refetchInterval: 3000,
    }
  });

  const safeLogs = Array.isArray(logs) ? logs : [];

  const startMutation = useStartBot({
    mutation: {
      onSuccess: (res) => {
        if (res.success) {
          toast.success(res.message);
          queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetBotLogsQueryKey() });
        } else {
          toast.error(res.message);
        }
      },
      onError: () => toast.error("Failed to start bot")
    }
  });

  const stopMutation = useStopBot({
    mutation: {
      onSuccess: (res) => {
        if (res.success) {
          toast.success(res.message);
          queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetBotLogsQueryKey() });
        } else {
          toast.error(res.message);
        }
      },
      onError: () => toast.error("Failed to stop bot")
    }
  });

  const isOnline = status?.online ?? false;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Status Overview</h1>
          <p className="text-muted-foreground">Real-time metrics and system controls.</p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-card rounded-md border shadow-sm">
            <div className={cn("w-2.5 h-2.5 rounded-full", isOnline ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]")} />
            <span className="text-sm font-semibold uppercase tracking-wider">{isOnline ? "Online" : "Offline"}</span>
          </div>
          {isOnline ? (
            <Button 
              variant="destructive" 
              onClick={() => stopMutation.mutate()}
              disabled={stopMutation.isPending}
              className="gap-2 font-bold shadow-[0_0_15px_rgba(239,68,68,0.2)]"
            >
              <PowerOff size={16} /> Stop Bot
            </Button>
          ) : (
            <Button 
              onClick={() => startMutation.mutate()}
              disabled={startMutation.isPending || statusLoading}
              className="gap-2 font-bold bg-green-600 hover:bg-green-500 text-white shadow-[0_0_15px_rgba(34,197,94,0.3)]"
            >
              <Power size={16} /> Start Bot
            </Button>
          )}
        </div>
      </header>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex flex-col justify-center border-muted bg-card/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Server size={18} className="text-primary" />
            <span className="text-sm font-medium uppercase tracking-wider">Guilds</span>
          </div>
          {statusLoading ? <Skeleton className="h-8 w-16" /> : (
            <div className="text-3xl font-bold">{status?.guildCount || 0}</div>
          )}
        </Card>
        
        <Card className="p-5 flex flex-col justify-center border-muted bg-card/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Users size={18} className="text-primary" />
            <span className="text-sm font-medium uppercase tracking-wider">Users</span>
          </div>
          {statusLoading ? <Skeleton className="h-8 w-24" /> : (
            <div className="text-3xl font-bold">{status?.userCount?.toLocaleString() || 0}</div>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-center border-muted bg-card/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Activity size={18} className="text-primary" />
            <span className="text-sm font-medium uppercase tracking-wider">Ping</span>
          </div>
          {statusLoading ? <Skeleton className="h-8 w-20" /> : (
            <div className="text-3xl font-bold">
              {status?.ping ? `${status.ping}ms` : "---"}
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-center border-muted bg-card/50">
          <div className="flex items-center gap-3 text-muted-foreground mb-2">
            <Clock size={18} className="text-primary" />
            <span className="text-sm font-medium uppercase tracking-wider">Uptime</span>
          </div>
          {statusLoading ? <Skeleton className="h-8 w-24" /> : (
            <div className="text-3xl font-bold">{formatUptime(status?.uptime)}</div>
          )}
        </Card>
      </div>

      {/* Log Viewer */}
      <Card className="flex flex-col border-muted bg-[#0B0E14] overflow-hidden">
        <div className="px-4 py-3 border-b border-muted bg-card/50 flex justify-between items-center">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Terminal Output</h3>
          <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50" />
            <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50" />
          </div>
        </div>
        <div className="p-4 font-mono text-sm max-h-[500px] overflow-y-auto flex flex-col gap-1">
          {logsLoading ? (
             Array.from({length: 5}).map((_, i) => <Skeleton key={i} className="h-5 w-full bg-white/5" />)
          ) : safeLogs.length > 0 ? (
            safeLogs.map((log) => {
              let colorClass = "text-blue-400";
              if (log.level === "warn") colorClass = "text-yellow-400";
              if (log.level === "error") colorClass = "text-red-400";

              return (
                <div key={log.id} className="flex gap-3 hover:bg-white/5 px-2 py-1 rounded">
                  <span className="text-muted-foreground/50 shrink-0">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  <span className={cn("font-bold shrink-0 w-12", colorClass)}>[{log.level.toUpperCase()}]</span>
                  <span className="text-foreground/90 break-words flex-1">
                    {log.message}
                    {log.details && (
                      <span className="text-muted-foreground/70 ml-2 text-xs">{log.details}</span>
                    )}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="text-muted-foreground/50 italic py-4 text-center">No logs available.</div>
          )}
        </div>
      </Card>
    </div>
  );
}
