import { useState, useRef, useLayoutEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Bot,
  Headset,
  Loader2,
  Smartphone,
  Send,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/components/ui/button"
import { Textarea } from "@/shared/components/ui/textarea"
import { MessageBubble } from "../components/message-bubble"
import { useSaraChatMessages } from "../hooks/use-sara-chats"
import { saraChatsService } from "../services/sara-chats.service"

export function SaraChatDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [limit] = useState(50)
  const [draft, setDraft] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [isTogglingMode, setIsTogglingMode] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevScrollHeight = useRef<number>(0)

  const {
    data,
    messages,
    pagination,
    isLoading,
    isFetchingMore,
    error,
    refetch,
    loadMore,
    appendLocalMessage,
  } = useSaraChatMessages(id ?? "", { limit })

  const chat = data?.chat
  const memberName =
    [chat?.member?.name, chat?.member?.last_name].filter(Boolean).join(" ") || "Sin nombre"
  const phone = chat?.member?.cell || "—"
  const isHumanMode = chat?.handling_mode === "HUMAN"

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

  useLayoutEffect(() => {
    if (!scrollRef.current) return

    if (pagination.page === 1) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    } else if (prevScrollHeight.current > 0) {
      const diff = scrollRef.current.scrollHeight - prevScrollHeight.current
      scrollRef.current.scrollTop = diff
      prevScrollHeight.current = 0
    }
  }, [messages.length, pagination.page])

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

  const handleSendMessage = async () => {
    if (!id || !draft.trim() || isSending) return
    const text = draft.trim()
    try {
      setIsSending(true)
      const sent = await saraChatsService.sendMessage(id, text)
      appendLocalMessage(sent)
      setDraft("")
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
              {(chat.member?.name?.[0] ?? "?").toUpperCase()}
            </div>

            <div className="min-w-0">
              <h2 className="font-semibold text-sm truncate">{memberName}</h2>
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
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1">
            <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            <div className="h-3 w-48 bg-muted animate-pulse rounded mt-1" />
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {chat && (
            <div
              className={cn(
                "flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full",
                isHumanMode
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-primary/10 text-primary"
              )}
            >
              {isHumanMode ? <Headset className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
              <span>
                {isHumanMode
                  ? `Control humano${chat.assigned_user?.email ? ` (${chat.assigned_user.email})` : ""}`
                  : "SARA IA activa"}
              </span>
            </div>
          )}

          {chat &&
            (isHumanMode ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRelease}
                disabled={isTogglingMode}
                className="gap-1.5"
              >
                {isTogglingMode ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
                Devolver a SARA
              </Button>
            ) : (
              <Button
                variant="default"
                size="sm"
                onClick={handleTakeover}
                disabled={isTogglingMode}
                className="gap-1.5"
              >
                {isTogglingMode ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Headset className="h-3.5 w-3.5" />
                )}
                Tomar control
              </Button>
            ))}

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
              <MessageBubble key={String(msg.id)} message={msg} />
            ))}
          </div>
        )}
      </div>

      {/* Composer para enviar mensajes por WhatsApp */}
      {chat && (
        <div className="shrink-0 border-t bg-card p-3 space-y-1.5">
          {!isHumanMode && (
            <p className="text-[11px] text-muted-foreground">
              SARA IA está respondiendo automáticamente. Al escribir y enviar un mensaje, tomarás control humano (con retorno automático a SARA tras 24h sin actividad humana).
            </p>
          )}
          <div className="flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isHumanMode
                  ? "Escribe una respuesta para enviar por WhatsApp..."
                  : "Escribe para tomar control y responder por WhatsApp..."
              }
              rows={1}
              className="min-h-[42px] max-h-32 resize-none"
              disabled={isSending}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!draft.trim() || isSending}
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
  )
}
