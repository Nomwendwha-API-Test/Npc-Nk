import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, Trash2, Plus, UserCheck, StickyNote, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const API = (path: string) => `/api/${path}`;

interface WhitelistEntry {
  id: number;
  userId: string;
  note: string;
  createdAt: string;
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

export default function Whitelist() {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState("");
  const [note, setNote] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<WhitelistEntry | null>(null);

  const { data: entries = [], isLoading } = useQuery<WhitelistEntry[]>({
    queryKey: ["whitelist"],
    queryFn: async () => {
      const res = await fetch(API("bot/whitelist"));
      if (!res.ok) throw new Error("Erro ao carregar whitelist");
      const data: unknown = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });
  const safeEntries = Array.isArray(entries) ? entries : [];

  const addMutation = useMutation({
    mutationFn: async ({ userId, note }: { userId: string; note: string }) => {
      const res = await fetch(API("bot/whitelist"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, note }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Erro ao adicionar usuário");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whitelist"] });
      setUserId("");
      setNote("");
      toast.success("Usuário adicionado à whitelist.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: async (uid: string) => {
      const res = await fetch(API(`bot/whitelist/${uid}`), { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao remover da whitelist");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["whitelist"] });
      toast.success("Usuário removido da whitelist.");
      setConfirmRemove(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const id = userId.trim();
    if (!id) {
      toast.error("Informe o ID do usuário.");
      return;
    }
    if (!/^\d{17,20}$/.test(id)) {
      toast.error("ID do Discord inválido (deve ter 17–20 dígitos).");
      return;
    }
    addMutation.mutate({ userId: id, note: note.trim() });
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
          <ShieldCheck size={18} className="text-emerald-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Whitelist</h1>
          <p className="text-muted-foreground text-sm">
            Apenas usuários listados aqui podem usar os comandos do bot.
          </p>
        </div>
        <div className="ml-auto">
          {safeEntries.length > 0 && (
            <span className="text-xs font-mono bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full">
              {safeEntries.length} liberado{safeEntries.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {/* Info banner */}
      {safeEntries.length === 0 && !isLoading && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-amber-400 text-sm">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            A whitelist está <strong>vazia</strong> — enquanto isso, qualquer usuário pode usar o bot.
            Assim que você adicionar o primeiro ID, somente ele (e os demais que você cadastrar) poderão usar.
          </span>
        </div>
      )}

      {/* Add form */}
      <Card className="border-border bg-card">
        <CardContent className="pt-6">
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr_auto] gap-3 items-end">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <UserCheck size={13} className="text-muted-foreground" />
                  ID do usuário Discord
                </Label>
                <Input
                  placeholder="ex: 123456789012345678"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="font-mono text-sm"
                  maxLength={20}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <StickyNote size={13} className="text-muted-foreground" />
                  Observação <span className="text-muted-foreground/60 font-normal">(opcional)</span>
                </Label>
                <Input
                  placeholder="ex: Admin, beta tester..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={200}
                />
              </div>
              <Button
                type="submit"
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={addMutation.isPending}
              >
                <Plus size={15} />
                {addMutation.isPending ? "Adicionando..." : "Liberar"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* List */}
      {isLoading ? (
        <div className="text-center text-muted-foreground py-16 text-sm">Carregando...</div>
      ) : safeEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground gap-3">
          <ShieldCheck size={36} className="opacity-20" />
          <p className="text-sm">Nenhum usuário na whitelist ainda.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {safeEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center gap-4 px-4 py-3 rounded-lg border border-border bg-card hover:bg-card/80 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <ShieldCheck size={14} className="text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm font-semibold text-foreground">{entry.userId}</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</span>
                </div>
                {entry.note && (
                  <p className="text-sm text-muted-foreground mt-0.5 truncate">{entry.note}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-red-400 hover:bg-red-500/10 shrink-0"
                onClick={() => setConfirmRemove(entry)}
              >
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Confirm remove dialog */}
      <AlertDialog open={!!confirmRemove} onOpenChange={(open) => !open && setConfirmRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover da whitelist?</AlertDialogTitle>
            <AlertDialogDescription>
              O usuário <span className="font-mono font-semibold text-foreground">{confirmRemove?.userId}</span> perderá
              o acesso aos comandos do bot.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => confirmRemove && removeMutation.mutate(confirmRemove.userId)}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
