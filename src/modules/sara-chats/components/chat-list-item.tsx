import { cn } from "@/shared/lib/utils"
import { Bot, Clock, Headset, Lock, MessageSquare, Smartphone, Send } from "lucide-react"
import type { SaraChat } from "../types"

interface ChatListItemProps {
  chat: SaraChat
  onClick?: () => void
  isActive?: boolean
}

function getRemainingWindowLabel(expiresAt?: string | null): string | null {
  if (!expiresAt) return null
  const diffMs = new Date(expiresAt).getTime() - Date.now()
  if (diffMs <= 0) return null
  const totalMinutes = Math.floor(diffMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${Math.max(1, minutes)}m`
}

export function ChatListItem({ chat, onClick, isActive }: ChatListItemProps) {
  const memberName =
    [chat.member?.name, chat.member?.last_name].filter(Boolean).join(" ") ||
    chat.contact_name ||
    chat.platforms?.[0]?.platform_id ||
    "Sin nombre"
  const phone = chat.member?.cell || chat.platforms?.[0]?.platform_id || "Sin teléfono"
  const lastPlatform = chat.last_platform || chat.platforms?.[0]?.platform || "—"
  const isHumanMode = chat.handling_mode === "HUMAN"
  const isConfirmed = chat.is_confirmed ?? Boolean(chat.member)
  const unreadCount = chat.unread_count ?? 0

  const requires24h = Boolean(chat.requires_24h_window)
  const remainingLabel = requires24h ? getRemainingWindowLabel(chat.window_24h_expires_at) : null
  const isWindowActive = requires24h
    ? Boolean(chat.window_24h_active && remainingLabel !== null)
    : true

  const lastMessage = chat.last_message_at
    ? new Date(chat.last_message_at).toLocaleDateString("es-CO", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Sin actividad"

  const statusColors: Record<string, string> = {
    VISITANTE: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    ASISTENTE: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    ACTIVO: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    INACTIVO: "bg-zinc-500/15 text-zinc-500 dark:text-zinc-400",
  }
  const statusLabel = isConfirmed ? (chat.member?.status ?? "—") : "Sin confirmar"
  const statusClass = isConfirmed
    ? (statusColors[chat.member?.status ?? ""] ?? statusColors.INACTIVO)
    : "bg-orange-500/15 text-orange-600 dark:text-orange-400"

  const platformIcon =
    lastPlatform === "whatsapp" ? (
      <Smartphone className="h-3.5 w-3.5" />
    ) : lastPlatform === "telegram" ? (
      <Send className="h-3.5 w-3.5" />
    ) : (
      <MessageSquare className="h-3.5 w-3.5" />
    )

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full text-left px-4 py-3.5 rounded-xl border transition-all duration-200",
        "hover:shadow-md hover:border-primary/30 hover:bg-accent/50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        "group cursor-pointer",
        isActive
          ? "border-primary/50 bg-primary/5 shadow-sm"
          : "border-border bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div
          className={cn(
            "relative shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shadow-sm",
            isConfirmed
              ? "bg-gradient-to-br from-violet-500 to-indigo-600"
              : "bg-gradient-to-br from-zinc-500 to-slate-600"
          )}
        >
          {(memberName[0] ?? "?").toUpperCase()}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          {/* Name + status + mode */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-sm text-foreground truncate">
                {memberName}
              </span>
              <span className={cn("text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0", statusClass)}>
                {statusLabel}
              </span>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0",
                isHumanMode
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-primary/10 text-primary"
              )}
              title={isHumanMode ? "En control humano" : "Atendido por SARA IA"}
            >
              {isHumanMode ? <Headset className="h-3 w-3" /> : <Bot className="h-3 w-3" />}
              {isHumanMode ? "Humano" : "SARA"}
            </span>
          </div>

          {/* Preview or phone */}
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {chat.last_message_preview || phone}
          </p>

          {/* Bottom row: platform + 24h window indicator (WhatsApp only) + date */}
          <div className="flex items-center justify-between gap-2 mt-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                {platformIcon}
                <span className="capitalize">{lastPlatform}</span>
              </div>

              {requires24h && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0",
                    isWindowActive
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  )}
                  title={
                    isWindowActive
                      ? `Ventana de 24h de WhatsApp activa (${remainingLabel} restantes)`
                      : "Ventana de 24h de WhatsApp cerrada. Esperando mensaje del contacto."
                  }
                >
                  {isWindowActive ? (
                    <>
                      <Clock className="h-2.5 w-2.5" />
                      {remainingLabel}
                    </>
                  ) : (
                    <>
                      <Lock className="h-2.5 w-2.5" />
                      24h cerrada
                    </>
                  )}
                </span>
              )}
            </div>
            <span className="text-[11px] text-muted-foreground shrink-0">{lastMessage}</span>
          </div>
        </div>
      </div>
    </button>
  )
}
