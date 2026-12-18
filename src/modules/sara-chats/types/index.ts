/**
 * Tipos para el módulo de chats administrativos de Sara (tiempo real + control humano).
 */

export type SaraChatHandlingMode = "BOT" | "HUMAN"
export type SaraMessageSenderType = "USER" | "BOT" | "AGENT"

/** Información de un miembro vinculado a un chat */
export interface SaraChatMember {
  id: string
  name: string | null
  last_name: string | null
  cell: string | null
  status: string | null
}

/** Plataforma vinculada a un chat */
export interface SaraChatPlatform {
  id: string
  platform: string
  platform_id: string
  verified: boolean
}

export interface SaraAssignedUser {
  id: string
  email: string
}

/** Chat en la lista */
export interface SaraChat {
  id: string
  member_id: string | null
  contact_name?: string | null
  is_confirmed?: boolean
  last_platform: string | null
  last_message_at: string | null
  last_inbound_at?: string | null
  requires_24h_window?: boolean
  window_24h_active?: boolean
  window_24h_expires_at?: string | null
  created_at: string | null
  handling_mode?: SaraChatHandlingMode
  assigned_user_id?: string | null
  assigned_user?: SaraAssignedUser | null
  takeover_at?: string | null
  bot_paused_until?: string | null
  unread_count?: number
  last_message_preview?: string | null
  last_message_sender?: SaraMessageSenderType | null
  member: SaraChatMember | null
  platforms: SaraChatPlatform[]
}

/** Paginación */
export interface Pagination {
  total: number
  page: number
  limit: number
  totalPages: number
}

/** Respuesta de lista de chats */
export interface SaraChatsListResponse {
  chats: SaraChat[]
  pagination: Pagination
}

export interface SaraMessageReplyTo {
  id?: string
  wa_message_id?: string | null
  content: string
  sender_type?: SaraMessageSenderType | string
}

export interface SaraMessageReaction {
  emoji: string
  actor: "USER" | "BOT" | "AGENT" | string
  at?: string
}

export interface SaraMessageMetadata {
  reply_to?: SaraMessageReplyTo
  reactions?: SaraMessageReaction[]
  [key: string]: unknown
}

/** Mensaje individual del chat (MySQL sara_messages o fallback histórico PostgreSQL) */
export interface SaraChatMessage {
  id: string | number
  chat_id?: string
  session_id?: string
  wa_message_id?: string | null
  sender_type?: SaraMessageSenderType
  direction?: "INBOUND" | "OUTBOUND"
  sent_by_user?: SaraAssignedUser | null
  content?: string
  message_type?: string
  media_url?: string | null
  metadata?: SaraMessageMetadata | null
  status?: string
  message?: {
    type: "human" | "ai" | "system" | "tool" | "function"
    content: string
    additional_kwargs?: Record<string, unknown>
  }
  created_at?: string
}

/** Respuesta de mensajes de un chat */
export interface SaraChatMessagesResponse {
  chat: {
    id: string
    member_id?: string | null
    contact_name?: string | null
    is_confirmed?: boolean
    member: SaraChatMember | null
    platforms: SaraChatPlatform[]
    last_platform: string | null
    last_message_at: string | null
    last_inbound_at?: string | null
    requires_24h_window?: boolean
    window_24h_active?: boolean
    window_24h_expires_at?: string | null
    handling_mode?: SaraChatHandlingMode
    assigned_user?: SaraAssignedUser | null
    takeover_at?: string | null
    bot_paused_until?: string | null
    unread_count?: number
  }
  messages: SaraChatMessage[]
  pagination: Pagination
}
