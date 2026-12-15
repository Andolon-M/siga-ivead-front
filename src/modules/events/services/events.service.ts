import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { eventSessionsService } from "./event-sessions.service"
import { eventAttendanceService } from "./event-attendance.service"
import type {
  Event,
  EventFilters,
  EventStats,
  CreateEventRequest,
  UpdateEventRequest,
  ApiResponse,
  EventSession,
  CreateSessionData,
  UpdateSessionData,
  Attendee,
  RegisterAttendeeData,
  PaymentData,
} from "../types"

/**
 * Normaliza los datos de un evento provenientes del backend
 * asegurando consistencia entre campos snake_case y aliases en camelCase
 */
function normalizeEvent(event: any): Event {
  if (!event) return event

  const nextSessionDate = event.next_session_date ?? null
  const sessionsCount =
    event.sessions_count !== undefined && event.sessions_count !== null
      ? Number(event.sessions_count)
      : undefined

  // Extraer fecha y hora priorizando next_session_date y usando created_at solo como fallback
  let date = event.date || ""
  let time = event.time || ""
  const sourceDate = nextSessionDate || event.created_at
  if (sourceDate && (!date || !time)) {
    try {
      const dt = new Date(sourceDate)
      if (!isNaN(dt.getTime())) {
        if (!date) date = dt.toISOString().split("T")[0]
        if (!time) time = dt.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
      }
    } catch {
      // Ignorar error al parsear fecha
    }
  }

  const maxCapacity = event.max_capacity !== undefined && event.max_capacity !== null
    ? Number(event.max_capacity)
    : event.capacity !== undefined ? Number(event.capacity) : 0

  const currentAttendees = event.current_attendees !== undefined && event.current_attendees !== null
    ? Number(event.current_attendees)
    : event.registered !== undefined ? Number(event.registered) : 0

  const hasPrice = event.has_price !== undefined ? Boolean(event.has_price) : Boolean(event.hasPrice)
  const price = event.price !== undefined && event.price !== null ? Number(event.price) : undefined

  const venue = event.venue
    ? {
        id: event.venue.id,
        name: event.venue.name || "",
        capacity: event.venue.capacity ?? null,
        is_virtual: Boolean(event.venue.is_virtual),
      }
    : null
  const venueId =
    event.venue_id !== undefined && event.venue_id !== null && String(event.venue_id).trim() !== ""
      ? event.venue_id
      : venue?.id ?? null
  const venueName = event.venue_name || venue?.name || null

  return {
    ...event,
    id: event.id,
    title: event.title || "",
    description: event.description || "",
    location: event.location || venueName || "",
    venue_id: venueId,
    venue_name: venueName,
    venue,
    status: event.status || "PLANIFICADO",
    max_capacity: maxCapacity,
    capacity: maxCapacity,
    current_attendees: currentAttendees,
    registered: currentAttendees,
    has_price: hasPrice,
    hasPrice: hasPrice,
    has_multiple_sessions: Boolean(event.has_multiple_sessions),
    is_public: event.is_public ?? true,
    allowed_member_statuses: Array.isArray(event.allowed_member_statuses)
      ? event.allowed_member_statuses
      : null,
    price: price,
    image_url: event.image_url || event.imageUrl || null,
    imageUrl: event.image_url || event.imageUrl || null,
    ministry_id: event.ministry_id || null,
    ministry_name: event.ministry_name || event.ministry || null,
    ministry: event.ministry_name || event.ministry || "",
    responsible_id: event.responsible_id || null,
    responsible_email: event.responsible_email || event.responsible || null,
    responsible: event.responsible_email || event.responsible || "",
    created_at: event.created_at || new Date().toISOString(),
    updated_at: event.updated_at,
    sessions_count: sessionsCount,
    next_session_date: nextSessionDate,
    date,
    time,
  }
}

