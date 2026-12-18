import { API_ENDPOINTS, axiosInstance, type ApiResponse } from "@/shared/api"
import type {
  SaraChatMessage,
  SaraChatMessagesResponse,
  SaraChatsListResponse,
} from "../types"

export const saraChatsService = {
  async getChats(params?: {
    page?: number
    limit?: number
    search?: string
  }): Promise<SaraChatsListResponse> {
    const response = await axiosInstance.get<ApiResponse<SaraChatsListResponse>>(
      API_ENDPOINTS.SARA_ADMIN.CHATS,
      { params }
    )
    return response.data.data
  },

  async getChatMessages(
    chatId: string,
    params?: { page?: number; limit?: number }
  ): Promise<SaraChatMessagesResponse> {
    const response = await axiosInstance.get<ApiResponse<SaraChatMessagesResponse>>(
      API_ENDPOINTS.SARA_ADMIN.CHAT_MESSAGES(chatId),
      { params }
    )
    return response.data.data
  },

  async takeoverChat(chatId: string) {
    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.SARA_ADMIN.CHAT_TAKEOVER(chatId)
    )
    return response.data.data
  },

  async releaseChat(chatId: string) {
    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.SARA_ADMIN.CHAT_RELEASE(chatId)
    )
    return response.data.data
  },

  async markAsRead(chatId: string) {
    await axiosInstance.post(API_ENDPOINTS.SARA_ADMIN.CHAT_READ(chatId))
  },

  async notifyTyping(chatId: string, isTyping: boolean) {
    await axiosInstance.post(API_ENDPOINTS.SARA_ADMIN.CHAT_TYPING(chatId), {
      is_typing: isTyping,
    })
  },

  async sendMessage(
    chatId: string,
    content: string,
    replyToWaMessageId?: string
  ): Promise<SaraChatMessage> {
    const response = await axiosInstance.post<ApiResponse<SaraChatMessage>>(
      API_ENDPOINTS.SARA_ADMIN.CHAT_MESSAGES(chatId),
      {
        content,
        ...(replyToWaMessageId ? { reply_to_wa_message_id: replyToWaMessageId } : {}),
      }
    )
    return response.data.data
  },
}
