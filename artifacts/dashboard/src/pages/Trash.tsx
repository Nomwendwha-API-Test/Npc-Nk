import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2, RotateCcw, Terminal, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const API = (path: string) => `/api/${path}`;

interface DeletedCommand {
  id: number;
  deleted_at: string;
  command_data: {
    name: string;
    description: string;
    replyType: string;
    replyText?: string;
    embedTitle?: string;
    cooldownSeconds: number;
    buttons: unknown[];
    selectMenus: unknown[];
  };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Trash() {
  const queryClient = useQueryClient();

  const { data: entries = [], isLoading } = useQuery<DeletedCommand[]>({
    queryKey: ["trash"],
    queryFn: async () => {
      const res = await fetch(API("bot/commands/trash"));
      if (!res.ok) throw new Error("Erro ao carregar lixeira");
      const data: unknown = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });
  const safeEntries = Array.isArray(entries) ? entries : [];

  const restoreMutation = useMutation({
    mutationFn: async (entry: DeletedCommand) => {
      const res = await fetch(API("bot/commands/restore"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId: entry.id, commandData: entry.command_data }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Erro ao restaurar");
      }
      return res.json();
    },
    onSuccess: (_, entry) => {
      queryClient.invalidateQueries({ queryKey: ["trash"] });
      queryClient.invalidateQueries({ queryKey: ["commands"] });
      toast.success(`/${entry.command_data.name} restaurado com sucesso.`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const purgeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(API(`bot/commands/trash/${id}`), { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao remover da lixeira");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trash"] });
      toast.success("Removido permanentemente da lixeira.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-zinc-500/10 border border-zinc-500/30 flex items-center justify-center">
          <Trash2 size={18} className="text-zinc-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lixeira</h1>
          <p className="text-muted-foreground text-sm">
            Comandos deletados — restaure ou remova permanentemente.
          </p>
        </div>
        {safeEntries.length > 0 && (
          <span className="ml-auto text-xs font-mono bg-zinc-500/10 border border-zinc-500/20 text-zinc-400 px-2.5 py-1 rounded-full">
            {safeEntries.length} {safeEntries.length === 1 ? "item" : "itens"}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-16 text-sm">Carregando...</div>
      ) : safeEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground gap-3">
          <Trash2 size={36} className="opacity-20" />
          <p className="text-sm">Lixeira vazia.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {safeEntries.map((entry) => {
            const cmd = entry.command_data;
            const buttons = Array.isArray(cmd.buttons) ? cmd.buttons : [];
            return (
              <div
                key={entry.id}
                className="flex items-center gap-4 px-4 py-3 rounded-lg border border-border bg-card"
              >
                <div className="w-8 h-8 rounded-full bg-zinc-500/10 border border-zinc-500/20 flex items-center justify-center shrink-0">
                  <Terminal size={14} className="text-zinc-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-foreground">/{cmd.name}</span>
                    <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-400">
                      {cmd.replyType === "embed" ? "Embed" : "Texto"}
                    </Badge>
                    {buttons.length > 0 && (
                      <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-400">
                        {buttons.length} botão{buttons.length > 1 ? "ões" : ""}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5 truncate">{cmd.description}</p>
                  <p className="text-xs text-muted-foreground/60 flex items-center gap-1 mt-0.5">
                    <Clock size={10} /> Deletado em {formatDate(entry.deleted_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                    onClick={() => restoreMutation.mutate(entry)}
                    disabled={restoreMutation.isPending}
                  >
                    <RotateCcw size={13} />
                    Restaurar
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                    onClick={() => purgeMutation.mutate(entry.id)}
                    disabled={purgeMutation.isPending}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
