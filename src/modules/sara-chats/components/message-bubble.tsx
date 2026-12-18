import { cn } from "@/shared/lib/utils"
import { Bot, FileText, Headset, Reply, Wrench } from "lucide-react"
import type { SaraChatMessage } from "../types"

interface MessageBubbleProps {
  message: SaraChatMessage
  canReply?: boolean
  onReply?: (message: SaraChatMessage) => void
}

export function MessageBubble({ message, canReply, onReply }: MessageBubbleProps) {
  const legacyType = (message.message?.type as string) || ""
  const senderType =
    message.sender_type ||
    (legacyType === "human" ? "USER" : legacyType === "ai" || legacyType === "system" ? "BOT" : undefined)

  const isUser = senderType === "USER"
  const isAgent = senderType === "AGENT"
  const isBot = senderType === "BOT"

  const content = message.content ?? message.message?.content ?? ""
  const timestamp = message.created_at
    ? new Date(message.created_at).toLocaleString("es-CO", {
        day: "2-digit",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : null

  const source = message.message?.additional_kwargs?.source as string | undefined

  // Detectar si es una acción o resultado de herramienta (LangChain / Agente en historial legacy)
  const isToolAction = content.startsWith("Calling ") && content.includes(" with input:")
  const isToolResult =
    legacyType === "tool" ||
    legacyType === "function" ||
    (content.startsWith("[{") && content.includes('"status"'))

  if (isToolAction || isToolResult) {
    let summary = isToolResult ? "Resultado de herramienta" : "Llamada a herramienta"
    let parsedContent = content

    if (isToolAction) {
      const parts = content.split(" with input:\n")
      if (parts.length > 1) {
        summary = `Sara usó la herramienta: ${parts[0].replace("Calling ", "").trim()}`
        parsedContent = parts[1]
      }
    }

    return (
      <div className="flex justify-center my-1 w-full">
        <details className="max-w-[90%] md:max-w-[70%] text-xs bg-card/60 text-muted-foreground border border-border/50 shadow-sm rounded-xl px-3 py-2 cursor-pointer group">
          <summary className="font-medium select-none flex items-center gap-2 outline-none">
            <Wrench className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{summary}</span>
            {timestamp && <span className="ml-2 shrink-0 text-[10px] opacity-70">{timestamp}</span>}
          </summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words bg-background p-2 rounded text-[10px] border font-mono">
            {parsedContent}
          </pre>
        </details>
      </div>
    )
  }

  const replyTo = message.metadata?.reply_to
  const reactions = Array.isArray(message.metadata?.reactions)
    ? message.metadata.reactions.filter((r) => Boolean(r?.emoji))
    : []

  return (
    <div
      className={cn(
        "group flex flex-col max-w-[85%] md:max-w-[70%]",
        isUser ? "self-start" : "self-end"
      )}
    >
      {/* Etiqueta de remitente para mensajes salientes (SARA vs Asesor humano) */}
      {!isUser && (
        <span className="text-[10px] font-medium text-muted-foreground mb-0.5 self-end inline-flex items-center gap-1 px-1">
          {isAgent ? (
            <>
              <Headset className="h-3 w-3 text-amber-600" />
              {message.sent_by_user?.email || "Asesor humano"}
            </>
          ) : (
            <>
              <Bot className="h-3 w-3 text-primary" />
              SARA IA
            </>
          )}
        </span>
      )}

      {/* Bubble + botón de responder */}
      <div className={cn("flex items-center gap-1.5", isUser ? "flex-row" : "flex-row-reverse")}>
        <div
          className={cn(
            "relative px-3.5 py-2 text-[14.5px] leading-relaxed shadow-sm flex flex-col gap-1.5",
            isUser
              ? "bg-card text-foreground rounded-2xl rounded-tl-sm border border-border/50"
              : isAgent
                ? "bg-emerald-600 text-white rounded-2xl rounded-tr-sm"
                : "bg-primary text-primary-foreground rounded-2xl rounded-tr-sm"
          )}
        >
          {/* Mensaje citado (reply_to) */}
          {replyTo && (
            <div
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs border-l-2",
                isUser
                  ? "bg-muted/60 border-primary text-muted-foreground"
                  : "bg-black/15 border-white/70 text-white/90"
              )}
            >
              <p className="font-semibold text-[11px]">
                {replyTo.sender_type === "BOT"
                  ? "SARA IA"
                  : replyTo.sender_type === "AGENT"
                    ? "Asesor"
                    : "Usuario"}
              </p>
              <p className="line-clamp-2 opacity-90">{replyTo.content}</p>
            </div>
          )}
        {/* Vista previa multimedia si existe media_url */}
        {message.media_url && (message.message_type === "image" || message.message_type === "sticker") && (
          <a href={message.media_url} target="_blank" rel="noreferrer" className="block">
            <img
              src={message.media_url}
              alt={message.message_type === "sticker" ? "Sticker" : "Imagen"}
              className={cn(
                "rounded-xl object-contain bg-muted/20",
                message.message_type === "sticker" ? "max-h-36 max-w-36" : "max-h-72 w-auto"
              )}
              loading="lazy"
            />
          </a>
        )}

        {message.media_url && (message.message_type === "audio" || message.message_type === "voice") && (
          <audio controls src={message.media_url} className="max-w-full h-9" />
        )}

        {message.media_url && message.message_type === "video" && (
          <video
            controls
            src={message.media_url}
            className="rounded-xl max-h-72 max-w-full bg-black"
          />
        )}

        {message.media_url && message.message_type === "document" && (
          <a
            href={message.media_url}
            target="_blank"
            rel="noreferrer"
            className={cn(
              "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium border transition-colors",
              isUser
                ? "bg-muted/50 border-border hover:bg-muted text-foreground"
                : "bg-white/10 border-white/20 hover:bg-white/20 text-white"
            )}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span className="truncate underline">Ver / descargar documento</span>
          </a>
        )}

        {content && <p className="whitespace-pre-wrap break-words">{content}</p>}

        <div
          className={cn(
            "flex items-center gap-1.5 text-[10px] mt-1 self-end shrink-0",
            isUser
              ? "text-muted-foreground"
              : isAgent
                ? "text-emerald-100"
                : isBot
                  ? "text-primary-foreground/80"
                  : "text-muted-foreground"
          )}
        >
          {source && source !== "user" && (
            <span className="capitalize opacity-80">{source.replace(/_/g, " ")}</span>
          )}
          {timestamp && <span>{timestamp}</span>}
        </div>
        </div>

        {canReply && message.wa_message_id && onReply && (
          <button
            type="button"
            onClick={() => onReply(message)}
            title="Responder citando este mensaje"
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 rounded-full hover:bg-background/80 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          >
            <Reply className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Reacciones con emoji */}
      {reactions.length > 0 && (
        <div
          className={cn(
            "flex items-center gap-1 -mt-1.5 z-10 px-1",
            isUser ? "self-start" : "self-end"
          )}
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-card border border-border shadow-sm px-2 py-0.5 text-xs">
            {reactions.map((r, idx) => (
              <span
                key={`${r.actor}-${idx}`}
                title={r.actor === "BOT" ? "Reacción de SARA IA" : "Reacción del usuario"}
              >
                {r.emoji}
              </span>
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
