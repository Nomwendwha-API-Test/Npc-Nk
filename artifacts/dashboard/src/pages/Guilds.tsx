import { 
  useGetGuilds, 
  getGetGuildsQueryKey
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Server, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Guilds() {
  const { data: guilds, isLoading } = useGetGuilds({
    query: {
      queryKey: getGetGuildsQueryKey()
    }
  });

  const safeGuilds = Array.isArray(guilds) ? guilds : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Active Guilds</h1>
        <p className="text-muted-foreground">Servers where the bot is currently active.</p>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({length: 8}).map((_, i) => (
            <Card key={i} className="p-4 flex items-center gap-4 border-muted">
              <Skeleton className="w-12 h-12 rounded-full" />
              <div className="flex flex-col gap-2 flex-1">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      ) : safeGuilds.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {safeGuilds.map((guild) => (
            <Card key={guild.id} className="p-4 flex items-center gap-4 border-muted hover:bg-card/80 transition-colors bg-card/40">
              <Avatar className="w-12 h-12 border border-border bg-background">
                {guild.iconUrl ? (
                  <AvatarImage src={guild.iconUrl} alt={guild.name} />
                ) : null}
                <AvatarFallback className="font-semibold text-primary bg-primary/10">
                  {guild.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col flex-1 min-w-0">
                <h3 className="font-bold text-base truncate text-foreground">{guild.name}</h3>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Users size={14} />
                  <span>{guild.memberCount.toLocaleString()} members</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 flex flex-col items-center justify-center border-dashed text-muted-foreground">
          <Server size={48} className="mb-4 opacity-20" />
          <h3 className="text-lg font-medium mb-1">No Guilds Found</h3>
          <p className="text-sm">The bot has not joined any servers yet.</p>
        </Card>
      )}
    </div>
  );
}
