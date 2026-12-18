import { useState, useEffect, useCallback } from "react"
import { getSharedSocket } from "@/shared/lib/socket"
import { saraChatsService } from "../services/sara-chats.service"
import type {
  SaraChat,
  Pagination,
  SaraChatMessage,
  SaraChatMessagesResponse,
} from "../types"

/**
 * Hook para obtener la lista paginada de chats de Sara con actualizaciones en tiempo real por Socket.IO.
 */
export function useSaraChats(params?: { search?: string; limit?: number }) {
  const [chats, setChats] = useState<SaraChat[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: params?.limit ?? 20,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isFetchingMore, setIsFetchingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchChats = useCallback(
    async (currentPage: number, isLoadMore = false) => {
      if (isLoadMore) setIsFetchingMore(true)
      else setIsLoading(true)
      setError(null)
      try {
        const data = await saraChatsService.getChats({
          page: currentPage,
          limit: params?.limit ?? 20,
          search: params?.search || undefined,
        })
        if (isLoadMore) {
          setChats((prev) => [...prev, ...data.chats])
        } else {
          setChats(data.chats)
        }
        setPagination(data.pagination)
      } catch (err) {
        console.error("Error fetching Sara chats:", err)
        setError("Error al cargar los chats")
      } finally {
        setIsLoading(false)
        setIsFetchingMore(false)
      }
    },
    [params?.limit, params?.search]
  )

  useEffect(() => {
    setPage(1)
    void fetchChats(1, false)
  }, [fetchChats, params?.search])

  // Suscripción Socket.IO en tiempo real para la lista de chats (con re-suscripción en reconexión)
  useEffect(() => {
    const socket = getSharedSocket()
    const subscribe = () => {
      socket.emit("sara:subscribe_admin")
    }
    if (socket.connected) {
      subscribe()
    } else {
      socket.connect()
    }

    const handleChatUpdated = (payload: any) => {
      const targetId = String(payload?.chat_id ?? "")
      if (!targetId) return

      setChats((prev) => {
        const exists = prev.some((c) => String(c.id) === targetId)
        if (!exists) {
          // Nuevo chat creado en tiempo real: recargar página 1
          void fetchChats(1, false)
          return prev
        }
        const updated = prev.map((c) => {
          if (String(c.id) !== targetId) return c
          return {
            ...c,
            ...(payload.handling_mode !== undefined ? { handling_mode: payload.handling_mode } : {}),
            ...(payload.assigned_user !== undefined ? { assigned_user: payload.assigned_user } : {}),
            ...(payload.bot_paused_until !== undefined ? { bot_paused_until: payload.bot_paused_until } : {}),
            ...(payload.unread_count !== undefined ? { unread_count: payload.unread_count } : {}),
            ...(payload.last_message_at !== undefined ? { last_message_at: payload.last_message_at } : {}),
            ...(payload.last_message_preview !== undefined
              ? { last_message_preview: payload.last_message_preview }
              : {}),
            ...(payload.last_inbound_at !== undefined ? { last_inbound_at: payload.last_inbound_at } : {}),
            ...(payload.requires_24h_window !== undefined
              ? { requires_24h_window: payload.requires_24h_window }
              : {}),
            ...(payload.window_24h_active !== undefined
              ? { window_24h_active: payload.window_24h_active }
              : {}),
            ...(payload.window_24h_expires_at !== undefined
              ? { window_24h_expires_at: payload.window_24h_expires_at }
              : {}),
            ...(payload.contact_name !== undefined ? { contact_name: payload.contact_name } : {}),
            ...(payload.is_confirmed !== undefined ? { is_confirmed: payload.is_confirmed } : {}),
          }
        })
        return updated.sort((a, b) => {
          const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0
          const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0
          return tb - ta
        })
      })
    }

    socket.on("connect", subscribe)
    socket.on("sara:chat_updated", handleChatUpdated)
    return () => {
      socket.off("connect", subscribe)
      socket.off("sara:chat_updated", handleChatUpdated)
      socket.emit("sara:unsubscribe_admin")
    }
  }, [fetchChats])

  const loadMore = useCallback(() => {
    if (!isLoading && !isFetchingMore && page < pagination.totalPages) {
      const nextPage = page + 1
      setPage(nextPage)
      void fetchChats(nextPage, true)
    }
  }, [isLoading, isFetchingMore, page, pagination.totalPages, fetchChats])

  return {
    chats,
    pagination,
    isLoading,
    isFetchingMore,
    error,
    refetch: () => fetchChats(1, false),
    loadMore,
  }
}

/**
 * Hook para obtener los mensajes de un chat específico con tiempo real por Socket.IO
 * y acciones de control humano (takeover, release, envío por WhatsApp).
 */
export function useSaraChatMessages(chatId: string, params?: { limit?: number }) {
  const [data, setData] = useState<SaraChatMessagesResponse | null>(null)
  const [messages, setMessages] = useState<SaraChatMessage[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: params?.limit ?? 50,
    totalPages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isFetchingMore, setIsFetchingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [typingState, setTypingState] = useState<{
    is_typing: boolean
    actor: "BOT" | "AGENT"
    label: string
  } | null>(null)

  const fetchMessages = useCallback(
    async (currentPage: number, isLoadMore = false) => {
      if (!chatId) return
      if (isLoadMore) setIsFetchingMore(true)
      else setIsLoading(true)
      setError(null)
      try {
        const result = await saraChatsService.getChatMessages(chatId, {
          page: currentPage,
          limit: params?.limit ?? 50,
        })
        // Normalizar orden cronológico (más antiguos arriba, más nuevos abajo)
        const normalized = [...result.messages].sort((a, b) => {
          const ta = a.created_at ? new Date(a.created_at).getTime() : 0
          const tb = b.created_at ? new Date(b.created_at).getTime() : 0
          if (ta !== tb) return ta - tb
          return Number(a.id) - Number(b.id)
        })

        if (currentPage === 1) {
          setData(result)
          setMessages(normalized)
        } else {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => String(m.id)))
            const older = normalized.filter((m) => !existingIds.has(String(m.id)))
            return [...older, ...prev]
          })
        }
        setPagination(result.pagination)
      } catch (err) {
        console.error("Error fetching chat messages:", err)
        setError("Error al cargar los mensajes")
      } finally {
        setIsLoading(false)
        setIsFetchingMore(false)
      }
    },
    [chatId, params?.limit]
  )

  useEffect(() => {
    setPage(1)
    void fetchMessages(1, false)
    if (chatId) {
      void saraChatsService.markAsRead(chatId).catch(() => {})
    }
  }, [fetchMessages, chatId])

  // Suscripción Socket.IO para mensajes y estado del chat en vivo (con re-suscripción en reconexión)
  useEffect(() => {
    if (!chatId) return
    const socket = getSharedSocket()
    const subscribe = () => {
      socket.emit("sara:subscribe_chat", String(chatId))
    }
    if (socket.connected) {
      subscribe()
    } else {
      socket.connect()
    }

    const handleNewMessage = (msg: SaraChatMessage) => {
      if (String(msg?.chat_id ?? "") !== String(chatId)) return
      setMessages((prev) => {
        if (prev.some((m) => String(m.id) === String(msg.id))) return prev
        return [...prev, msg]
      })
      if (msg.sender_type === "BOT" || msg.sender_type === "AGENT") {
        setTypingState(null)
      }
      if (msg.sender_type === "USER") {
        void saraChatsService.markAsRead(chatId).catch(() => {})
      }
    }

    const handleMessageUpdated = (msg: SaraChatMessage) => {
      if (String(msg?.chat_id ?? "") !== String(chatId)) return
      setMessages((prev) =>
        prev.map((m) => (String(m.id) === String(msg.id) ? { ...m, ...msg } : m))
      )
    }

    const handleTyping = (payload: any) => {
      if (String(payload?.chat_id ?? "") !== String(chatId)) return
      if (payload.is_typing) {
        setTypingState({
          is_typing: true,
          actor: payload.actor === "AGENT" ? "AGENT" : "BOT",
          label:
            payload.label ||
            (payload.actor === "AGENT"
              ? "Asesor está escribiendo..."
              : "SARA está procesando y escribiendo..."),
        })
      } else {
        setTypingState(null)
      }
    }

    const handleChatUpdated = (payload: any) => {
      if (String(payload?.chat_id ?? "") !== String(chatId)) return
      setData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          chat: {
            ...prev.chat,
            ...(payload.handling_mode !== undefined
              ? { handling_mode: payload.handling_mode }
              : {}),
            ...(payload.assigned_user !== undefined
              ? { assigned_user: payload.assigned_user }
              : {}),
            ...(payload.takeover_at !== undefined
              ? { takeover_at: payload.takeover_at }
              : {}),
            ...(payload.bot_paused_until !== undefined
              ? { bot_paused_until: payload.bot_paused_until }
              : {}),
            ...(payload.unread_count !== undefined
              ? { unread_count: payload.unread_count }
              : {}),
            ...(payload.last_inbound_at !== undefined
              ? { last_inbound_at: payload.last_inbound_at }
              : {}),
            ...(payload.requires_24h_window !== undefined
              ? { requires_24h_window: payload.requires_24h_window }
              : {}),
            ...(payload.window_24h_active !== undefined
              ? { window_24h_active: payload.window_24h_active }
              : {}),
            ...(payload.window_24h_expires_at !== undefined
              ? { window_24h_expires_at: payload.window_24h_expires_at }
              : {}),
            ...(payload.contact_name !== undefined
              ? { contact_name: payload.contact_name }
              : {}),
            ...(payload.is_confirmed !== undefined
              ? { is_confirmed: payload.is_confirmed }
              : {}),
          },
        }
      })
    }

    socket.on("connect", subscribe)
    socket.on("sara:message_created", handleNewMessage)
    socket.on("sara:message_updated", handleMessageUpdated)
    socket.on("sara:chat_updated", handleChatUpdated)
    socket.on("sara:typing", handleTyping)

    return () => {
      socket.off("connect", subscribe)
      socket.off("sara:message_created", handleNewMessage)
      socket.off("sara:message_updated", handleMessageUpdated)
      socket.off("sara:chat_updated", handleChatUpdated)
      socket.off("sara:typing", handleTyping)
      socket.emit("sara:unsubscribe_chat", String(chatId))
    }
  }, [chatId])

  const loadMore = useCallback(() => {
    if (!isLoading && !isFetchingMore && page < pagination.totalPages) {
      const nextPage = page + 1
      setPage(nextPage)
      void fetchMessages(nextPage, true)
    }
  }, [isLoading, isFetchingMore, page, pagination.totalPages, fetchMessages])

  const appendLocalMessage = useCallback((msg: SaraChatMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => String(m.id) === String(msg.id))) return prev
      return [...prev, msg]
    })
  }, [])

  return {
    data,
    messages,
    pagination,
    isLoading,
    isFetchingMore,
    error,
    typingState,
    refetch: () => fetchMessages(1, false),
    loadMore,
    appendLocalMessage,
  }
}
