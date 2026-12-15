import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  RecurringMeeting,
  CreateRecurringMeetingRequest,
  UpdateRecurringMeetingRequest,
  RequiredRole,
  CreateRequiredRoleRequest,
  UpdateRequiredRoleRequest,
  MeetingSession,
  GenerateSessionsRequest,
  CreateSessionRequest,
  UpdateSessionRequest,
  ServiceAssignment,
  CreateAssignmentRequest,
  RecurringMeetingFilters,
  SessionFilters,
  RecurringMeetingStats,
  ApiResponse,
  MeetingsListResponse,
  SessionsListResponse,
  RolesListResponse,
  AssignmentsListResponse,
  MeetingSessionSongItem,
  CreateSessionSongRequest,
  UpdateSessionSongRequest,
  SessionSongsListResponse,
  PublicSetlistResponse,
} from "../types"

function normalizeNullableId(value?: string | number | null): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || String(value).trim() === "") return null
  return String(value)
}

function normalizeNullableText(value?: string | null): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value.trim() === "") return null
  return value.trim()
}

export const meetingsService = {
  // ========== Reuniones Recurrentes ==========

  async getRecurringMeetings(
    filters?: RecurringMeetingFilters
  ): Promise<MeetingsListResponse> {
    const params = new URLSearchParams()
    if (filters?.is_active !== undefined) params.append("is_active", String(filters.is_active))
    if (filters?.recurrence_type) params.append("recurrence_type", filters.recurrence_type)
    if (filters?.day_of_week) params.append("day_of_week", filters.day_of_week)
    if (filters?.ministry_id) params.append("ministry_id", filters.ministry_id)
    if (filters?.limit) params.append("limit", String(filters.limit))
    if (filters?.offset) params.append("offset", String(filters.offset))

    const queryString = params.toString()
    const url = queryString
      ? `${API_ENDPOINTS.MEETINGS.RECURRING.LIST}?${queryString}`
      : API_ENDPOINTS.MEETINGS.RECURRING.LIST

    const response = await axiosInstance.get<ApiResponse<MeetingsListResponse>>(url)
    return response.data.data
  },

  async getRecurringMeetingById(id: string): Promise<RecurringMeeting> {
    const response = await axiosInstance.get<ApiResponse<RecurringMeeting>>(
      API_ENDPOINTS.MEETINGS.RECURRING.GET(id)
    )
    return response.data.data
  },

  async createRecurringMeeting(
    data: CreateRecurringMeetingRequest
  ): Promise<RecurringMeeting> {
    const payload: CreateRecurringMeetingRequest = {
      ...data,
      ...(data.venue_id !== undefined ? { venue_id: normalizeNullableId(data.venue_id) } : {}),
    }
    const response = await axiosInstance.post<ApiResponse<RecurringMeeting>>(
      API_ENDPOINTS.MEETINGS.RECURRING.CREATE,
      payload
    )
    return response.data.data
  },

  async updateRecurringMeeting(
    id: string,
    data: UpdateRecurringMeetingRequest
  ): Promise<RecurringMeeting> {
    const payload: UpdateRecurringMeetingRequest = {
      ...data,
      ...(data.venue_id !== undefined ? { venue_id: normalizeNullableId(data.venue_id) } : {}),
    }
    const response = await axiosInstance.put<ApiResponse<RecurringMeeting>>(
      API_ENDPOINTS.MEETINGS.RECURRING.UPDATE(id),
      payload
    )
    return response.data.data
  },

  async deleteRecurringMeeting(id: string): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.MEETINGS.RECURRING.DELETE(id))
  },

  async getRecurringMeetingStats(): Promise<RecurringMeetingStats> {
    const response = await axiosInstance.get<ApiResponse<RecurringMeetingStats>>(
      API_ENDPOINTS.MEETINGS.RECURRING.STATS
    )
    return response.data.data
  },

  // ========== Roles Requeridos ==========

  async getRequiredRoles(recurringMeetingId: string): Promise<RolesListResponse> {
    const response = await axiosInstance.get<ApiResponse<RolesListResponse>>(
      API_ENDPOINTS.MEETINGS.RECURRING.ROLES(recurringMeetingId)
    )
    return response.data.data
  },

  async createRequiredRole(
    recurringMeetingId: string,
    data: CreateRequiredRoleRequest
  ): Promise<RequiredRole> {
    const response = await axiosInstance.post<ApiResponse<RequiredRole>>(
      API_ENDPOINTS.MEETINGS.RECURRING.ROLES(recurringMeetingId),
      data
    )
    return response.data.data
  },

  async updateRequiredRole(
    id: string,
    data: UpdateRequiredRoleRequest
  ): Promise<RequiredRole> {
    const response = await axiosInstance.put<ApiResponse<RequiredRole>>(
      API_ENDPOINTS.MEETINGS.ROLES.UPDATE(id),
      data
    )
    return response.data.data
  },

  async deleteRequiredRole(id: string): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.MEETINGS.ROLES.DELETE(id))
  },

  // ========== Sesiones ==========

  async getSessions(filters?: SessionFilters): Promise<SessionsListResponse> {
    const params = new URLSearchParams()
    if (filters?.recurring_meeting_id) params.append("recurring_meeting_id", filters.recurring_meeting_id)
    if (filters?.status) params.append("status", filters.status)
    if (filters?.date_from) params.append("date_from", filters.date_from)
    if (filters?.date_to) params.append("date_to", filters.date_to)
    if (filters?.limit) params.append("limit", String(filters.limit))
    if (filters?.offset) params.append("offset", String(filters.offset))

    const queryString = params.toString()
    const url = queryString
      ? `${API_ENDPOINTS.MEETINGS.SESSIONS.LIST}?${queryString}`
      : API_ENDPOINTS.MEETINGS.SESSIONS.LIST

    const response = await axiosInstance.get<ApiResponse<SessionsListResponse>>(url)
    return response.data.data
  },

  async getSessionById(id: string): Promise<MeetingSession> {
    const response = await axiosInstance.get<ApiResponse<MeetingSession>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.GET(id)
    )
    return response.data.data
  },

  async generateSessions(data: GenerateSessionsRequest): Promise<{
    generated: number
    skipped: number
    sessions: MeetingSession[]
  }> {
    const response = await axiosInstance.post<
      ApiResponse<{ generated: number; skipped: number; sessions: MeetingSession[] }>
    >(API_ENDPOINTS.MEETINGS.SESSIONS.GENERATE, data)
    return response.data.data
  },

  async createSession(data: CreateSessionRequest): Promise<MeetingSession> {
    const payload: CreateSessionRequest = {
      ...data,
      ...(data.venue_id !== undefined ? { venue_id: normalizeNullableId(data.venue_id) } : {}),
      ...(data.special_type_id !== undefined
        ? { special_type_id: normalizeNullableId(data.special_type_id) }
        : {}),
      ...(data.special_image_url !== undefined
        ? { special_image_url: normalizeNullableText(data.special_image_url) }
        : {}),
      ...(data.linked_entry_id !== undefined
        ? { linked_entry_id: normalizeNullableId(data.linked_entry_id) }
        : {}),
      ...(data.override_conflict !== undefined
        ? { override_conflict: Boolean(data.override_conflict) }
        : {}),
      ...(data.conflict_override_reason !== undefined
        ? { conflict_override_reason: normalizeNullableText(data.conflict_override_reason) ?? undefined }
        : {}),
    }
    const response = await axiosInstance.post<ApiResponse<MeetingSession>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.CREATE,
      payload
    )
    return response.data.data
  },

  async updateSession(id: string, data: UpdateSessionRequest): Promise<MeetingSession> {
    const payload: UpdateSessionRequest = {
      ...data,
      ...(data.venue_id !== undefined ? { venue_id: normalizeNullableId(data.venue_id) } : {}),
      ...(data.special_type_id !== undefined
        ? { special_type_id: normalizeNullableId(data.special_type_id) }
        : {}),
      ...(data.special_image_url !== undefined
        ? { special_image_url: normalizeNullableText(data.special_image_url) }
        : {}),
      ...(data.linked_entry_id !== undefined
        ? { linked_entry_id: normalizeNullableId(data.linked_entry_id) }
        : {}),
      ...(data.override_conflict !== undefined
        ? { override_conflict: Boolean(data.override_conflict) }
        : {}),
      ...(data.conflict_override_reason !== undefined
        ? { conflict_override_reason: normalizeNullableText(data.conflict_override_reason) ?? undefined }
        : {}),
    }
    const response = await axiosInstance.put<ApiResponse<MeetingSession>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.UPDATE(id),
      payload
    )
    return response.data.data
  },

  async deleteSession(id: string): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.MEETINGS.SESSIONS.DELETE(id))
  },

  async checkSessionRolesComplete(sessionId: string): Promise<{ is_complete: boolean }> {
    const response = await axiosInstance.get<ApiResponse<{ is_complete: boolean }>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.ROLES_CHECK(sessionId)
    )
    return response.data.data
  },

  async getSessionReminders(sessionId: string): Promise<{
    session_id: string
    entry_id: string | null
    default_image_url: string | null
    configured_reminders: Array<{
      offset_minutes: number
      notification_key: string
      media_url: string | null
      pending_count: number
      sent_count: number
      failed_count: number
      total_logs: number
      last_sent_at: string | null
    }>
  }> {
    const response = await axiosInstance.get<ApiResponse<any>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.REMINDERS(sessionId)
    )
    return response.data.data
  },

  async updateSessionReminders(
    sessionId: string,
    reminders: Array<{ offset_minutes: number; notification_key: string; media_url?: string | null }>
  ) {
    const response = await axiosInstance.put<ApiResponse<any>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.REMINDERS(sessionId),
      { reminders }
    )
    return response.data.data
  },

  // ========== Asignaciones ==========

  async getSessionAssignments(sessionId: string): Promise<AssignmentsListResponse> {
    const response = await axiosInstance.get<ApiResponse<AssignmentsListResponse>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.ASSIGNMENTS(sessionId)
    )
    return response.data.data
  },

  async createAssignment(
    sessionId: string,
    data: CreateAssignmentRequest
  ): Promise<ServiceAssignment> {
    const response = await axiosInstance.post<ApiResponse<ServiceAssignment>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.ASSIGNMENTS(sessionId),
      data
    )
    return response.data.data
  },

  async deleteAssignment(id: string): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.MEETINGS.ASSIGNMENTS.DELETE(id))
  },

  // ========== Repertorio de Canciones (Setlist / Playlist) de la Sesión ==========

  async getSessionSongs(sessionId: string): Promise<MeetingSessionSongItem[]> {
    const response = await axiosInstance.get<ApiResponse<SessionSongsListResponse>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.SONGS.LIST(sessionId)
    )
    return response.data.data.songs
  },

  async addSongToSession(
    sessionId: string,
    data: CreateSessionSongRequest
  ): Promise<MeetingSessionSongItem> {
    const response = await axiosInstance.post<ApiResponse<{ songItem: MeetingSessionSongItem }>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.SONGS.ADD(sessionId),
      data
    )
    return response.data.data.songItem
  },

  async reorderSessionSongs(
    sessionId: string,
    songItemIds: string[]
  ): Promise<MeetingSessionSongItem[]> {
    const response = await axiosInstance.put<ApiResponse<SessionSongsListResponse>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.SONGS.REORDER(sessionId),
      { song_item_ids: songItemIds }
    )
    return response.data.data.songs
  },

  async updateSessionSong(
    sessionId: string,
    songItemId: string,
    data: UpdateSessionSongRequest
  ): Promise<MeetingSessionSongItem> {
    const response = await axiosInstance.put<ApiResponse<{ songItem: MeetingSessionSongItem }>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.SONGS.UPDATE(sessionId, songItemId),
      data
    )
    return response.data.data.songItem
  },

  async removeSongFromSession(sessionId: string, songItemId: string): Promise<void> {
    await axiosInstance.delete(
      API_ENDPOINTS.MEETINGS.SESSIONS.SONGS.DELETE(sessionId, songItemId)
    )
  },

  async getPublicSetlist(sessionId: string): Promise<PublicSetlistResponse> {
    const response = await axiosInstance.get<ApiResponse<PublicSetlistResponse>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.PUBLIC_SETLIST(sessionId)
    )
    return response.data.data
  },
}
