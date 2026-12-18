import { useState, useRef, useLayoutEffect, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Bot,
  Clock,
  Headset,
  Loader2,
  Lock,
  Reply,
  Smartphone,
  Send,
  RefreshCw,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/components/ui/button"
import { Label } from "@/shared/components/ui/label"
import { Switch } from "@/shared/components/ui/switch"
import { Textarea } from "@/shared/components/ui/textarea"
import { MessageBubble } from "../components/message-bubble"
import { useSaraChatMessages } from "../hooks/use-sara-chats"
import { saraChatsService } from "../services/sara-chats.service"
import type { SaraChatMessage } from "../types"

export function SaraChatDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [limit] = useState(50)
  const [draft, setDraft] = useState("")
  const [replyTarget, setReplyTarget] = useState<SaraChatMessage | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isTogglingMode, setIsTogglingMode] = useState(false)
  const [nowTs, setNowTs] = useState(() => Date.now())
  const scrollRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const prevScrollHeight = useRef<number>(0)
  const lastTypingSentRef = useRef<number>(0)
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const {
    data,
    messages,
    pagination,
    isLoading,
    isFetchingMore,
    error,
    typingState,
    refetch,
    loadMore,
    appendLocalMessage,
  } = useSaraChatMessages(id ?? "", { limit })

  const chat = data?.chat
  const isConfirmed = chat ? (chat.is_confirmed ?? Boolean(chat.member)) : true
  const memberName =
    [chat?.member?.name, chat?.member?.last_name].filter(Boolean).join(" ") ||
    chat?.contact_name ||
    chat?.platforms?.[0]?.platform_id ||
    "Sin nombre"
  const phone = chat?.member?.cell || chat?.platforms?.[0]?.platform_id || "—"
  const isHumanMode = chat?.handling_mode === "HUMAN"

  const requires24h = Boolean(chat?.requires_24h_window)
  const expiresMs = chat?.window_24h_expires_at
    ? new Date(chat.window_24h_expires_at).getTime()
    : null
  const remainingMs = expiresMs !== null ? expiresMs - nowTs : 0
  const isWindowActive = requires24h
    ? Boolean(chat?.window_24h_active && remainingMs > 0)
    : true
  const isWindowLocked = requires24h && !isWindowActive

  const remainingWindowLabel = (() => {
    if (!requires24h || !isWindowActive || remainingMs <= 0) return null
    const totalMinutes = Math.floor(remainingMs / 60_000)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`
  })()

  useEffect(() => {
    if (!requires24h) return
    const interval = setInterval(() => setNowTs(Date.now()), 30_000)
    return () => clearInterval(interval)
  }, [requires24h])

  const platformIcon = (platform: string) => {
    switch (platform) {
      case "whatsapp":
        return <Smartphone className="h-3.5 w-3.5" />
      case "telegram":
        return <Send className="h-3.5 w-3.5" />
      default:
        return null
    }
  }

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop === 0) {
      prevScrollHeight.current = e.currentTarget.scrollHeight
      loadMore()
    }
  }

  const lastMessageId = messages.length > 0 ? String(messages[messages.length - 1]?.id ?? "") : ""

  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container || isLoading) return

    if (pagination.page === 1) {
      container.scrollTop = container.scrollHeight
      const frame = requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
        bottomRef.current?.scrollIntoView({ behavior: "auto", block: "end" })
      })
      return () => cancelAnimationFrame(frame)
    } else if (prevScrollHeight.current > 0) {
      const diff = container.scrollHeight - prevScrollHeight.current
      container.scrollTop = diff
      prevScrollHeight.current = 0
    }
  }, [id, isLoading, messages.length, lastMessageId, pagination.page, typingState?.is_typing])

  const handleTakeover = async () => {
    if (!id) return
    try {
      setIsTogglingMode(true)
      await saraChatsService.takeoverChat(id)
      toast.success("Control humano activado (SARA pausada por 24h de inactividad)")
      await refetch()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo tomar control del chat")
    } finally {
      setIsTogglingMode(false)
    }
  }

  const handleRelease = async () => {
    if (!id) return
    try {
      setIsTogglingMode(true)
      await saraChatsService.releaseChat(id)
      toast.success("Control devuelto a SARA IA")
      await refetch()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo devolver el control a SARA")
    } finally {
      setIsTogglingMode(false)
    }
  }

  useEffect(() => {
    setReplyTarget(null)
  }, [id])

  useEffect(() => {
    return () => {
      if (typingIdleTimerRef.current) {
        clearTimeout(typingIdleTimerRef.current)
      }
    }
  }, [])

  const handleDraftChange = (nextValue: string) => {
    setDraft(nextValue)
    if (!id || !isHumanMode) return

    const now = Date.now()
    if (nextValue.trim().length > 0 && now - lastTypingSentRef.current > 8_000) {
      lastTypingSentRef.current = now
      void saraChatsService.notifyTyping(id, true).catch(() => {})
    }

    if (typingIdleTimerRef.current) {
      clearTimeout(typingIdleTimerRef.current)
    }
    typingIdleTimerRef.current = setTimeout(() => {
      void saraChatsService.notifyTyping(id, false).catch(() => {})
    }, 3500)
  }

  const handleSendMessage = async () => {
    if (!id || !draft.trim() || isSending) return
    const text = draft.trim()
    if (typingIdleTimerRef.current) {
      clearTimeout(typingIdleTimerRef.current)
    }
    try {
      setIsSending(true)
      const sent = await saraChatsService.sendMessage(
        id,
        text,
        replyTarget?.wa_message_id ?? undefined
      )
      appendLocalMessage(sent)
      setDraft("")
      setReplyTarget(null)
      lastTypingSentRef.current = 0
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo enviar el mensaje por WhatsApp")
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void handleSendMessage()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 border-b bg-card px-4 py-3 flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/admin/sara/chats")}
          className="shrink-0 md:hidden"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>

        {chat ? (
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="shrink-0 w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold text-sm shadow-sm">
              {(memberName[0] ?? "?").toUpperCase()}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-semibold text-sm truncate">{memberName}</h2>
                {!isConfirmed && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 bg-orange-500/15 text-orange-600 dark:text-orange-400">
                    Sin confirmar
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                <span>{phone}</span>
                {chat.platforms?.map((p) => (
                  <span
                    key={p.id}
                    className={cn(
                      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium",
                      p.platform === "whatsapp"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                    )}
                  >
                    {platformIcon(p.platform)}
                    {p.platform}
                  </span>
                ))}
                {requires24h && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium",
                      isWindowActive
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    )}
                    title={
                      isWindowActive
                        ? "Ventana de atención de 24 horas de Meta WhatsApp activa"
                        : "La ventana de 24 horas de Meta WhatsApp ha expirado"
                    }
                  >
                    {isWindowActive ? (
                      <>
                        <Clock className="h-3 w-3" />
                        Ventana 24h ({remainingWindowLabel})
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        Ventana 24h cerrada
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1">
            <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            <div className="h-3 w-48 bg-muted animate-pulse rounded mt-1" />
          </div>
        )}

        <div className="flex items-center gap-3 shrink-0">
          {chat && (
            <div
              className={cn(
                "flex items-center gap-2.5 px-3 py-1.5 rounded-full border transition-colors",
                isWindowLocked
                  ? "bg-muted/60 border-border text-muted-foreground opacity-70"
                  : isHumanMode
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                    : "bg-primary/5 border-primary/20 text-primary"
              )}
              title={
                isWindowLocked
                  ? "Ventana de 24 horas de WhatsApp cerrada. Espera un mensaje del contacto para habilitar el control humano."
                  : undefined
              }
            >
              <div className="flex items-center gap-1.5 text-xs font-medium">
                {isWindowLocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : isHumanMode ? (
                  <Headset className="h-3.5 w-3.5" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                <Label
                  htmlFor="human-takeover-switch"
                  className={cn(
                    "text-xs font-medium select-none",
                    isWindowLocked ? "cursor-not-allowed" : "cursor-pointer"
                  )}
                >
                  {isHumanMode ? "Control humano" : "SARA IA"}
                </Label>
              </div>
              {isTogglingMode ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Switch
                  id="human-takeover-switch"
                  checked={isHumanMode}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      void handleTakeover()
                    } else {
                      void handleRelease()
                    }
                  }}
                  disabled={isTogglingMode || (isWindowLocked && !isHumanMode)}
                  aria-label="Cambiar entre SARA IA y Control humano"
                />
              )}
            </div>
          )}

          <Button variant="outline" size="sm" onClick={refetch} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#efeae2] dark:bg-[#0b141a]"
      >
        {isFetchingMore && (
          <div className="py-2 flex justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "flex flex-col max-w-[70%]",
                  i % 2 === 0 ? "self-start" : "self-end"
                )}
              >
                <div
                  className={cn(
                    "rounded-2xl animate-pulse bg-muted/50",
                    i % 2 === 0 ? "w-64 h-16 rounded-tl-sm" : "w-48 h-12 rounded-tr-sm"
                  )}
                />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Bot className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">Error al cargar mensajes</h3>
            <p className="text-sm text-muted-foreground mt-1">{error}</p>
            <Button variant="outline" size="sm" onClick={refetch} className="mt-4">
              Reintentar
            </Button>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Bot className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold">Sin mensajes</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Este chat aún no tiene mensajes registrados en el historial.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg) => (
              <MessageBubble
                key={String(msg.id)}
                message={msg}
                canReply={isHumanMode && !isWindowLocked}
                onReply={(target) => setReplyTarget(target)}
              />
            ))}
            {typingState?.is_typing && (
              <div className="self-end flex items-center gap-2 rounded-2xl bg-card/90 border border-border/60 px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>{typingState.label}</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer para enviar mensajes */}
      {chat && (
        <div className="shrink-0 border-t bg-card p-3 space-y-1.5">
          {isWindowLocked ? (
            <div className="flex items-center gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                <strong>Ventana de 24 horas de WhatsApp Business cerrada.</strong> El interruptor y el envío libre
                permanecerán deshabilitados hasta que el contacto envíe un nuevo mensaje.
              </span>
            </div>
          ) : !isHumanMode ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <span>
                <strong>SARA IA</strong> está respondiendo automáticamente. Activa el interruptor de{" "}
                <strong>Control humano</strong> arriba si deseas responder manualmente.
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {replyTarget && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 border-l-2 border-primary px-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary flex items-center gap-1">
                      <Reply className="h-3 w-3" />
                      Respondiendo a{" "}
                      {replyTarget.sender_type === "USER"
                        ? memberName
                        : replyTarget.sender_type === "BOT"
                          ? "SARA IA"
                          : "Asesor"}
                    </p>
                    <p className="text-muted-foreground truncate">
                      {replyTarget.content ?? replyTarget.message?.content ?? ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={() => setReplyTarget(null)}
                    aria-label="Cancelar cita"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <Textarea
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    replyTarget
                      ? "Escribe tu respuesta citando el mensaje..."
                      : "Escribe una respuesta para enviar por WhatsApp..."
                  }
                  rows={1}
                  className="min-h-[42px] max-h-32 resize-none"
                  disabled={isSending || isWindowLocked}
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!draft.trim() || isSending || isWindowLocked}
                  className="shrink-0 gap-1.5 h-[42px]"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Enviar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
