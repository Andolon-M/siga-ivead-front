import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  ApiResponse,
  CreateSessionData,
  EventSession,
  UpdateSessionData,
} from "../types"

function toIsoDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }
  return parsed.toISOString()
}

/**
 * Normaliza los datos de una sesión provenientes del backend
 * asegurando consistencia entre campos snake_case y camelCase.
 */
function normalizeSession(session: any): EventSession {
  if (!session) return session

  const startDate = session.start_date || session.startDate || ""
  const endDate = session.end_date || session.endDate || ""
  const registered = Number(
    session.checked_in_count ?? session.registered ?? session.attendance_count ?? 0
  )
  const capacity =
    session.capacity !== undefined && session.capacity !== null && session.capacity !== ""
      ? Number(session.capacity)
      : 0

  const venue = session.venue
    ? {
        id: session.venue.id,
        name: session.venue.name || "",
        capacity: session.venue.capacity ?? null,
        is_virtual: Boolean(session.venue.is_virtual),
      }
    : null
  const venueId =
    session.venue_id !== undefined && session.venue_id !== null && String(session.venue_id).trim() !== ""
      ? session.venue_id
      : venue?.id ?? null
  const venueName = session.venue_name || venue?.name || null

  return {
    ...session,
    id: session.id,
    event_id: session.event_id ?? session.eventId,
    eventId: session.eventId ?? session.event_id,
    title: session.title || "",
    startDate,
    endDate,
    start_date: startDate,
    end_date: endDate,
    location: session.location || venueName || "",
    venue_id: venueId,
    venue_name: venueName,
    venue,
    capacity: Number.isNaN(capacity) ? 0 : capacity,
    status: session.status || "PLANIFICADO",
    is_public: session.is_public ?? true,
    allowed_member_statuses: Array.isArray(session.allowed_member_statuses)
      ? session.allowed_member_statuses
      : null,
    observations: session.observations ?? null,
    registered: Number.isNaN(registered) ? 0 : registered,
  }
}

export const eventSessionsService = {
  /**
   * Obtiene todas las sesiones de un evento
   */
  async getSessions(eventId: string | number): Promise<EventSession[]> {
    const response = await axiosInstance.get<ApiResponse<any[]>>(
      API_ENDPOINTS.EVENTS.SESSIONS(eventId)
    )
    const list = response.data?.data || []
    return list.map(normalizeSession)
  },

  /**
   * Crea una nueva sesión para un evento
   */
  async createSession(
    eventId: string | number,
    data: CreateSessionData
  ): Promise<EventSession> {
    const payload: Record<string, any> = {
      title: data.title.trim(),
      start_date: toIsoDate(data.startDate),
      end_date: toIsoDate(data.endDate),
      location: data.location ? data.location.trim() : "",
      observations: data.observations ? data.observations.trim() : null,
    }

    if (data.venue_id !== undefined) {
      payload.venue_id =
        data.venue_id !== null && String(data.venue_id).trim() !== ""
          ? String(data.venue_id)
          : null
    }

    if (
      data.capacity !== undefined &&
      data.capacity !== null &&
      Number(data.capacity) > 0
    ) {
      payload.capacity = Number(data.capacity)
    } else {
      payload.capacity = null
    }

    if (data.is_public !== undefined) {
      payload.is_public = Boolean(data.is_public)
      payload.allowed_member_statuses = data.is_public
        ? null
        : (Array.isArray(data.allowed_member_statuses) ? data.allowed_member_statuses : null)
    } else if (data.allowed_member_statuses !== undefined) {
      payload.allowed_member_statuses = data.allowed_member_statuses
    }

    if (data.linked_entry_id !== undefined) {
      payload.linked_entry_id =
        data.linked_entry_id !== null && String(data.linked_entry_id).trim() !== ""
          ? String(data.linked_entry_id)
          : null
    }
    if (data.override_conflict !== undefined) {
      payload.override_conflict = Boolean(data.override_conflict)
    }
    if (data.conflict_override_reason !== undefined) {
      payload.conflict_override_reason = data.conflict_override_reason.trim()
    }

    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.SESSIONS(eventId),
      payload
    )

    return normalizeSession(response.data?.data)
  },

  /**
   * Actualiza una sesión existente de un evento
   */
  async updateSession(
    eventId: string | number,
    sessionId: string | number,
    data: UpdateSessionData
  ): Promise<EventSession> {
    const payload: Record<string, any> = {}

    if (data.title !== undefined) {
      payload.title = data.title.trim()
    }
    if (data.startDate !== undefined) {
      payload.start_date = toIsoDate(data.startDate)
    }
    if (data.endDate !== undefined) {
      payload.end_date = toIsoDate(data.endDate)
    }
    if (data.location !== undefined) {
      payload.location = data.location.trim()
    }
    if (data.venue_id !== undefined) {
      payload.venue_id =
        data.venue_id !== null && String(data.venue_id).trim() !== ""
          ? String(data.venue_id)
          : null
    }
    if (data.observations !== undefined) {
      payload.observations = data.observations ? data.observations.trim() : null
    }
    if (data.capacity !== undefined) {
      payload.capacity =
        data.capacity !== null && Number(data.capacity) > 0
          ? Number(data.capacity)
          : null
    }
    if (data.status !== undefined) {
      payload.status = data.status
    }
    if (data.is_public !== undefined) {
      payload.is_public = Boolean(data.is_public)
      payload.allowed_member_statuses = data.is_public
        ? null
        : (Array.isArray(data.allowed_member_statuses) ? data.allowed_member_statuses : null)
    } else if (data.allowed_member_statuses !== undefined) {
      payload.allowed_member_statuses = data.allowed_member_statuses
    }

    if (data.linked_entry_id !== undefined) {
      payload.linked_entry_id =
        data.linked_entry_id !== null && String(data.linked_entry_id).trim() !== ""
          ? String(data.linked_entry_id)
          : null
    }
    if (data.override_conflict !== undefined) {
      payload.override_conflict = Boolean(data.override_conflict)
    }
    if (data.conflict_override_reason !== undefined) {
      payload.conflict_override_reason = data.conflict_override_reason.trim()
    }

    const response = await axiosInstance.put<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.SESSION_DETAIL(eventId, sessionId),
      payload
    )

    return normalizeSession(response.data?.data)
  },

  /**
   * Elimina una sesión de un evento
   */
  async deleteSession(
    eventId: string | number,
    sessionId: string | number
  ): Promise<void> {
    await axiosInstance.delete(
      API_ENDPOINTS.EVENTS.SESSION_DETAIL(eventId, sessionId)
    )
  },
}
