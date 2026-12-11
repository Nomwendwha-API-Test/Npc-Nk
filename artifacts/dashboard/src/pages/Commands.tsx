import { useState } from "react";
import {
  useGetCommands,
  getGetCommandsQueryKey,
  useRegisterCommands,
  useCreateCommand,
  useUpdateCommand,
  useDeleteCommand,
} from "@workspace/api-client-react";
import type {
  SlashCommand,
  CommandButton,
  CommandSelectMenu,
  CommandSelectOption,
  CommandSlashOption,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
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
import { Switch } from "@/components/ui/switch";
import {
  RefreshCcw,
  TerminalSquare,
  Plus,
  Pencil,
  Trash2,
  Clock,
  Image as ImageIcon,
  MessageSquare,
  Timer,
  ChevronDown,
  ChevronUp,
  MousePointerClick,
  X,
  Dices,
  List,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import CommandBlocklistSettings from "@/pages/CommandBlocklist";

// ── Types ────────────────────────────────────────────────────────────────────

type ReplyType = "text" | "embed";
type ButtonStyle = "primary" | "secondary" | "success" | "danger";

interface ButtonFormState {
  messageIndex: number; // 0=main, 1=msg2, 2=msg3
  sortOrder: number;
  label: string;
  style: ButtonStyle;
  replyType: ReplyType;
  replyText: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  ephemeral: boolean;
  cooldownSeconds: string;
}

interface SelectOptionFormState {
  sortOrder: number;
  label: string;
  description: string;
  emoji: string;
  replyType: ReplyType;
  replyText: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  ephemeral: boolean;
  cooldownSeconds: string;
}

interface SelectMenuFormState {
  messageIndex: number;
  placeholder: string;
  options: SelectOptionFormState[];
}

interface SlashChoiceFormState {
  sortOrder: number;
  name: string;
  value: string;
  replyType: ReplyType;
  replyText: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  ephemeral: boolean;
  cooldownSeconds: string;
  allowSequence: boolean;
  msg2: SeqMsgState;
  msg3: SeqMsgState;
  buttons: ButtonFormState[];
}

interface SlashOptionFormState {
  sortOrder: number;
  name: string;
  description: string;
  type: "string" | "user";
  required: boolean;
  replyType: ReplyType;
  replyText: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  ephemeral: boolean;
  cooldownSeconds: string;
  allowSequence: boolean;
  msg2: SeqMsgState;
  msg3: SeqMsgState;
  choices: SlashChoiceFormState[];
}

interface SeqMsgState {
  text: string;
  delaySeconds: string;
  replyType: ReplyType;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
}

interface FormState {
  name: string;
  description: string;
  prerequisiteCommandName: string;
  replyType: ReplyType;
  replyText: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  cooldownValue: string;
  cooldownUnit: "seconds" | "minutes" | "hours" | "days" | "years";
  msg2: SeqMsgState;
  msg3: SeqMsgState;
  buttons: ButtonFormState[];
  selectMenus: SelectMenuFormState[];
  options: SlashOptionFormState[];
  // Alternative text (probability-based, sequence-only)
  altText: string;
  altReplyType: ReplyType;
  altEmbedTitle: string;
  altEmbedDescription: string;
  altEmbedColor: string;
  altEmbedImageUrl: string;
  altEmbedThumbnailUrl: string;
  altProbability: string; // 0–100
}

const EMPTY_SEQ: SeqMsgState = {
  text: "",
  delaySeconds: "0",
  replyType: "text",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
};

const EMPTY_BUTTON = (messageIndex: number, sortOrder: number): ButtonFormState => ({
  messageIndex,
  sortOrder,
  label: "",
  style: "primary",
  replyType: "text",
  replyText: "",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
  ephemeral: true,
  cooldownSeconds: "0",
});

const EMPTY_SELECT_OPTION = (sortOrder: number): SelectOptionFormState => ({
  sortOrder,
  label: "",
  description: "",
  emoji: "",
  replyType: "text",
  replyText: "",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
  ephemeral: true,
  cooldownSeconds: "0",
});

const EMPTY_SELECT_MENU = (messageIndex: number): SelectMenuFormState => ({
  messageIndex,
  placeholder: "",
  options: [],
});

const EMPTY_SLASH_CHOICE = (sortOrder: number): SlashChoiceFormState => ({
  sortOrder,
  name: "",
  value: "",
  replyType: "text",
  replyText: "",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
  ephemeral: true,
  cooldownSeconds: "0",
  allowSequence: true,
  msg2: { ...EMPTY_SEQ },
  msg3: { ...EMPTY_SEQ },
  buttons: [],
});

const EMPTY_SLASH_OPTION = (sortOrder: number): SlashOptionFormState => ({
  sortOrder,
  name: "",
  description: "",
  type: "string",
  required: false,
  replyType: "text",
  replyText: "",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
  ephemeral: true,
  cooldownSeconds: "0",
  allowSequence: true,
  msg2: { ...EMPTY_SEQ },
  msg3: { ...EMPTY_SEQ },
  choices: [],
});

const EMPTY_FORM: FormState = {
  name: "",
  description: "",
  prerequisiteCommandName: "",
  replyType: "text",
  replyText: "",
  embedTitle: "",
  embedDescription: "",
  embedColor: "#5865F2",
  embedImageUrl: "",
  embedThumbnailUrl: "",
  cooldownValue: "0",
  cooldownUnit: "seconds",
  msg2: { ...EMPTY_SEQ },
  msg3: { ...EMPTY_SEQ },
  buttons: [],
  selectMenus: [],
  options: [],
  altText: "",
  altReplyType: "text",
  altEmbedTitle: "",
  altEmbedDescription: "",
  altEmbedColor: "#5865F2",
  altEmbedImageUrl: "",
  altEmbedThumbnailUrl: "",
  altProbability: "0",
};

const UNIT_SECONDS: Record<FormState["cooldownUnit"], number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
  years: 31536000,
};

function secondsToFormFields(totalSeconds: number): {
  cooldownValue: string;
  cooldownUnit: FormState["cooldownUnit"];
} {
  if (totalSeconds <= 0) return { cooldownValue: "0", cooldownUnit: "seconds" };
  const units: FormState["cooldownUnit"][] = ["years", "days", "hours", "minutes", "seconds"];
  for (const unit of units) {
    const size = UNIT_SECONDS[unit];
    if (totalSeconds % size === 0) {
      return { cooldownValue: String(totalSeconds / size), cooldownUnit: unit };
    }
  }
  return { cooldownValue: String(totalSeconds), cooldownUnit: "seconds" };
}

function formatCooldown(totalSeconds: number): string {
  if (totalSeconds <= 0) return "Sem cooldown";
  const { cooldownValue, cooldownUnit } = secondsToFormFields(totalSeconds);
  const labels: Record<FormState["cooldownUnit"], string> = {
    seconds: "s",
    minutes: "m",
    hours: "h",
    days: "d",
    years: "a",
  };
  return `${cooldownValue}${labels[cooldownUnit]}`;
}

function countSequentialMessages(cmd: SlashCommand): number {
  let count = 1;
  if (cmd.msg2Text) count++;
  if (cmd.msg3Text) count++;
  return count;
}

function hasConfiguredSequenceMessage(state: SeqMsgState): boolean {
  return Boolean(
    state.text.trim() ||
      state.replyType === "embed" &&
        (state.embedTitle.trim() ||
          state.embedDescription.trim() ||
          state.embedImageUrl.trim() ||
          state.embedThumbnailUrl.trim()),
  );
}

function sequencePayload(msg2: SeqMsgState, msg3: SeqMsgState) {
  return {
    msg2Text: msg2.text.trim(),
    msg2DelaySeconds: Math.max(0, Number(msg2.delaySeconds || "0")),
    msg2ReplyType: msg2.replyType,
    msg2EmbedTitle: msg2.embedTitle,
    msg2EmbedDescription: msg2.embedDescription,
    msg2EmbedColor: msg2.embedColor,
    msg2EmbedImageUrl: msg2.embedImageUrl,
    msg2EmbedThumbnailUrl: msg2.embedThumbnailUrl,
    msg3Text: msg3.text.trim(),
    msg3DelaySeconds: Math.max(0, Number(msg3.delaySeconds || "0")),
    msg3ReplyType: msg3.replyType,
    msg3EmbedTitle: msg3.embedTitle,
    msg3EmbedDescription: msg3.embedDescription,
    msg3EmbedColor: msg3.embedColor,
    msg3EmbedImageUrl: msg3.embedImageUrl,
    msg3EmbedThumbnailUrl: msg3.embedThumbnailUrl,
  };
}

// ── Sub-components ────────────────────────────────────────────────────────────

interface EmbedFieldsProps {
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  embedImageUrl: string;
  embedThumbnailUrl: string;
  onChange: (patch: Record<string, string>) => void;
}

function EmbedFields({ embedTitle, embedDescription, embedColor, embedImageUrl, embedThumbnailUrl, onChange }: EmbedFieldsProps) {
  return (
    <div className="space-y-2 rounded-lg border border-border/60 p-3 bg-background/40">
      <div className="space-y-1">
        <Label className="text-xs">Título do Embed</Label>
        <Input value={embedTitle} onChange={(e) => onChange({ embedTitle: e.target.value })} placeholder="Título..." />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Descrição do Embed</Label>
        <Textarea rows={2} value={embedDescription} onChange={(e) => onChange({ embedDescription: e.target.value })} placeholder="Descrição..." />
      </div>
      <div className="grid grid-cols-[72px_1fr] gap-2 items-end">
        <div className="space-y-1">
          <Label className="text-xs">Cor</Label>
          <Input type="color" className="h-9 p-1" value={embedColor} onChange={(e) => onChange({ embedColor: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">URL thumbnail</Label>
          <Input placeholder="https://..." value={embedThumbnailUrl} onChange={(e) => onChange({ embedThumbnailUrl: e.target.value })} />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">URL banner (imagem grande)</Label>
        <Input placeholder="https://..." value={embedImageUrl} onChange={(e) => onChange({ embedImageUrl: e.target.value })} />
      </div>
    </div>
  );
}

interface VariationSequenceFieldsProps {
  allowSequence: boolean;
  msg2: SeqMsgState;
  msg3: SeqMsgState;
  onAllowSequenceChange: (value: boolean) => void;
  onMsg2Change: (patch: Partial<SeqMsgState>) => void;
  onMsg3Change: (patch: Partial<SeqMsgState>) => void;
}

function VariationSequenceFields({
  allowSequence,
  msg2,
  msg3,
  onAllowSequenceChange,
  onMsg2Change,
  onMsg3Change,
}: VariationSequenceFieldsProps) {
  const msg3Enabled = allowSequence && hasConfiguredSequenceMessage(msg2);
  const renderMessage = (
    label: string,
    state: SeqMsgState,
    onChange: (patch: Partial<SeqMsgState>) => void,
    disabled: boolean,
  ) => (
    <div className={`space-y-2 rounded-md border border-border/50 p-2 ${disabled ? "opacity-45 pointer-events-none" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-[11px]">{label}</Label>
        <Select
          value={state.replyType}
          onValueChange={(value) => onChange({ replyType: value as ReplyType })}
          disabled={disabled}
        >
          <SelectTrigger className="h-7 w-[92px] text-[11px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="text">Texto</SelectItem>
            <SelectItem value="embed">Embed</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Textarea
        rows={2}
        className="text-xs"
        value={state.text}
        onChange={(event) => onChange({ text: event.target.value })}
        placeholder={state.replyType === "embed" ? "Texto acima do embed (opcional)" : "Mensagem da sequência (opcional)"}
        disabled={disabled}
      />
      {state.replyType === "embed" && (
        <EmbedFields
          embedTitle={state.embedTitle}
          embedDescription={state.embedDescription}
          embedColor={state.embedColor}
          embedImageUrl={state.embedImageUrl}
          embedThumbnailUrl={state.embedThumbnailUrl}
          onChange={(patch) => onChange(patch as Partial<SeqMsgState>)}
        />
      )}
      <div className="flex items-center gap-2">
        <Timer size={12} className="text-muted-foreground" />
        <Label className="text-[11px] text-muted-foreground">Atraso</Label>
        <Input
          type="number"
          min={0}
          max={840}
          className="h-7 w-20 text-xs"
          value={state.delaySeconds}
          onChange={(event) => onChange({ delaySeconds: event.target.value })}
          disabled={disabled}
        />
        <span className="text-[11px] text-muted-foreground">s</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-2 rounded-md border border-amber-500/25 bg-amber-500/5 p-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <Label className="text-[11px]">Permitir Sequência de mensagens</Label>
          <p className="text-[10px] text-muted-foreground">
            Se não houver sequência abaixo, usa a sequência normal do comando.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Switch checked={allowSequence} onCheckedChange={onAllowSequenceChange} />
          <span className="text-[11px] text-muted-foreground">{allowSequence ? "Sim" : "Não"}</span>
        </div>
      </div>
      {allowSequence && (
        <div className="space-y-2 pt-1">
          {renderMessage("Segunda mensagem da variação", msg2, onMsg2Change, false)}
          {renderMessage("Terceira mensagem da variação", msg3, onMsg3Change, !msg3Enabled)}
          {!msg3Enabled && (
            <p className="text-[10px] text-muted-foreground">
              Preencha a segunda mensagem para liberar a terceira.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const BUTTON_STYLE_COLORS: Record<ButtonStyle, string> = {
  primary: "bg-[#5865F2] hover:bg-[#4752c4] text-white",
  secondary: "bg-[#4e5058] hover:bg-[#43444b] text-white",
  success: "bg-[#248046] hover:bg-[#1a6038] text-white",
  danger: "bg-[#da373c] hover:bg-[#a12828] text-white",
};

const BUTTON_STYLE_LABELS: Record<ButtonStyle, string> = {
  primary: "Azul",
  secondary: "Cinza",
  success: "Verde",
  danger: "Vermelho",
};

interface ButtonBlockProps {
  btn: ButtonFormState;
  index: number;
  onChange: (patch: Partial<ButtonFormState>) => void;
  onRemove: () => void;
}

function ButtonBlock({ btn, index, onChange, onRemove }: ButtonBlockProps) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MousePointerClick size={13} className="text-primary" />
          <span className="text-xs font-semibold text-muted-foreground">Botão {index + 1}</span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive transition-colors"
        >
          <X size={14} />
        </button>
      </div>

      {/* Label + Style */}
      <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
        <div className="space-y-1">
          <Label className="text-xs">Texto do botão</Label>
          <Input
            value={btn.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder="ex: Mais info"
            maxLength={80}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Cor</Label>
          <Select value={btn.style} onValueChange={(v) => onChange({ style: v as ButtonStyle })}>
            <SelectTrigger className="h-9 w-[110px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["primary", "secondary", "success", "danger"] as ButtonStyle[]).map((s) => (
                <SelectItem key={s} value={s}>
                  <span className="flex items-center gap-2">
                    <span className={`inline-block w-3 h-3 rounded-sm ${BUTTON_STYLE_COLORS[s].split(" ")[0]}`} />
                    {BUTTON_STYLE_LABELS[s]}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Preview */}
      <div>
        <span
          className={`inline-flex items-center px-3 py-1 rounded text-xs font-semibold ${
            BUTTON_STYLE_COLORS[btn.style]
          }`}
        >
          {btn.label || "Botão"}
        </span>
      </div>

      {/* Reply type */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Tipo de resposta</Label>
          <Select value={btn.replyType} onValueChange={(v) => onChange({ replyType: v as ReplyType })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Texto</SelectItem>
              <SelectItem value="embed">Embed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 flex flex-col justify-end">
          <Label className="text-xs">Só visível para quem clicou</Label>
          <div className="flex items-center gap-2 h-8">
            <Switch
              checked={btn.ephemeral}
              onCheckedChange={(v) => onChange({ ephemeral: v })}
            />
            <span className="text-xs text-muted-foreground">{btn.ephemeral ? "Sim" : "Não"}</span>
          </div>
        </div>
      </div>

      {/* Cooldown */}
      <div className="space-y-1">
        <Label className="text-xs flex items-center gap-1.5">
          <Timer size={12} className="text-muted-foreground" />
          Cooldown do botão (segundos)
        </Label>
        <Input
          type="number"
          min={0}
          className="h-8 w-24 text-xs"
          value={btn.cooldownSeconds}
          onChange={(e) => onChange({ cooldownSeconds: e.target.value })}
        />
        <p className="text-[11px] text-muted-foreground/70">
          Tempo que a mesma pessoa precisa esperar para clicar de novo. 0 = sem cooldown.
        </p>
      </div>

      {/* Reply content */}
      <div className="space-y-1">
        <Label className="text-xs">
          {btn.replyType === "embed" ? "Texto acima do embed (opcional)" : "Resposta ao clicar"}
        </Label>
        <Textarea
          rows={2}
          value={btn.replyText}
          onChange={(e) => onChange({ replyText: e.target.value })}
          placeholder="Resposta ao clicar..."
        />
      </div>

      {/* Embed builder for button response */}
      {btn.replyType === "embed" && (
        <EmbedFields
          embedTitle={btn.embedTitle}
          embedDescription={btn.embedDescription}
          embedColor={btn.embedColor}
          embedImageUrl={btn.embedImageUrl}
          embedThumbnailUrl={btn.embedThumbnailUrl}
          onChange={(patch) => onChange(patch as Partial<ButtonFormState>)}
        />
      )}
    </div>
  );
}

interface ButtonsSectionProps {
  messageIndex: number;
  buttons: ButtonFormState[];
  onAdd: () => void;
  onChange: (idx: number, patch: Partial<ButtonFormState>) => void;
  onRemove: (idx: number) => void;
}

function ButtonsSection({ messageIndex, buttons, onAdd, onChange, onRemove }: ButtonsSectionProps) {
  const mine = buttons
    .map((btn, globalIdx) => ({ btn, globalIdx }))
    .filter(({ btn }) => btn.messageIndex === messageIndex);

  return (
    <div className="space-y-2">
      {mine.map(({ btn, globalIdx }, i) => (
        <ButtonBlock
          key={globalIdx}
          btn={btn}
          index={i}
          onChange={(patch) => onChange(globalIdx, patch)}
          onRemove={() => onRemove(globalIdx)}
        />
      ))}
      {mine.length < 4 && (
        <button
          type="button"
          onClick={onAdd}
          className="w-full flex items-center justify-center gap-2 h-8 rounded-md border border-dashed border-border/60 text-xs text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
        >
          <Plus size={12} />
          Adicionar botão
        </button>
      )}
    </div>
  );
}

// ── Select menu components ────────────────────────────────────────────────────

interface SelectOptionBlockProps {
  opt: SelectOptionFormState;
  index: number;
  onChange: (patch: Partial<SelectOptionFormState>) => void;
  onRemove: () => void;
}

function SelectOptionBlock({ opt, index, onChange, onRemove }: SelectOptionBlockProps) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <List size={13} className="text-primary" />
          <span className="text-xs font-semibold text-muted-foreground">Opção {index + 1}</span>
        </div>
        <button type="button" onClick={onRemove} className="text-muted-foreground hover:text-destructive transition-colors">
          <X size={14} />
        </button>
      </div>

      {/* Label + Emoji */}
      <div className="grid grid-cols-[1fr_120px] gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Título da opção *</Label>
          <Input
            value={opt.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder="ex: Tickets & Estrelas"
            maxLength={100}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Emoji (opcional)</Label>
          <Input
            value={opt.emoji}
            onChange={(e) => onChange({ emoji: e.target.value })}
            placeholder="ex: 🎫 ou :star:"
          />
        </div>
      </div>

      {/* Description */}
      <div className="space-y-1">
        <Label className="text-xs">Descrição (opcional, aparece abaixo do título)</Label>
        <Input
          value={opt.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="ex: Regulamento sobre o sistema de tickets..."
          maxLength={100}
        />
      </div>

      {/* Reply type + ephemeral */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Tipo de resposta</Label>
          <Select value={opt.replyType} onValueChange={(v) => onChange({ replyType: v as ReplyType })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Texto</SelectItem>
              <SelectItem value="embed">Embed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 flex flex-col justify-end">
          <Label className="text-xs">Só visível para quem selecionou</Label>
          <div className="flex items-center gap-2 h-8">
            <Switch checked={opt.ephemeral} onCheckedChange={(v) => onChange({ ephemeral: v })} />
            <span className="text-xs text-muted-foreground">{opt.ephemeral ? "Sim" : "Não"}</span>
          </div>
        </div>
      </div>

      {/* Cooldown */}
      <div className="space-y-1">
        <Label className="text-xs flex items-center gap-1.5">
          <Timer size={12} className="text-muted-foreground" />
          Cooldown da opção (segundos)
        </Label>
        <Input
          type="number"
          min={0}
          className="h-8 w-24 text-xs"
          value={opt.cooldownSeconds}
          onChange={(e) => onChange({ cooldownSeconds: e.target.value })}
        />
        <p className="text-[11px] text-muted-foreground/70">0 = sem cooldown</p>
      </div>

      {/* Reply content */}
      <div className="space-y-1">
        <Label className="text-xs">
          {opt.replyType === "embed" ? "Texto acima do embed (opcional)" : "Resposta ao selecionar"}
        </Label>
        <Textarea
          rows={2}
          value={opt.replyText}
          onChange={(e) => onChange({ replyText: e.target.value })}
          placeholder="Resposta ao selecionar..."
        />
      </div>

      {opt.replyType === "embed" && (
        <EmbedFields
          embedTitle={opt.embedTitle}
          embedDescription={opt.embedDescription}
          embedColor={opt.embedColor}
          embedImageUrl={opt.embedImageUrl}
          embedThumbnailUrl={opt.embedThumbnailUrl}
          onChange={(patch) => onChange(patch as Partial<SelectOptionFormState>)}
        />
      )}
    </div>
  );
}

interface SelectMenuSectionProps {
  messageIndex: number;
  menu: SelectMenuFormState | undefined;
  onAddMenu: () => void;
  onRemoveMenu: () => void;
  onChangePlaceholder: (placeholder: string) => void;
  onAddOption: () => void;
  onChangeOption: (optIdx: number, patch: Partial<SelectOptionFormState>) => void;
  onRemoveOption: (optIdx: number) => void;
}

function SelectMenuSection({
  menu,
  onAddMenu,
  onRemoveMenu,
  onChangePlaceholder,
  onAddOption,
  onChangeOption,
  onRemoveOption,
}: SelectMenuSectionProps) {
  if (!menu) {
    return (
      <button
        type="button"
        onClick={onAddMenu}
        className="w-full flex items-center justify-center gap-2 h-8 rounded-md border border-dashed border-border/60 text-xs text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
      >
        <Plus size={12} />
        Adicionar menu de seleção
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-primary/20 bg-background/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-primary/80 flex items-center gap-1.5">
          <List size={12} />
          Menu de seleção
        </span>
        <button type="button" onClick={onRemoveMenu} className="text-muted-foreground hover:text-destructive transition-colors text-xs flex items-center gap-1">
          <X size={12} /> Remover menu
        </button>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Placeholder (texto antes de selecionar)</Label>
        <Input
          value={menu.placeholder}
          onChange={(e) => onChangePlaceholder(e.target.value)}
          placeholder="ex: Escolha um regulamento..."
        />
      </div>

      {menu.options.map((opt, i) => (
        <SelectOptionBlock
          key={i}
          opt={opt}
          index={i}
          onChange={(patch) => onChangeOption(i, patch)}
          onRemove={() => onRemoveOption(i)}
        />
      ))}

      {menu.options.length < 25 && (
        <button
          type="button"
          onClick={onAddOption}
          className="w-full flex items-center justify-center gap-2 h-8 rounded-md border border-dashed border-border/60 text-xs text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
        >
          <Plus size={12} />
          Adicionar opção ({menu.options.length}/25)
        </button>
      )}
    </div>
  );
}

// ── Slash command option components ──────────────────────────────────────────

interface SlashOptionBlockProps {
  option: SlashOptionFormState;
  index: number;
  onChange: (patch: Partial<SlashOptionFormState>) => void;
  onAddChoice: () => void;
  onChangeChoice: (choiceIndex: number, patch: Partial<SlashChoiceFormState>) => void;
  onRemoveChoice: (choiceIndex: number) => void;
  onAddChoiceButton: (choiceIndex: number) => void;
  onChangeChoiceButton: (choiceIndex: number, buttonIndex: number, patch: Partial<ButtonFormState>) => void;
  onRemoveChoiceButton: (choiceIndex: number, buttonIndex: number) => void;
  onRemove: () => void;
}

function SlashOptionBlock({
  option,
  index,
  onChange,
  onAddChoice,
  onChangeChoice,
  onRemoveChoice,
  onAddChoiceButton,
  onChangeChoiceButton,
  onRemoveChoiceButton,
  onRemove,
}: SlashOptionBlockProps) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <List size={13} className="text-primary" />
          <span className="text-xs font-semibold text-muted-foreground">Opção {index + 1}</span>
        </div>
        <button type="button" onClick={onRemove} className="text-muted-foreground hover:text-destructive transition-colors">
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
        <div className="space-y-1">
          <Label className="text-xs">Nome da opção *</Label>
          <Input
            value={option.name}
            onChange={(e) => onChange({ name: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 32) })}
            placeholder="ex: modo"
            maxLength={32}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Tipo</Label>
          <Select
            value={option.type}
            onValueChange={(type) => onChange({
              type: type as SlashOptionFormState["type"],
              choices: type === "user" ? [] : option.choices,
            })}
          >
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="string">Texto</SelectItem>
              <SelectItem value="user">Membro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
        <div className="space-y-1">
          <Label className="text-xs">Descrição da opção *</Label>
          <Input
            value={option.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder={option.type === "user" ? "ex: Escolha o membro para moderar" : "ex: Define o modo de jogo da partida"}
            maxLength={100}
          />
        </div>
        <div className="flex items-center gap-2 h-9">
          <Switch checked={option.required} onCheckedChange={(required) => onChange({ required })} />
          <span className="text-xs text-muted-foreground">Obrigatória</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Resposta desta opção</Label>
          <Select
            value={option.replyType}
            onValueChange={(replyType) => onChange({ replyType: replyType as ReplyType })}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Texto</SelectItem>
              <SelectItem value="embed">Embed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 flex flex-col justify-end">
          <Label className="text-xs">Só visível para quem escolheu</Label>
          <div className="flex items-center gap-2 h-8">
            <Switch checked={option.ephemeral} onCheckedChange={(ephemeral) => onChange({ ephemeral })} />
            <span className="text-xs text-muted-foreground">{option.ephemeral ? "Sim" : "Não"}</span>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">
          {option.replyType === "embed" ? "Texto acima do embed (opcional)" : "Resposta ao escolher"}
        </Label>
        <Textarea
          rows={2}
          className="text-xs"
          value={option.replyText}
          onChange={(e) => onChange({ replyText: e.target.value })}
          placeholder={`Resposta ao escolher ${option.type === "user" ? "o membro" : "a opção"}...`}
        />
      </div>

      {option.replyType === "embed" && (
        <EmbedFields
          embedTitle={option.embedTitle}
          embedDescription={option.embedDescription}
          embedColor={option.embedColor}
          embedImageUrl={option.embedImageUrl}
          embedThumbnailUrl={option.embedThumbnailUrl}
          onChange={(patch) => onChange(patch as Partial<SlashOptionFormState>)}
        />
      )}

      <div className="space-y-1">
        <Label className="text-[11px] flex items-center gap-1.5">
          <Timer size={12} className="text-muted-foreground" />
          Cooldown da opção (segundos)
        </Label>
        <Input
          type="number"
          min={0}
          className="h-8 w-24 text-xs"
          value={option.cooldownSeconds}
          onChange={(e) => onChange({ cooldownSeconds: e.target.value })}
        />
        <p className="text-[11px] text-muted-foreground/70">0 = sem cooldown</p>
      </div>

      <VariationSequenceFields
        allowSequence={option.allowSequence}
        msg2={option.msg2}
        msg3={option.msg3}
        onAllowSequenceChange={(allowSequence) => onChange({ allowSequence })}
        onMsg2Change={(patch) => onChange({ msg2: { ...option.msg2, ...patch } })}
        onMsg3Change={(patch) => onChange({ msg3: { ...option.msg3, ...patch } })}
      />

      {option.type === "string" && <div className="space-y-2 rounded-md border border-border/50 bg-background/40 p-2">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs">Escolhas exibidas no Discord</Label>
            <p className="text-[11px] text-muted-foreground">O usuário seleciona uma antes de executar o comando.</p>
          </div>
          <span className="text-[11px] text-muted-foreground">{option.choices.length}/25</span>
        </div>

        {option.choices.map((choice, choiceIndex) => (
          <div key={choiceIndex} className="space-y-3 rounded-md border border-border/40 bg-background/30 p-2">
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
              <div className="space-y-1">
                <Label className="text-[11px]">Texto exibido</Label>
                <Input
                  className="h-8 text-xs"
                  value={choice.name}
                  onChange={(e) => onChangeChoice(choiceIndex, { name: e.target.value })}
                  placeholder="Anime (popular)"
                  maxLength={100}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Valor enviado</Label>
                <Input
                  className="h-8 text-xs"
                  value={choice.value}
                  onChange={(e) => onChangeChoice(choiceIndex, { value: e.target.value })}
                  placeholder="anime"
                  maxLength={100}
                />
              </div>
              <button type="button" onClick={() => onRemoveChoice(choiceIndex)} className="h-8 px-1 text-muted-foreground hover:text-destructive">
                <X size={13} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Resposta desta escolha</Label>
                <Select
                  value={choice.replyType}
                  onValueChange={(replyType) => onChangeChoice(choiceIndex, { replyType: replyType as ReplyType })}
                >
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Texto</SelectItem>
                    <SelectItem value="embed">Embed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Só visível para quem escolheu</Label>
                <div className="flex items-center gap-2 h-8">
                  <Switch checked={choice.ephemeral} onCheckedChange={(ephemeral) => onChangeChoice(choiceIndex, { ephemeral })} />
                  <span className="text-xs text-muted-foreground">{choice.ephemeral ? "Sim" : "Não"}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">
                {choice.replyType === "embed" ? "Texto acima do embed (opcional)" : "Resposta ao escolher"}
              </Label>
              <Textarea
                rows={2}
                className="text-xs"
                value={choice.replyText}
                onChange={(e) => onChangeChoice(choiceIndex, { replyText: e.target.value })}
                placeholder="Use {{nome_da_opcao}} para inserir o valor escolhido"
              />
            </div>

            {choice.replyType === "embed" && (
              <EmbedFields
                embedTitle={choice.embedTitle}
                embedDescription={choice.embedDescription}
                embedColor={choice.embedColor}
                embedImageUrl={choice.embedImageUrl}
                embedThumbnailUrl={choice.embedThumbnailUrl}
                onChange={(patch) => onChangeChoice(choiceIndex, patch as Partial<SlashChoiceFormState>)}
              />
            )}

             <VariationSequenceFields
               allowSequence={choice.allowSequence}
               msg2={choice.msg2}
               msg3={choice.msg3}
               onAllowSequenceChange={(allowSequence) => onChangeChoice(choiceIndex, { allowSequence })}
               onMsg2Change={(patch) => onChangeChoice(choiceIndex, { msg2: { ...choice.msg2, ...patch } })}
               onMsg3Change={(patch) => onChangeChoice(choiceIndex, { msg3: { ...choice.msg3, ...patch } })}
             />

            <div className="space-y-2 border-t border-border/40 pt-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px]">Botões desta resposta</Label>
                {choice.buttons.length < 4 && (
                  <button
                    type="button"
                    onClick={() => onAddChoiceButton(choiceIndex)}
                    className="text-[11px] text-primary hover:underline"
                  >
                    + Adicionar botão
                  </button>
                )}
              </div>
              {choice.buttons.map((button, buttonIndex) => (
                <ButtonBlock
                  key={buttonIndex}
                  btn={button}
                  index={buttonIndex}
                  onChange={(patch) => onChangeChoiceButton(choiceIndex, buttonIndex, patch)}
                  onRemove={() => onRemoveChoiceButton(choiceIndex, buttonIndex)}
                />
              ))}
            </div>
          </div>
        ))}

        {option.choices.length < 25 && (
          <button
            type="button"
            onClick={onAddChoice}
            className="w-full flex items-center justify-center gap-2 h-8 rounded-md border border-dashed border-border/60 text-xs text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
          >
            <Plus size={12} /> Adicionar escolha
          </button>
        )}
      </div>}
      {option.type === "user" && (
        <p className="rounded-md border border-sky-500/20 bg-sky-500/5 px-2 py-2 text-[11px] text-muted-foreground">
          O Discord exibirá um seletor nativo para escolher um membro/usuário, como no exemplo enviado.
          Nos textos da resposta: <code>{"{{" + option.name + "}}"}</code> = menção,{" "}
          <code>{"{{" + option.name + "_name}}"}</code> = nome e{" "}
          <code>{"{{" + option.name + "_id}}"}</code> = ID.
        </p>
      )}
    </div>
  );
}

interface SlashOptionsSectionProps {
  options: SlashOptionFormState[];
  onAdd: () => void;
  onChange: (index: number, patch: Partial<SlashOptionFormState>) => void;
  onAddChoice: (index: number) => void;
  onChangeChoice: (index: number, choiceIndex: number, patch: Partial<SlashChoiceFormState>) => void;
  onRemoveChoice: (index: number, choiceIndex: number) => void;
  onAddChoiceButton: (index: number, choiceIndex: number) => void;
  onChangeChoiceButton: (index: number, choiceIndex: number, buttonIndex: number, patch: Partial<ButtonFormState>) => void;
  onRemoveChoiceButton: (index: number, choiceIndex: number, buttonIndex: number) => void;
  onRemove: (index: number) => void;
}

function SlashOptionsSection({
  options,
  onAdd,
  onChange,
  onAddChoice,
  onChangeChoice,
  onRemoveChoice,
  onAddChoiceButton,
  onChangeChoiceButton,
  onRemoveChoiceButton,
  onRemove,
}: SlashOptionsSectionProps) {
  return (
    <div className="space-y-2 rounded-lg border border-primary/20 bg-background/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-sm font-semibold text-primary/90 flex items-center gap-1.5">
            <List size={14} /> Opções antes de executar
          </span>
          <p className="text-xs text-muted-foreground mt-1">
            O Discord mostra essas escolhas ao digitar o comando, como no exemplo enviado.
          </p>
        </div>
        <span className="text-xs text-muted-foreground">{options.length}/25</span>
      </div>

      {options.map((option, index) => (
        <SlashOptionBlock
          key={index}
          option={option}
          index={index}
          onChange={(patch) => onChange(index, patch)}
          onAddChoice={() => onAddChoice(index)}
          onChangeChoice={(choiceIndex, patch) => onChangeChoice(index, choiceIndex, patch)}
          onRemoveChoice={(choiceIndex) => onRemoveChoice(index, choiceIndex)}
          onAddChoiceButton={(choiceIndex) => onAddChoiceButton(index, choiceIndex)}
          onChangeChoiceButton={(choiceIndex, buttonIndex, patch) => onChangeChoiceButton(index, choiceIndex, buttonIndex, patch)}
          onRemoveChoiceButton={(choiceIndex, buttonIndex) => onRemoveChoiceButton(index, choiceIndex, buttonIndex)}
          onRemove={() => onRemove(index)}
        />
      ))}

      {options.length < 25 && (
        <button
          type="button"
          onClick={onAdd}
          className="w-full flex items-center justify-center gap-2 h-8 rounded-md border border-dashed border-border/60 text-xs text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
        >
          <Plus size={12} /> Adicionar opção do comando
        </button>
      )}
    </div>
  );
}

// ── Sequential message block ──────────────────────────────────────────────────

interface SeqMsgBlockProps {
  label: string;
  index: number;
  state: SeqMsgState;
  onChange: (next: Partial<SeqMsgState>) => void;
  disabled?: boolean;
  textPlaceholder?: string;
  messageIndex: number;
  buttons: ButtonFormState[];
  onAddButton: () => void;
  onChangeButton: (idx: number, patch: Partial<ButtonFormState>) => void;
  onRemoveButton: (idx: number) => void;
  selectMenu?: SelectMenuFormState;
  onAddSelectMenu: () => void;
  onRemoveSelectMenu: () => void;
  onChangePlaceholder: (p: string) => void;
  onAddSelectOption: () => void;
  onChangeSelectOption: (optIdx: number, patch: Partial<SelectOptionFormState>) => void;
  onRemoveSelectOption: (optIdx: number) => void;
}

function SeqMsgBlock({
  label,
  index,
  state,
  onChange,
  disabled,
  textPlaceholder,
  messageIndex,
  buttons,
  onAddButton,
  onChangeButton,
  onRemoveButton,
  selectMenu,
  onAddSelectMenu,
  onRemoveSelectMenu,
  onChangePlaceholder,
  onAddSelectOption,
  onChangeSelectOption,
  onRemoveSelectOption,
}: SeqMsgBlockProps) {
  return (
    <div
      className={`rounded-lg border p-3 space-y-3 transition-colors ${
        disabled
          ? "border-border/40 bg-muted/10 opacity-40 pointer-events-none"
          : "border-primary/30 bg-background/60"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/15 text-primary text-xs font-bold">
            {index}
          </div>
          <span className="text-sm font-medium">{label}</span>
        </div>
        <Select
          value={state.replyType}
          onValueChange={(v) => onChange({ replyType: v as ReplyType })}
          disabled={disabled}
        >
          <SelectTrigger className="h-7 w-[110px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="text">Texto</SelectItem>
            <SelectItem value="embed">Embed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">
          {state.replyType === "embed" ? "Texto acima do embed (opcional)" : "Conteúdo da mensagem"}
        </Label>
        <Textarea
          placeholder={textPlaceholder ?? "Conteúdo da mensagem..."}
          value={state.text}
          onChange={(e) => onChange({ text: e.target.value })}
          rows={2}
          disabled={disabled}
        />
      </div>

      {state.replyType === "embed" && !disabled && (
        <EmbedFields
          embedTitle={state.embedTitle}
          embedDescription={state.embedDescription}
          embedColor={state.embedColor}
          embedImageUrl={state.embedImageUrl}
          embedThumbnailUrl={state.embedThumbnailUrl}
          onChange={(patch) => onChange(patch as Partial<SeqMsgState>)}
        />
      )}

      {/* Delay */}
      <div className="flex items-center gap-2">
        <Timer size={13} className="text-muted-foreground shrink-0" />
        <Label className="text-xs text-muted-foreground shrink-0">Delay:</Label>
        <Input
          type="number"
          min={0}
          max={840}
          className="h-7 w-20 text-xs"
          value={state.delaySeconds}
          onChange={(e) => onChange({ delaySeconds: e.target.value })}
          disabled={disabled}
        />
        <span className="text-xs text-muted-foreground">s</span>
      </div>

      {/* Buttons for this message */}
      {!disabled && (
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5 text-muted-foreground">
            <MousePointerClick size={12} />
            Botões desta mensagem
          </Label>
          <ButtonsSection
            messageIndex={messageIndex}
            buttons={buttons}
            onAdd={onAddButton}
            onChange={onChangeButton}
            onRemove={onRemoveButton}
          />
        </div>
      )}

      {/* Select menu for this message */}
      {!disabled && (
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5 text-muted-foreground">
            <List size={12} />
            Menu de seleção desta mensagem
          </Label>
          <SelectMenuSection
            messageIndex={messageIndex}
            menu={selectMenu}
            onAddMenu={onAddSelectMenu}
            onRemoveMenu={onRemoveSelectMenu}
            onChangePlaceholder={onChangePlaceholder}
            onAddOption={onAddSelectOption}
            onChangeOption={onChangeSelectOption}
            onRemoveOption={onRemoveSelectOption}
          />
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Commands() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<SlashCommand | null>(null);
  const [showSeqSection, setShowSeqSection] = useState(false);

  // Guard against stale HMR state where msg2/msg3 may be undefined or flat
  const msg2: SeqMsgState =
    form.msg2 != null && typeof form.msg2 === "object" && "text" in form.msg2
      ? form.msg2
      : { ...EMPTY_SEQ };
  const msg3: SeqMsgState =
    form.msg3 != null && typeof form.msg3 === "object" && "text" in form.msg3
      ? form.msg3
      : { ...EMPTY_SEQ };

  const { data: commands, isLoading } = useGetCommands({
    query: { queryKey: getGetCommandsQueryKey() },
  });
  const safeCommands = Array.isArray(commands) ? commands : [];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetCommandsQueryKey() });

  const syncMutation = useRegisterCommands({
    mutation: {
      onSuccess: (res) => { if (res.success) { toast.success(res.message); invalidate(); } else toast.error(res.message); },
      onError: () => toast.error("Falha ao sincronizar comandos"),
    },
  });

  const createMutation = useCreateCommand({
    mutation: {
      onSuccess: () => { toast.success('Comando criado! Clique em "Sincronizar" para publicar.'); invalidate(); setDialogOpen(false); },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Falha ao criar comando"),
    },
  });

  const updateMutation = useUpdateCommand({
    mutation: {
      onSuccess: () => { toast.success('Comando atualizado! Clique em "Sincronizar" para publicar.'); invalidate(); setDialogOpen(false); },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Falha ao atualizar comando"),
    },
  });

  const deleteMutation = useDeleteCommand({
    mutation: {
      onSuccess: (res) => { if (res.success) { toast.success(res.message); invalidate(); } else toast.error(res.message); setDeleteTarget(null); },
      onError: () => { toast.error("Falha ao remover comando"); setDeleteTarget(null); },
    },
  });

  function openCreateDialog() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowSeqSection(false);
    setDialogOpen(true);
  }

  function openEditDialog(cmd: SlashCommand) {
    setEditingId(cmd.id);
    const { cooldownValue, cooldownUnit } = secondsToFormFields(cmd.cooldownSeconds);
    const hasSeq = !!(cmd.msg2Text || cmd.msg3Text);
    setShowSeqSection(hasSeq);

    const commandButtons = Array.isArray(cmd.buttons) ? cmd.buttons : [];
    const commandSelectMenus = Array.isArray(cmd.selectMenus) ? cmd.selectMenus : [];
    const commandOptions = Array.isArray(cmd.options) ? cmd.options : [];
    const existingButtons: ButtonFormState[] = commandButtons.map((btn: CommandButton) => ({
      messageIndex: btn.messageIndex,
      sortOrder: btn.sortOrder,
      label: btn.label,
      style: (btn.style as ButtonStyle) ?? "primary",
      replyType: (btn.replyType as ReplyType) ?? "text",
      replyText: btn.replyText ?? "",
      embedTitle: btn.embedTitle ?? "",
      embedDescription: btn.embedDescription ?? "",
      embedColor: btn.embedColor ?? "#5865F2",
      embedImageUrl: btn.embedImageUrl ?? "",
      embedThumbnailUrl: btn.embedThumbnailUrl ?? "",
      ephemeral: btn.ephemeral ?? true,
      cooldownSeconds: String(btn.cooldownSeconds ?? 0),
    }));

    const existingSelectMenus: SelectMenuFormState[] = commandSelectMenus.map((menu: CommandSelectMenu) => ({
      messageIndex: menu.messageIndex,
      placeholder: menu.placeholder ?? "",
      options: (Array.isArray(menu.options) ? menu.options : []).map((opt: CommandSelectOption) => ({
        sortOrder: opt.sortOrder,
        label: opt.label,
        description: opt.description ?? "",
        emoji: opt.emoji ?? "",
        replyType: (opt.replyType as ReplyType) ?? "text",
        replyText: opt.replyText ?? "",
        embedTitle: opt.embedTitle ?? "",
        embedDescription: opt.embedDescription ?? "",
        embedColor: opt.embedColor ?? "#5865F2",
        embedImageUrl: opt.embedImageUrl ?? "",
        embedThumbnailUrl: opt.embedThumbnailUrl ?? "",
        ephemeral: opt.ephemeral ?? true,
        cooldownSeconds: String(opt.cooldownSeconds ?? 0),
      })),
    }));

    const existingSlashOptions: SlashOptionFormState[] = commandOptions.map((option: CommandSlashOption) => ({
      sortOrder: option.sortOrder,
      name: option.name,
      description: option.description,
      type: option.type === "user" ? "user" : "string",
      required: option.required,
      replyType: (option.replyType as ReplyType) ?? "text",
      replyText: option.replyText ?? "",
      embedTitle: option.embedTitle ?? "",
      embedDescription: option.embedDescription ?? "",
      embedColor: option.embedColor ?? "#5865F2",
      embedImageUrl: option.embedImageUrl ?? "",
      embedThumbnailUrl: option.embedThumbnailUrl ?? "",
      ephemeral: option.ephemeral ?? true,
      cooldownSeconds: String(option.cooldownSeconds ?? 0),
      allowSequence: option.allowSequence ?? true,
      msg2: {
        text: option.msg2Text ?? "",
        delaySeconds: String(option.msg2DelaySeconds ?? 0),
        replyType: (option.msg2ReplyType as ReplyType) ?? "text",
        embedTitle: option.msg2EmbedTitle ?? "",
        embedDescription: option.msg2EmbedDescription ?? "",
        embedColor: option.msg2EmbedColor ?? "#5865F2",
        embedImageUrl: option.msg2EmbedImageUrl ?? "",
        embedThumbnailUrl: option.msg2EmbedThumbnailUrl ?? "",
      },
      msg3: {
        text: option.msg3Text ?? "",
        delaySeconds: String(option.msg3DelaySeconds ?? 0),
        replyType: (option.msg3ReplyType as ReplyType) ?? "text",
        embedTitle: option.msg3EmbedTitle ?? "",
        embedDescription: option.msg3EmbedDescription ?? "",
        embedColor: option.msg3EmbedColor ?? "#5865F2",
        embedImageUrl: option.msg3EmbedImageUrl ?? "",
        embedThumbnailUrl: option.msg3EmbedThumbnailUrl ?? "",
      },
      choices: (Array.isArray(option.choices) ? option.choices : []).map((choice) => ({
        sortOrder: choice.sortOrder,
        name: choice.name,
        value: choice.value,
        replyType: (choice.replyType as ReplyType) ?? "text",
        replyText: choice.replyText ?? "",
        embedTitle: choice.embedTitle ?? "",
        embedDescription: choice.embedDescription ?? "",
        embedColor: choice.embedColor ?? "#5865F2",
        embedImageUrl: choice.embedImageUrl ?? "",
        embedThumbnailUrl: choice.embedThumbnailUrl ?? "",
        ephemeral: choice.ephemeral ?? true,
        cooldownSeconds: String(choice.cooldownSeconds ?? 0),
        allowSequence: choice.allowSequence ?? true,
        msg2: {
          text: choice.msg2Text ?? "",
          delaySeconds: String(choice.msg2DelaySeconds ?? 0),
          replyType: (choice.msg2ReplyType as ReplyType) ?? "text",
          embedTitle: choice.msg2EmbedTitle ?? "",
          embedDescription: choice.msg2EmbedDescription ?? "",
          embedColor: choice.msg2EmbedColor ?? "#5865F2",
          embedImageUrl: choice.msg2EmbedImageUrl ?? "",
          embedThumbnailUrl: choice.msg2EmbedThumbnailUrl ?? "",
        },
        msg3: {
          text: choice.msg3Text ?? "",
          delaySeconds: String(choice.msg3DelaySeconds ?? 0),
          replyType: (choice.msg3ReplyType as ReplyType) ?? "text",
          embedTitle: choice.msg3EmbedTitle ?? "",
          embedDescription: choice.msg3EmbedDescription ?? "",
          embedColor: choice.msg3EmbedColor ?? "#5865F2",
          embedImageUrl: choice.msg3EmbedImageUrl ?? "",
          embedThumbnailUrl: choice.msg3EmbedThumbnailUrl ?? "",
        },
        buttons: (Array.isArray(choice.buttons) ? choice.buttons : []).map((button) => ({
          messageIndex: 0,
          sortOrder: button.sortOrder,
          label: button.label,
          style: (button.style as ButtonStyle) ?? "primary",
          replyType: (button.replyType as ReplyType) ?? "text",
          replyText: button.replyText ?? "",
          embedTitle: button.embedTitle ?? "",
          embedDescription: button.embedDescription ?? "",
          embedColor: button.embedColor ?? "#5865F2",
          embedImageUrl: button.embedImageUrl ?? "",
          embedThumbnailUrl: button.embedThumbnailUrl ?? "",
          ephemeral: button.ephemeral ?? true,
          cooldownSeconds: String(button.cooldownSeconds ?? 0),
        })),
      })),
    }));

    setForm({
      name: cmd.name,
      description: cmd.description,
      prerequisiteCommandName: cmd.prerequisiteCommandName ?? "",
      replyType: (cmd.replyType as ReplyType) ?? "text",
      replyText: cmd.replyText ?? "",
      embedTitle: cmd.embedTitle ?? "",
      embedDescription: cmd.embedDescription ?? "",
      embedColor: cmd.embedColor ?? "#5865F2",
      embedImageUrl: cmd.embedImageUrl ?? "",
      embedThumbnailUrl: cmd.embedThumbnailUrl ?? "",
      cooldownValue,
      cooldownUnit,
      msg2: {
        text: cmd.msg2Text ?? "",
        delaySeconds: String(cmd.msg2DelaySeconds ?? 0),
        replyType: ((cmd.msg2ReplyType as ReplyType) || "text"),
        embedTitle: cmd.msg2EmbedTitle ?? "",
        embedDescription: cmd.msg2EmbedDescription ?? "",
        embedColor: cmd.msg2EmbedColor ?? "#5865F2",
        embedImageUrl: cmd.msg2EmbedImageUrl ?? "",
        embedThumbnailUrl: cmd.msg2EmbedThumbnailUrl ?? "",
      },
      msg3: {
        text: cmd.msg3Text ?? "",
        delaySeconds: String(cmd.msg3DelaySeconds ?? 0),
        replyType: ((cmd.msg3ReplyType as ReplyType) || "text"),
        embedTitle: cmd.msg3EmbedTitle ?? "",
        embedDescription: cmd.msg3EmbedDescription ?? "",
        embedColor: cmd.msg3EmbedColor ?? "#5865F2",
        embedImageUrl: cmd.msg3EmbedImageUrl ?? "",
        embedThumbnailUrl: cmd.msg3EmbedThumbnailUrl ?? "",
      },
      buttons: existingButtons,
      selectMenus: existingSelectMenus,
      options: existingSlashOptions,
      altText: cmd.altText ?? "",
      altReplyType: ((cmd.altReplyType as ReplyType) || "text"),
      altEmbedTitle: cmd.altEmbedTitle ?? "",
      altEmbedDescription: cmd.altEmbedDescription ?? "",
      altEmbedColor: cmd.altEmbedColor ?? "#5865F2",
      altEmbedImageUrl: cmd.altEmbedImageUrl ?? "",
      altEmbedThumbnailUrl: cmd.altEmbedThumbnailUrl ?? "",
      altProbability: String(cmd.altProbability ?? 0),
    });
    setDialogOpen(true);
  }

  function patchMsg2(next: Partial<SeqMsgState>) {
    setForm((f) => {
      const base: SeqMsgState =
        f.msg2 != null && typeof f.msg2 === "object" && "text" in f.msg2 ? f.msg2 : { ...EMPTY_SEQ };
      return { ...f, msg2: { ...base, ...next } };
    });
  }
  function patchMsg3(next: Partial<SeqMsgState>) {
    setForm((f) => {
      const base: SeqMsgState =
        f.msg3 != null && typeof f.msg3 === "object" && "text" in f.msg3 ? f.msg3 : { ...EMPTY_SEQ };
      return { ...f, msg3: { ...base, ...next } };
    });
  }

  function addButton(messageIndex: number) {
    setForm((f) => {
      const mine = f.buttons.filter((b) => b.messageIndex === messageIndex);
      if (mine.length >= 4) return f;
      return { ...f, buttons: [...f.buttons, EMPTY_BUTTON(messageIndex, mine.length)] };
    });
  }

  function patchButton(idx: number, patch: Partial<ButtonFormState>) {
    setForm((f) => {
      const btns = [...f.buttons];
      btns[idx] = { ...btns[idx], ...patch };
      return { ...f, buttons: btns };
    });
  }

  function removeButton(idx: number) {
    setForm((f) => ({ ...f, buttons: f.buttons.filter((_, i) => i !== idx) }));
  }

  // ── Select menu handlers ──────────────────────────────────────────────────

  function addSelectMenu(messageIndex: number) {
    setForm((f) => {
      if (f.selectMenus.some((m) => m.messageIndex === messageIndex)) return f;
      return { ...f, selectMenus: [...f.selectMenus, EMPTY_SELECT_MENU(messageIndex)] };
    });
  }

  function removeSelectMenu(messageIndex: number) {
    setForm((f) => ({ ...f, selectMenus: f.selectMenus.filter((m) => m.messageIndex !== messageIndex) }));
  }

  function patchSelectMenuPlaceholder(messageIndex: number, placeholder: string) {
    setForm((f) => ({
      ...f,
      selectMenus: f.selectMenus.map((m) => m.messageIndex === messageIndex ? { ...m, placeholder } : m),
    }));
  }

  function addSelectOption(messageIndex: number) {
    setForm((f) => ({
      ...f,
      selectMenus: f.selectMenus.map((m) =>
        m.messageIndex === messageIndex && m.options.length < 25
          ? { ...m, options: [...m.options, EMPTY_SELECT_OPTION(m.options.length)] }
          : m
      ),
    }));
  }

  function patchSelectOption(messageIndex: number, optIdx: number, patch: Partial<SelectOptionFormState>) {
    setForm((f) => ({
      ...f,
      selectMenus: f.selectMenus.map((m) => {
        if (m.messageIndex !== messageIndex) return m;
        const options = [...m.options];
        options[optIdx] = { ...options[optIdx], ...patch };
        return { ...m, options };
      }),
    }));
  }

  function removeSelectOption(messageIndex: number, optIdx: number) {
    setForm((f) => ({
      ...f,
      selectMenus: f.selectMenus.map((m) =>
        m.messageIndex === messageIndex
          ? { ...m, options: m.options.filter((_, i) => i !== optIdx) }
          : m
      ),
    }));
  }

  // ── Slash command option handlers ─────────────────────────────────────────

  function addSlashOption() {
    setForm((f) => f.options.length < 25
      ? { ...f, options: [...f.options, EMPTY_SLASH_OPTION(f.options.length)] }
      : f);
  }

  function patchSlashOption(index: number, patch: Partial<SlashOptionFormState>) {
    setForm((f) => {
      const options = [...f.options];
      options[index] = { ...options[index], ...patch };
      return { ...f, options };
    });
  }

  function addSlashChoice(index: number) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) =>
        optionIndex === index && option.choices.length < 25
          ? { ...option, choices: [...option.choices, EMPTY_SLASH_CHOICE(option.choices.length)] }
          : option,
      ),
    }));
  }

  function addSlashChoiceButton(index: number, choiceIndex: number) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) => {
        if (optionIndex !== index) return option;
        const choices = [...option.choices];
        const choice = choices[choiceIndex];
        if (!choice || choice.buttons.length >= 4) return option;
        choices[choiceIndex] = {
          ...choice,
          buttons: [...choice.buttons, EMPTY_BUTTON(0, choice.buttons.length)],
        };
        return { ...option, choices };
      }),
    }));
  }

  function patchSlashChoice(index: number, choiceIndex: number, patch: Partial<SlashChoiceFormState>) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) => {
        if (optionIndex !== index) return option;
        const choices = [...option.choices];
        choices[choiceIndex] = { ...choices[choiceIndex], ...patch };
        return { ...option, choices };
      }),
    }));
  }

  function patchSlashChoiceButton(
    index: number,
    choiceIndex: number,
    buttonIndex: number,
    patch: Partial<ButtonFormState>,
  ) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) => {
        if (optionIndex !== index) return option;
        const choices = [...option.choices];
        const choice = choices[choiceIndex];
        if (!choice) return option;
        const buttons = [...choice.buttons];
        buttons[buttonIndex] = { ...buttons[buttonIndex], ...patch };
        choices[choiceIndex] = { ...choice, buttons };
        return { ...option, choices };
      }),
    }));
  }

  function removeSlashChoiceButton(index: number, choiceIndex: number, buttonIndex: number) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) => {
        if (optionIndex !== index) return option;
        const choices = [...option.choices];
        const choice = choices[choiceIndex];
        if (!choice) return option;
        choices[choiceIndex] = {
          ...choice,
          buttons: choice.buttons.filter((_, i) => i !== buttonIndex),
        };
        return { ...option, choices };
      }),
    }));
  }

  function removeSlashChoice(index: number, choiceIndex: number) {
    setForm((f) => ({
      ...f,
      options: f.options.map((option, optionIndex) =>
        optionIndex === index
          ? { ...option, choices: option.choices.filter((_, i) => i !== choiceIndex) }
          : option,
      ),
    }));
  }

  function removeSlashOption(index: number) {
    setForm((f) => ({ ...f, options: f.options.filter((_, i) => i !== index) }));
  }

  function handleSubmit() {
    if (!form.name.trim() || !form.description.trim()) {
      toast.error("Nome e descrição são obrigatórios.");
      return;
    }
    const cooldownSeconds = Math.max(0, Math.round(Number(form.cooldownValue || "0") * UNIT_SECONDS[form.cooldownUnit]));
    const isEmbed = form.replyType === "embed";
    const msg2Text = showSeqSection ? msg2.text.trim() : "";
    const msg3Text = showSeqSection && msg2Text ? msg3.text.trim() : "";

    const buttonsWithoutLabel = (form.buttons ?? []).filter((b) => b.label.trim().length === 0);
    if (buttonsWithoutLabel.length > 0) {
      toast.error(
        buttonsWithoutLabel.length === 1
          ? "Um botão está sem texto e não foi salvo. Preencha o rótulo dele."
          : `${buttonsWithoutLabel.length} botões estão sem texto e não foram salvos. Preencha o rótulo deles.`,
      );
      return;
    }

    const safeButtons = (form.buttons ?? [])
      .filter((b) => b.label.trim().length > 0)
      .map((b, i) => ({
        messageIndex: b.messageIndex,
        sortOrder: i,
        label: b.label.trim(),
        style: b.style,
        replyType: b.replyType,
        replyText: b.replyText,
        embedTitle: b.embedTitle,
        embedDescription: b.embedDescription,
        embedColor: b.embedColor,
        embedImageUrl: b.embedImageUrl,
        embedThumbnailUrl: b.embedThumbnailUrl,
        ephemeral: b.ephemeral,
        cooldownSeconds: Math.max(0, Number(b.cooldownSeconds || "0")),
      }));

    const safeSelectMenus = (form.selectMenus ?? [])
      .filter((m) => m.options.some((o) => o.label.trim().length > 0))
      .map((m) => ({
        messageIndex: m.messageIndex,
        placeholder: m.placeholder.trim() || undefined,
        options: m.options
          .filter((o) => o.label.trim().length > 0)
          .map((o, i) => ({
            sortOrder: i,
            label: o.label.trim(),
            description: o.description.trim() || undefined,
            emoji: o.emoji.trim() || undefined,
            replyType: o.replyType,
            replyText: o.replyText,
            embedTitle: o.embedTitle,
            embedDescription: o.embedDescription,
            embedColor: o.embedColor,
            embedImageUrl: o.embedImageUrl,
            embedThumbnailUrl: o.embedThumbnailUrl,
            ephemeral: o.ephemeral,
            cooldownSeconds: Math.max(0, Number(o.cooldownSeconds || "0")),
          })),
      }));

    const invalidSlashOptions = (form.options ?? []).filter(
      (option) =>
        !option.name.trim() ||
        !option.description.trim() ||
        (option.type === "string" && (
          option.choices.length === 0 ||
          option.choices.some((choice) => !choice.name.trim() || !choice.value.trim())
        )),
    );
    if (invalidSlashOptions.length > 0) {
      toast.error("Preencha nome, descrição e todas as escolhas de texto das opções antes de executar.");
      return;
    }

    const safeSlashOptions = (form.options ?? []).map((option, index) => ({
      sortOrder: index,
      name: option.name.trim(),
      description: option.description.trim(),
      type: option.type,
      required: option.required,
      replyType: option.replyType,
      replyText: option.replyText,
      embedTitle: option.embedTitle,
      embedDescription: option.embedDescription,
      embedColor: option.embedColor,
      embedImageUrl: option.embedImageUrl,
      embedThumbnailUrl: option.embedThumbnailUrl,
      ephemeral: option.ephemeral,
      cooldownSeconds: Math.max(0, Number(option.cooldownSeconds || "0")),
      allowSequence: option.allowSequence,
      ...sequencePayload(option.msg2, option.msg3),
      choices: option.type === "string" ? option.choices.map((choice, choiceIndex) => ({
        sortOrder: choiceIndex,
        name: choice.name.trim(),
        value: choice.value.trim(),
        replyType: choice.replyType,
        replyText: choice.replyText,
        embedTitle: choice.embedTitle,
        embedDescription: choice.embedDescription,
        embedColor: choice.embedColor,
        embedImageUrl: choice.embedImageUrl,
        embedThumbnailUrl: choice.embedThumbnailUrl,
        ephemeral: choice.ephemeral,
        cooldownSeconds: Math.max(0, Number(choice.cooldownSeconds || "0")),
        allowSequence: choice.allowSequence,
        ...sequencePayload(choice.msg2, choice.msg3),
        buttons: choice.buttons
          .filter((button) => button.label.trim())
          .slice(0, 4)
          .map((button, buttonIndex) => ({
            messageIndex: 0,
            sortOrder: buttonIndex,
            label: button.label.trim(),
            style: button.style,
            replyType: button.replyType,
            replyText: button.replyText,
            embedTitle: button.embedTitle,
            embedDescription: button.embedDescription,
            embedColor: button.embedColor,
            embedImageUrl: button.embedImageUrl,
            embedThumbnailUrl: button.embedThumbnailUrl,
            ephemeral: button.ephemeral,
            cooldownSeconds: Math.max(0, Number(button.cooldownSeconds || "0")),
          })),
      })) : [],
    }));

    // Alt text only applies when there's a sequence (msg2 active)
    const altProb = Math.min(100, Math.max(0, Math.round(Number(form.altProbability || "0"))));
    const altTextActive = showSeqSection && msg2Text.length > 0 && form.altText.trim().length > 0 && altProb > 0;
    const isAltEmbed = form.altReplyType === "embed";

    const payload = {
      name: form.name.trim().toLowerCase().replace(/\s+/g, "_"),
      description: form.description.trim(),
      prerequisiteCommandName: form.prerequisiteCommandName || undefined,
      replyType: form.replyType,
      replyText: form.replyText,
      embedTitle: isEmbed ? form.embedTitle : "",
      embedDescription: isEmbed ? form.embedDescription : "",
      embedColor: isEmbed ? form.embedColor : "",
      embedImageUrl: isEmbed ? form.embedImageUrl : "",
      embedThumbnailUrl: isEmbed ? form.embedThumbnailUrl : "",
      cooldownSeconds,
      msg2Text,
      msg2DelaySeconds: Math.max(0, Number(msg2.delaySeconds || "0")),
      msg2ReplyType: msg2.replyType,
      msg2EmbedTitle: msg2.embedTitle,
      msg2EmbedDescription: msg2.embedDescription,
      msg2EmbedColor: msg2.embedColor,
      msg2EmbedImageUrl: msg2.embedImageUrl,
      msg2EmbedThumbnailUrl: msg2.embedThumbnailUrl,
      msg3Text,
      msg3DelaySeconds: Math.max(0, Number(msg3.delaySeconds || "0")),
      msg3ReplyType: msg3.replyType,
      msg3EmbedTitle: msg3.embedTitle,
      msg3EmbedDescription: msg3.embedDescription,
      msg3EmbedColor: msg3.embedColor,
      msg3EmbedImageUrl: msg3.embedImageUrl,
      msg3EmbedThumbnailUrl: msg3.embedThumbnailUrl,
      altText: altTextActive ? form.altText.trim() : "",
      altReplyType: form.altReplyType,
      altEmbedTitle: isAltEmbed && altTextActive ? form.altEmbedTitle : "",
      altEmbedDescription: isAltEmbed && altTextActive ? form.altEmbedDescription : "",
      altEmbedColor: isAltEmbed && altTextActive ? form.altEmbedColor : "",
      altEmbedImageUrl: isAltEmbed && altTextActive ? form.altEmbedImageUrl : "",
      altEmbedThumbnailUrl: isAltEmbed && altTextActive ? form.altEmbedThumbnailUrl : "",
      altProbability: altTextActive ? altProb : 0,
      buttons: safeButtons,
      selectMenus: safeSelectMenus,
      options: safeSlashOptions,
    };

    if (editingId !== null) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      createMutation.mutate({ data: payload });
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const msg3Active = showSeqSection && msg2.text.trim().length > 0;
  const safeButtons: ButtonFormState[] = Array.isArray(form.buttons) ? form.buttons : [];
  const safeSelectMenus2: SelectMenuFormState[] = Array.isArray(form.selectMenus) ? form.selectMenus : [];
  const safeSlashOptions: SlashOptionFormState[] = Array.isArray(form.options) ? form.options : [];
  const getMenu = (messageIndex: number) => safeSelectMenus2.find((m) => m.messageIndex === messageIndex);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Slash Commands</h1>
          <p className="text-muted-foreground">Crie, edite e sincronize os comandos do bot com o Discord.</p>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 sm:mt-0">
          <Button variant="outline" onClick={openCreateDialog} className="gap-2 font-bold">
            <Plus size={16} /> Novo Comando
          </Button>
          <Button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || isLoading}
            className="gap-2 font-bold shadow-[0_0_15px_rgba(100,100,255,0.2)]"
          >
            <RefreshCcw size={16} className={syncMutation.isPending ? "animate-spin" : ""} />
            Sincronizar
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="p-5 border-muted">
              <Skeleton className="h-6 w-1/2 mb-2" />
              <Skeleton className="h-4 w-full mb-4" />
              <Skeleton className="h-6 w-full" />
            </Card>
          ))}
        </div>
      ) : safeCommands.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {safeCommands.map((cmd) => {
            const seqCount = countSequentialMessages(cmd);
            const commandButtons = Array.isArray(cmd.buttons) ? cmd.buttons : [];
            const commandSelectMenus = Array.isArray(cmd.selectMenus) ? cmd.selectMenus : [];
            const commandOptions = Array.isArray(cmd.options) ? cmd.options : [];
            const btnCount = commandButtons.length;
            return (
              <Card key={cmd.id} className="p-5 flex flex-col border-muted hover:border-primary/50 transition-colors bg-card/40">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <TerminalSquare size={18} className="text-primary" />
                    <h3 className="font-bold text-lg text-foreground">/{cmd.name}</h3>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEditDialog(cmd)}>
                      <Pencil size={14} />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(cmd)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
                <p className="text-muted-foreground text-sm mb-3">{cmd.description}</p>
                <div className="flex flex-wrap gap-2 mb-3">
                  <Badge variant="secondary" className="gap-1">
                    {cmd.replyType === "embed" ? <ImageIcon size={12} /> : <TerminalSquare size={12} />}
                    {cmd.replyType === "embed" ? "Embed" : "Texto"}
                  </Badge>
                  {seqCount > 1 && (
                    <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                      <MessageSquare size={12} />{seqCount} msgs
                    </Badge>
                  )}
                  {btnCount > 0 && (
                    <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-400">
                      <MousePointerClick size={12} />{btnCount} botão{btnCount > 1 ? "ões" : ""}
                    </Badge>
                  )}
                  {commandSelectMenus.length > 0 && (
                    <Badge variant="outline" className="gap-1 border-sky-500/40 text-sky-400">
                      <List size={12} />
                      {commandSelectMenus.reduce(
                        (acc, menu) => acc + (Array.isArray(menu.options) ? menu.options.length : 0),
                        0,
                      )} opções
                    </Badge>
                  )}
                  {commandOptions.length > 0 && (
                    <Badge variant="outline" className="gap-1 border-violet-500/40 text-violet-400">
                      <List size={12} />
                      {commandOptions.length} escolha{commandOptions.length > 1 ? "s" : ""} antes
                    </Badge>
                  )}
                  {(cmd.altProbability ?? 0) > 0 && (
                    <Badge variant="outline" className="gap-1 border-amber-500/40 text-amber-400">
                      <Dices size={12} />{cmd.altProbability}%
                    </Badge>
                  )}
                  <Badge variant={cmd.cooldownSeconds > 0 ? "default" : "secondary"} className="gap-1">
                    <Clock size={12} />{formatCooldown(cmd.cooldownSeconds)}
                  </Badge>
                </div>
                <div className="mt-auto border-t border-border pt-3 text-sm text-muted-foreground/80 font-mono truncate">
                  {cmd.replyType === "embed"
                    ? cmd.embedTitle || cmd.embedDescription || "(embed)"
                    : cmd.replyText || "(sem resposta)"}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-12 flex flex-col items-center justify-center border-dashed text-muted-foreground">
          <TerminalSquare size={48} className="mb-4 opacity-20" />
          <h3 className="text-lg font-medium mb-1">Nenhum comando encontrado</h3>
          <p className="text-sm mb-4">Crie um novo comando para começar.</p>
          <Button onClick={openCreateDialog} className="gap-2"><Plus size={16} />Novo Comando</Button>
        </Card>
      )}

      {/* ── Dialog criar/editar ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId !== null ? "Editar Comando" : "Novo Comando"}</DialogTitle>
            <DialogDescription>
              Depois de salvar, clique em "Sincronizar" para publicar no Discord.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Nome + tipo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="name">Nome (sem espaços)</Label>
                <Input id="name" placeholder="ex: rby" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="replyType">Tipo de Resposta</Label>
                <Select value={form.replyType} onValueChange={(v) => setForm({ ...form, replyType: v as ReplyType })}>
                  <SelectTrigger id="replyType"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Texto simples</SelectItem>
                    <SelectItem value="embed">Embed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Descrição */}
            <div className="space-y-1.5">
              <Label htmlFor="description">Descrição (aparece no Discord)</Label>
              <Input id="description" placeholder="ex: Permite você voltar apenas UMA vez." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>

            {editingId !== null ? (
              <CommandBlocklistSettings commandId={editingId} commandName={form.name} />
            ) : (
              <div className="rounded-lg border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                Para bloquear alguém só neste comando, salve-o primeiro e depois abra a edição para adicionar o ID e o motivo.
              </div>
            )}

            {/* Pré-requisito */}
            <div className="space-y-1.5 rounded-md border border-primary/20 bg-primary/5 p-3">
              <Label htmlFor="prerequisiteCommand">Comando necessário antes deste (opcional)</Label>
              <Select
                value={form.prerequisiteCommandName || "none"}
                onValueChange={(value) => setForm((f) => ({
                  ...f,
                  prerequisiteCommandName: value === "none" ? "" : value,
                }))}
              >
                <SelectTrigger id="prerequisiteCommand">
                  <SelectValue placeholder="Nenhum comando necessário" />
                </SelectTrigger>
                <SelectContent className="max-h-64 overflow-y-auto">
                  <SelectItem value="none">Nenhum comando necessário</SelectItem>
                  {(commands ?? [])
                    .filter((command) => command.name !== form.name.trim().toLowerCase().replace(/\s+/g, "_"))
                    .map((command) => (
                      <SelectItem key={command.id} value={command.name}>
                        /{command.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                O usuário precisa executar esse comando antes. A liberação dura 1 hora e depois exige executar novamente.
              </p>
            </div>

            {/* Primeira mensagem */}
            <div className="space-y-1.5">
              <Label htmlFor="replyText">
                {showSeqSection ? "Primeira mensagem" : "Texto da resposta"}{" "}
                {form.replyType === "embed" ? "(opcional, fica acima do embed)" : ""}
              </Label>
              <Textarea id="replyText" placeholder="ex: あなたは死から蘇った." value={form.replyText} onChange={(e) => setForm({ ...form, replyText: e.target.value })} rows={2} />
            </div>

            {/* Embed da 1ª mensagem */}
            {form.replyType === "embed" && (
              <EmbedFields
                embedTitle={form.embedTitle}
                embedDescription={form.embedDescription}
                embedColor={form.embedColor}
                embedImageUrl={form.embedImageUrl}
                embedThumbnailUrl={form.embedThumbnailUrl}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              />
            )}

            {/* Botões da 1ª mensagem */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-muted-foreground text-sm">
                <MousePointerClick size={14} className="text-primary" />
                Botões da resposta principal
              </Label>
              <ButtonsSection
                messageIndex={0}
                buttons={safeButtons}
                onAdd={() => addButton(0)}
                onChange={patchButton}
                onRemove={removeButton}
              />
            </div>

            {/* Menu de seleção da 1ª mensagem */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-muted-foreground text-sm">
                <List size={14} className="text-primary" />
                Menu de seleção da resposta principal
              </Label>
              <SelectMenuSection
                messageIndex={0}
                menu={getMenu(0)}
                onAddMenu={() => addSelectMenu(0)}
                onRemoveMenu={() => removeSelectMenu(0)}
                onChangePlaceholder={(p) => patchSelectMenuPlaceholder(0, p)}
                onAddOption={() => addSelectOption(0)}
                onChangeOption={(i, patch) => patchSelectOption(0, i, patch)}
                onRemoveOption={(i) => removeSelectOption(0, i)}
              />
            </div>

            {/* Opções nativas do slash command */}
            <SlashOptionsSection
              options={safeSlashOptions}
              onAdd={addSlashOption}
              onChange={patchSlashOption}
              onAddChoice={addSlashChoice}
              onChangeChoice={patchSlashChoice}
              onRemoveChoice={removeSlashChoice}
              onAddChoiceButton={addSlashChoiceButton}
              onChangeChoiceButton={patchSlashChoiceButton}
              onRemoveChoiceButton={removeSlashChoiceButton}
              onRemove={removeSlashOption}
            />
            {safeSlashOptions.length > 0 && (
              <p className="text-[11px] text-muted-foreground/80">
                Para usar a escolha na resposta, escreva o nome dela entre chaves, por exemplo:{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-foreground">{"{{modo}}"}</code>.
              </p>
            )}

            {/* Mensagens sequenciais */}
            <div className="rounded-lg border border-border/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSeqSection((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-sm font-medium"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare size={14} className="text-primary" />
                  <span>Mensagens sequenciais</span>
                  {showSeqSection && (msg2.text || msg3.text) && (
                    <Badge variant="outline" className="text-xs border-primary/40 text-primary">ativo</Badge>
                  )}
                </div>
                {showSeqSection ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
              </button>

              {showSeqSection && (
                <div className="p-3 space-y-3">
                  <p className="text-xs text-muted-foreground">
                    O bot envia estas mensagens em sequência após a primeira. Cada mensagem pode ter texto, embed e botões.
                  </p>

                  <SeqMsgBlock
                    label="Segunda mensagem"
                    index={2}
                    state={msg2}
                    onChange={patchMsg2}
                    textPlaceholder="ex: E assim começa sua jornada..."
                    messageIndex={1}
                    buttons={safeButtons}
                    onAddButton={() => addButton(1)}
                    onChangeButton={patchButton}
                    onRemoveButton={removeButton}
                    selectMenu={getMenu(1)}
                    onAddSelectMenu={() => addSelectMenu(1)}
                    onRemoveSelectMenu={() => removeSelectMenu(1)}
                    onChangePlaceholder={(p) => patchSelectMenuPlaceholder(1, p)}
                    onAddSelectOption={() => addSelectOption(1)}
                    onChangeSelectOption={(i, patch) => patchSelectOption(1, i, patch)}
                    onRemoveSelectOption={(i) => removeSelectOption(1, i)}
                  />

                  <SeqMsgBlock
                    label="Terceira mensagem"
                    index={3}
                    state={msg3}
                    onChange={patchMsg3}
                    disabled={!msg3Active}
                    textPlaceholder="ex: Bem-vindo de volta."
                    messageIndex={2}
                    buttons={safeButtons}
                    onAddButton={() => addButton(2)}
                    onChangeButton={patchButton}
                    onRemoveButton={removeButton}
                    selectMenu={getMenu(2)}
                    onAddSelectMenu={() => addSelectMenu(2)}
                    onRemoveSelectMenu={() => removeSelectMenu(2)}
                    onChangePlaceholder={(p) => patchSelectMenuPlaceholder(2, p)}
                    onAddSelectOption={() => addSelectOption(2)}
                    onChangeSelectOption={(i, patch) => patchSelectOption(2, i, patch)}
                    onRemoveSelectOption={(i) => removeSelectOption(2, i)}
                  />

                  {!msg3Active && (
                    <p className="text-xs text-muted-foreground/60 text-center">
                      Preencha a Segunda mensagem para desbloquear a Terceira.
                    </p>
                  )}

                  {/* ── Texto alternativo ── */}
                  <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <Dices size={14} className="text-amber-400" />
                      <span className="text-sm font-medium text-amber-300">Texto alternativo (NGC)</span>
                      <span className="text-xs text-muted-foreground/70 ml-auto">só funciona com sequência ativa</span>
                    </div>
                    <p className="text-xs text-muted-foreground/80">
                      Quando sorteado, este texto substitui a primeira mensagem e a terceira é suprimida. Probabilidade configurável de 0–100%.
                    </p>

                    {/* Probabilidade */}
                    <div className="flex items-center gap-3">
                      <Label className="text-xs shrink-0">Probabilidade (%)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="h-8 w-20 text-xs"
                        value={form.altProbability}
                        onChange={(e) => setForm((f) => ({ ...f, altProbability: e.target.value }))}
                        disabled={!msg2.text.trim()}
                      />
                      {Number(form.altProbability) > 0 && msg2.text.trim() && (
                        <span className="text-xs text-amber-400 font-semibold">{form.altProbability}% de chance</span>
                      )}
                    </div>

                    {/* Tipo + texto do alternativo */}
                    <div className={`space-y-2 transition-opacity ${!msg2.text.trim() || Number(form.altProbability) === 0 ? "opacity-40 pointer-events-none" : ""}`}>
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-xs">Tipo</Label>
                        <Select
                          value={form.altReplyType}
                          onValueChange={(v) => setForm((f) => ({ ...f, altReplyType: v as ReplyType }))}
                        >
                          <SelectTrigger className="h-7 w-[110px] text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="text">Texto</SelectItem>
                            <SelectItem value="embed">Embed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          {form.altReplyType === "embed" ? "Texto acima do embed (opcional)" : "Texto alternativo"}
                        </Label>
                        <Textarea
                          rows={2}
                          placeholder="Texto que aparece quando sorteado..."
                          value={form.altText}
                          onChange={(e) => setForm((f) => ({ ...f, altText: e.target.value }))}
                        />
                      </div>
                      {form.altReplyType === "embed" && (
                        <EmbedFields
                          embedTitle={form.altEmbedTitle}
                          embedDescription={form.altEmbedDescription}
                          embedColor={form.altEmbedColor}
                          embedImageUrl={form.altEmbedImageUrl}
                          embedThumbnailUrl={form.altEmbedThumbnailUrl}
                          onChange={(patch) => setForm((f) => ({
                            ...f,
                            altEmbedTitle: patch.embedTitle ?? f.altEmbedTitle,
                            altEmbedDescription: patch.embedDescription ?? f.altEmbedDescription,
                            altEmbedColor: patch.embedColor ?? f.altEmbedColor,
                            altEmbedImageUrl: patch.embedImageUrl ?? f.altEmbedImageUrl,
                            altEmbedThumbnailUrl: patch.embedThumbnailUrl ?? f.altEmbedThumbnailUrl,
                          }))}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Cooldown */}
            <div className="space-y-1.5">
              <Label>Cooldown</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={0}
                  className="w-24"
                  value={form.cooldownValue}
                  onChange={(e) => setForm({ ...form, cooldownValue: e.target.value })}
                />
                <Select value={form.cooldownUnit} onValueChange={(v) => setForm({ ...form, cooldownUnit: v as FormState["cooldownUnit"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seconds">Segundos</SelectItem>
                    <SelectItem value="minutes">Minutos</SelectItem>
                    <SelectItem value="hours">Horas</SelectItem>
                    <SelectItem value="days">Dias</SelectItem>
                    <SelectItem value="years">Anos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">Use 0 para sem cooldown. O cooldown é por usuário.</p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog deletar ── */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover comando /{deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita. Você precisará clicar em "Sincronizar" depois para remover do Discord também.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteMutation.mutate({ id: deleteTarget.id })}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