export const eventsService = {
  // ========== CRUD de Eventos ==========

  /**
   * Obtiene todos los eventos con filtros opcionales
   */
  async getAllEvents(filters?: EventFilters): Promise<Event[]> {
    const params = new URLSearchParams()

    if (filters?.status) params.append("status", filters.status)
    if (filters?.responsible_id) params.append("responsible_id", String(filters.responsible_id))
    if (filters?.ministry_id) params.append("ministry_id", String(filters.ministry_id))
    if (filters?.venue_id) params.append("venue_id", String(filters.venue_id))
    if (filters?.has_price !== undefined) params.append("has_price", String(filters.has_price))
    if (filters?.limit) params.append("limit", String(filters.limit))
    if (filters?.offset) params.append("offset", String(filters.offset))

    const queryString = params.toString()
    const url = queryString ? `${API_ENDPOINTS.EVENTS.LIST}?${queryString}` : API_ENDPOINTS.EVENTS.LIST

    const response = await axiosInstance.get<ApiResponse<any[]>>(url)
    const list = response.data?.data || []
    return list.map(normalizeEvent)
  },

  /**
   * Obtiene un evento por su ID
   */
  async getEventById(id: string | number): Promise<Event> {
    const response = await axiosInstance.get<ApiResponse<any>>(API_ENDPOINTS.EVENTS.GET(id))
    return normalizeEvent(response.data?.data)
  },

  /**
   * Obtiene estadísticas generales de eventos
   */
  async getEventStats(): Promise<EventStats> {
    const response = await axiosInstance.get<ApiResponse<any>>(API_ENDPOINTS.EVENTS.STATS)
    const data = response.data?.data || {}

    return {
      total_events: Number(data.total_events || 0),
      planned_events: Number(data.planned_events || 0),
      active_events: Number(data.active_events || 0),
      in_progress_events: Number(data.in_progress_events || 0),
      finished_events: Number(data.finished_events || 0),
      cancelled_events: Number(data.cancelled_events || 0),
      paid_events: Number(data.paid_events || 0),
      free_events: Number(data.free_events || 0),
    }
  },

  /**
   * Obtiene eventos por responsable
   */
  async getEventsByResponsible(responsibleId: string | number): Promise<Event[]> {
    const response = await axiosInstance.get<ApiResponse<any[]>>(
      API_ENDPOINTS.EVENTS.BY_RESPONSIBLE(responsibleId)
    )
    const list = response.data?.data || []
    return list.map(normalizeEvent)
  },

  /**
   * Obtiene eventos por ministerio
   */
  async getEventsByMinistry(ministryId: string | number): Promise<Event[]> {
    const response = await axiosInstance.get<ApiResponse<any[]>>(
      API_ENDPOINTS.EVENTS.BY_MINISTRY(ministryId)
    )
    const list = response.data?.data || []
    return list.map(normalizeEvent)
  },

  /**
   * Crea un nuevo evento en el backend
   */
  async createEvent(data: CreateEventRequest): Promise<Event> {
    let createdEvent: Event
    const isPublic = data.is_public ?? true
    const allowedMemberStatuses = isPublic
      ? null
      : (Array.isArray(data.allowed_member_statuses) ? data.allowed_member_statuses : null)
    const resolvedVenueId =
      data.venue_id !== undefined && data.venue_id !== null && String(data.venue_id).trim() !== ""
        ? String(data.venue_id)
        : null

    if (data.imageFile) {
      const formData = new FormData()
      formData.append("title", data.title.trim())
      formData.append("description", data.description.trim())
      formData.append("location", data.location.trim())
      if (resolvedVenueId !== null) {
        formData.append("venue_id", resolvedVenueId)
      } else if (data.venue_id === null) {
        formData.append("venue_id", "")
      }
      formData.append("has_price", String(Boolean(data.has_price)))
      formData.append("has_multiple_sessions", String(Boolean(data.has_multiple_sessions)))
      formData.append("is_public", String(Boolean(isPublic)))
      if (!isPublic && allowedMemberStatuses) {
        formData.append("allowed_member_statuses", JSON.stringify(allowedMemberStatuses))
      }
      if (data.max_capacity !== undefined && data.max_capacity !== null && data.max_capacity > 0) {
        formData.append("max_capacity", String(Number(data.max_capacity)))
      }
      if (data.has_price) {
        if (data.price === undefined || data.price === null || Number(data.price) <= 0) {
          throw new Error("El precio es requerido cuando el evento tiene costo")
        }
        formData.append("price", String(Number(data.price)))
      }
      if (data.ministry_id) {
        formData.append("ministry_id", String(data.ministry_id))
      }
      formData.append("image", data.imageFile)

      const response = await axiosInstance.post<ApiResponse<any>>(
        API_ENDPOINTS.EVENTS.CREATE,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      )
      createdEvent = normalizeEvent(response.data?.data)
    } else {
      // Validar y construir payload según las reglas de EventsValidator del backend
      const payload: Record<string, any> = {
        title: data.title.trim(),
        description: data.description.trim(),
        location: data.location.trim(),
        venue_id: resolvedVenueId,
        has_price: Boolean(data.has_price),
        has_multiple_sessions: Boolean(data.has_multiple_sessions),
        is_public: Boolean(isPublic),
        allowed_member_statuses: allowedMemberStatuses,
      }

      if (data.max_capacity !== undefined && data.max_capacity !== null && data.max_capacity > 0) {
        payload.max_capacity = Number(data.max_capacity)
      }

      if (data.image_url && data.image_url.trim()) {
        payload.image_url = data.image_url.trim()
      }

      if (payload.has_price) {
        if (data.price === undefined || data.price === null || Number(data.price) <= 0) {
          throw new Error("El precio es requerido cuando el evento tiene costo")
        }
        payload.price = Number(data.price)
      }

      if (data.ministry_id) {
        payload.ministry_id = String(data.ministry_id)
      }

      const response = await axiosInstance.post<ApiResponse<any>>(
        API_ENDPOINTS.EVENTS.CREATE,
        payload
      )
      createdEvent = normalizeEvent(response.data?.data)
    }

    if (data.initial_session && createdEvent?.id) {
      const startIso = new Date(data.initial_session.startDate).toISOString()
      const endIso = new Date(data.initial_session.endDate).toISOString()
      const sessionIsPublic = data.initial_session.is_public ?? isPublic
      const sessionAllowedStatuses = sessionIsPublic
        ? null
        : (data.initial_session.allowed_member_statuses ?? allowedMemberStatuses)
      const sessionVenueId =
        data.initial_session.venue_id !== undefined
          ? data.initial_session.venue_id
          : (createdEvent.venue_id ?? resolvedVenueId)
      await eventSessionsService.createSession(createdEvent.id, {
        title: createdEvent.title,
        startDate: startIso,
        endDate: endIso,
        location: createdEvent.location,
        venue_id: sessionVenueId,
        capacity: createdEvent.max_capacity || 100,
        observations: data.initial_session.observations || null,
        is_public: sessionIsPublic,
        allowed_member_statuses: sessionAllowedStatuses,
      })
      return normalizeEvent({
        ...createdEvent,
        sessions_count: 1,
        next_session_date: startIso,
      })
    }

    return createdEvent
  },

  /**
   * Actualiza un evento existente en el backend
   */
  async updateEvent(id: string | number, data: UpdateEventRequest): Promise<Event> {
    if (data.imageFile) {
      const formData = new FormData()
      if (data.title !== undefined) formData.append("title", data.title.trim())
      if (data.description !== undefined) formData.append("description", data.description.trim())
      if (data.location !== undefined) formData.append("location", data.location.trim())
      if (data.venue_id !== undefined) {
        formData.append(
          "venue_id",
          data.venue_id !== null && String(data.venue_id).trim() !== ""
            ? String(data.venue_id)
            : ""
        )
      }
      if (data.status !== undefined) formData.append("status", data.status)
      if (data.max_capacity !== undefined && data.max_capacity !== null) {
        formData.append("max_capacity", String(Number(data.max_capacity)))
      }
      if (data.has_price !== undefined) {
        formData.append("has_price", String(Boolean(data.has_price)))
        if (data.has_price && data.price !== undefined && data.price !== null) {
          formData.append("price", String(Number(data.price)))
        }
      } else if (data.price !== undefined && data.price !== null) {
        formData.append("price", String(Number(data.price)))
      }
      if (data.has_multiple_sessions !== undefined) {
        formData.append("has_multiple_sessions", String(Boolean(data.has_multiple_sessions)))
      }
      if (data.is_public !== undefined) {
        formData.append("is_public", String(Boolean(data.is_public)))
        if (!data.is_public && Array.isArray(data.allowed_member_statuses)) {
          formData.append("allowed_member_statuses", JSON.stringify(data.allowed_member_statuses))
        }
      } else if (Array.isArray(data.allowed_member_statuses)) {
        formData.append("allowed_member_statuses", JSON.stringify(data.allowed_member_statuses))
      }
      if (data.ministry_id !== undefined && data.ministry_id !== null) {
        formData.append("ministry_id", String(data.ministry_id))
      }
      formData.append("image", data.imageFile)

      const response = await axiosInstance.put<ApiResponse<any>>(
        API_ENDPOINTS.EVENTS.UPDATE(id),
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      )
      return normalizeEvent(response.data?.data)
    }

    const payload: Record<string, any> = {}

    if (data.title !== undefined) payload.title = data.title.trim()
    if (data.description !== undefined) payload.description = data.description.trim()
    if (data.location !== undefined) payload.location = data.location.trim()
    if (data.venue_id !== undefined) {
      payload.venue_id =
        data.venue_id !== null && String(data.venue_id).trim() !== ""
          ? String(data.venue_id)
          : null
    }
    if (data.status !== undefined) payload.status = data.status
    if (data.remove_image) {
      payload.remove_image = true
      payload.image_url = null
    } else if (data.image_url !== undefined) {
      payload.image_url = data.image_url ? data.image_url.trim() : null
    }
    if (data.max_capacity !== undefined) {
      payload.max_capacity = data.max_capacity ? Number(data.max_capacity) : null
    }

    if (data.has_price !== undefined) {
      payload.has_price = Boolean(data.has_price)
      if (payload.has_price) {
        if (data.price !== undefined && data.price !== null) {
          payload.price = Number(data.price)
        }
      } else {
        payload.price = null
      }
    } else if (data.price !== undefined) {
      payload.price = Number(data.price)
    }

    if (data.has_multiple_sessions !== undefined) {
      payload.has_multiple_sessions = Boolean(data.has_multiple_sessions)
    }

    if (data.is_public !== undefined) {
      payload.is_public = Boolean(data.is_public)
      payload.allowed_member_statuses = data.is_public
        ? null
        : (Array.isArray(data.allowed_member_statuses) ? data.allowed_member_statuses : null)
    } else if (data.allowed_member_statuses !== undefined) {
      payload.allowed_member_statuses = data.allowed_member_statuses
    }

    if (data.ministry_id !== undefined) {
      payload.ministry_id = data.ministry_id ? String(data.ministry_id) : null
    }

    const response = await axiosInstance.put<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.UPDATE(id),
      payload
    )

    return normalizeEvent(response.data?.data)
  },

  /**
   * Elimina un evento (soft delete)
   */
  async deleteEvent(id: string | number): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.EVENTS.DELETE(id))
  },

  // ========== Delegación a Sesiones / Asistentes / Pagos / QR ==========

  async getEventSessions(eventId: string | number): Promise<EventSession[]> {
    return eventSessionsService.getSessions(eventId)
  },

  async createSession(eventId: string | number, data: CreateSessionData): Promise<EventSession> {
    return eventSessionsService.createSession(eventId, data)
  },

  async updateSession(
    eventId: string | number,
    sessionId: string | number,
    data: UpdateSessionData
  ): Promise<EventSession> {
    return eventSessionsService.updateSession(eventId, sessionId, data)
  },

  async deleteSession(eventId: string | number, sessionId: string | number): Promise<void> {
    return eventSessionsService.deleteSession(eventId, sessionId)
  },

  async getEventAttendees(eventId: string | number): Promise<Attendee[]> {
    return eventAttendanceService.getAttendees(eventId)
  },

  async registerAttendee(eventId: string | number, data: RegisterAttendeeData): Promise<Attendee> {
    return eventAttendanceService.registerAttendee(eventId, data)
  },

  async registerPayment(eventId: string | number, data: PaymentData): Promise<void> {
    await eventAttendanceService.registerPayment(eventId, data.attendeeId, {
      type: data.type,
      amount: data.amount,
      receiptFile: data.receiptFile,
      notes: data.notes,
    })
  },

  async generateQRCode(eventId: string | number, attendeeId: string | number): Promise<string> {
    const res = await eventAttendanceService.getAttendeeQR(eventId, attendeeId)
    return res.qr_code
  },

  async scanQRCode(eventId: string | number, sessionId: string | number, qrCode: string): Promise<Attendee> {
    const res = await eventAttendanceService.checkInSession(eventId, sessionId, { qr_code: qrCode })
    return res.attendee
  },

  async getEventReminders(eventId: string | number): Promise<{
    event_id: string
    sessions_count: number
    configured_reminders: Array<{
      session_id?: string | null
      session_title?: string | null
      session_start_at?: string | null
      offset_minutes: number
      notification_key: string
      media_url: string | null
      pending_count: number
      sent_count: number
      failed_count: number
      total_logs: number
      last_sent_at: string | null
    }>
    session_reminders: Array<{
      entry_id: string
      session_id: string | null
      title: string
      start_at: string
      status: string
      reminders: Array<{
        id: string
        offset_minutes: number
        notification_key: string
        status: string
        sent_at: string | null
        _count?: { logs: number }
      }>
    }>
  }> {
    const response = await axiosInstance.get<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.REMINDERS(eventId)
    )
    return response.data.data
  },

  async updateEventReminders(
    eventId: string | number,
    reminders: Array<{
      offset_minutes: number
      notification_key: string
      media_url?: string | null
      session_id?: string | null
    }>
  ) {
    const response = await axiosInstance.put<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.REMINDERS(eventId),
      { reminders }
    )
    return response.data.data
  },
}
