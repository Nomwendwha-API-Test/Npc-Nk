import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  getGetCommandBlocklistQueryKey,
  useAddCommandBlock,
  useGetCommandBlocklist,
  useRemoveCommandBlock,
} from "@workspace/api-client-react";
import type { CommandBlocklistEntry } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

interface CommandBlocklistProps {
  commandId: number;
  commandName: string;
}

export default function CommandBlocklist({ commandId, commandName }: CommandBlocklistProps) {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<CommandBlocklistEntry | null>(null);

  const { data: entries = [], isLoading, isError } = useGetCommandBlocklist(commandId);
  const safeEntries = Array.isArray(entries) ? entries : [];

  const addMutation = useAddCommandBlock({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCommandBlocklistQueryKey(commandId) });
        setUserId("");
        setReason("");
        toast.success("Bloqueio salvo ou atualizado para este comando.");
      },
      onError: (error) => toast.error(error.message),
    },
  });

  const removeMutation = useRemoveCommandBlock({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCommandBlocklistQueryKey(commandId) });
        setConfirmRemove(null);
        toast.success("Bloqueio removido deste comando.");
      },
      onError: (error) => toast.error(error.message),
    },
  });

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedId = userId.trim();
    const normalizedReason = reason.trim();

    if (!/^\d{17,20}$/.test(normalizedId)) {
      toast.error("ID do Discord inválido (deve ter 17–20 dígitos).");
      return;
    }
    if (!normalizedReason) {
      toast.error("Informe o motivo que será mostrado no Discord.");
      return;
    }

    addMutation.mutate({
      commandId,
      data: { userId: normalizedId, reason: normalizedReason },
    });
  }

  return (
    <section className="space-y-3 rounded-lg border border-red-500/25 bg-red-500/5 p-3">
      <div className="flex items-start gap-2">
        <Ban size={16} className="mt-0.5 shrink-0 text-red-400" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">Bloqueios de /{commandName || "comando"}</h3>
          <p className="text-xs text-muted-foreground">
            Afeta somente este comando e seus botões e menus. A pessoa verá o motivo publicamente ao tentar usá-los.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-xs text-red-300">
          {safeEntries.length}
        </span>
      </div>

      <form onSubmit={handleAdd} className="space-y-2">
        <div className="space-y-1">
          <Label htmlFor={`command-block-user-${commandId}`} className="text-xs">ID do Discord</Label>
          <Input
            id={`command-block-user-${commandId}`}
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            placeholder="ID numérico de 17–20 dígitos"
            inputMode="numeric"
            maxLength={20}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`command-block-reason-${commandId}`} className="text-xs">Motivo público</Label>
          <Input
            id={`command-block-reason-${commandId}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Esse motivo aparece quando tentar usar o comando"
            maxLength={500}
            required
          />
        </div>
        <Button type="submit" size="sm" variant="destructive" disabled={addMutation.isPending} className="gap-1.5">
          <Plus size={14} />
          {addMutation.isPending ? "Salvando..." : "Salvar bloqueio neste comando"}
        </Button>
        <p className="text-[11px] text-muted-foreground">
          Se o ID já estiver bloqueado neste comando, salvar atualiza o motivo.
        </p>
      </form>

      {isLoading && <p className="text-xs text-muted-foreground">Carregando bloqueios...</p>}
      {isError && (
        <Alert variant="destructive">
          <AlertDescription>Não foi possível carregar os bloqueios deste comando.</AlertDescription>
        </Alert>
      )}

      {!isLoading && !isError && safeEntries.length === 0 && (
        <p className="rounded-md border border-dashed border-border/70 py-3 text-center text-xs text-muted-foreground">
          Ninguém está bloqueado neste comando.
        </p>
      )}

      {safeEntries.length > 0 && (
        <ul className="max-h-44 space-y-2 overflow-y-auto pr-1">
          {safeEntries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-2 rounded-md border border-border/60 bg-background/50 p-2">
              <div className="min-w-0 flex-1">
                <p className="break-all font-mono text-xs">{entry.userId}</p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground">{entry.reason}</p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={`Remover bloqueio de ${entry.userId} neste comando`}
                onClick={() => setConfirmRemove(entry)}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={confirmRemove !== null} onOpenChange={(open) => !open && setConfirmRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover bloqueio deste comando?</AlertDialogTitle>
            <AlertDialogDescription>
              O ID {confirmRemove?.userId} poderá usar /{commandName} novamente. Isso não altera o acesso aos outros comandos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={removeMutation.isPending}
              onClick={() => {
                if (confirmRemove) {
                  removeMutation.mutate({ commandId, userId: confirmRemove.userId });
                }
              }}
            >
              Remover bloqueio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
