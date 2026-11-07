import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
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

  // Extraer fecha y hora de created_at si date/time no están definidos
  let date = event.date || ""
  let time = event.time || ""
  if (event.created_at && (!date || !time)) {
    try {
      const dt = new Date(event.created_at)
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

  return {
    ...event,
    id: event.id,
    title: event.title || "",
    description: event.description || "",
    location: event.location || "",
    status: event.status || "PLANIFICADO",
    max_capacity: maxCapacity,
    capacity: maxCapacity,
    current_attendees: currentAttendees,
    registered: currentAttendees,
    has_price: hasPrice,
    hasPrice: hasPrice,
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
    // Validar y construir payload según las reglas de EventsValidator del backend
    const payload: Record<string, any> = {
      title: data.title.trim(),
      description: data.description.trim(),
      location: data.location.trim(),
      has_price: Boolean(data.has_price),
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

    return normalizeEvent(response.data?.data)
  },

  /**
   * Actualiza un evento existente en el backend
   */
  async updateEvent(id: string | number, data: UpdateEventRequest): Promise<Event> {
    const payload: Record<string, any> = {}

    if (data.title !== undefined) payload.title = data.title.trim()
    if (data.description !== undefined) payload.description = data.description.trim()
    if (data.location !== undefined) payload.location = data.location.trim()
    if (data.status !== undefined) payload.status = data.status
    if (data.image_url !== undefined) payload.image_url = data.image_url ? data.image_url.trim() : null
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

  // ========== Métodos de Sesiones / Asistentes (Compatibilidad Frontend) ==========

  async getEventSessions(_eventId: string | number): Promise<EventSession[]> {
    return []
  },

  async createSession(_eventId: string | number, data: CreateSessionData): Promise<EventSession> {
    return {
      id: Date.now(),
      title: data.title,
      startDate: data.startDate,
      endDate: data.endDate,
      location: data.location,
      capacity: data.capacity,
      registered: 0,
    }
  },

  async updateSession(
    _eventId: string | number,
    sessionId: string | number,
    data: UpdateSessionData
  ): Promise<EventSession> {
    return {
      id: sessionId,
      title: data.title || "",
      startDate: data.startDate || "",
      endDate: data.endDate || "",
      location: data.location || "",
      capacity: data.capacity || 0,
      registered: 0,
    }
  },

  async deleteSession(_eventId: string | number, _sessionId: string | number): Promise<void> {
    return Promise.resolve()
  },

  async getEventAttendees(_eventId: string | number): Promise<Attendee[]> {
    return []
  },

  async registerAttendee(_eventId: string | number, data: RegisterAttendeeData): Promise<Attendee> {
    return {
      id: Date.now(),
      member: {
        id: data.memberId,
        name: "Miembro",
        dni: "",
        cell: "",
      },
      status: "REGISTRADO",
      paidStatus: data.paidStatus || "ASIGNADO",
      amountPaid: data.amountPaid || 0,
      qrCode: null,
      confirmedAt: null,
      sessionAttendance: [],
    }
  },

  async registerPayment(_eventId: string | number, _data: PaymentData): Promise<void> {
    return Promise.resolve()
  },

  async generateQRCode(eventId: string | number, attendeeId: string | number): Promise<string> {
    return `QR-${eventId}-${attendeeId}-${Date.now()}`
  },

  async scanQRCode(_eventId: string | number, _sessionId: string | number, _qrCode: string): Promise<Attendee> {
    throw new Error("El módulo de escaneo de QR no está habilitado actualmente en el backend")
  },
}
