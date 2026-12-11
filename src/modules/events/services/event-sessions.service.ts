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
    location: session.location || "",
    capacity: Number.isNaN(capacity) ? 0 : capacity,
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
    if (data.capacity !== undefined) {
      payload.capacity =
        data.capacity !== null && Number(data.capacity) > 0
          ? Number(data.capacity)
          : null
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
