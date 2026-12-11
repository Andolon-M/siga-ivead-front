import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  ApiResponse,
  Attendee,
  FinancialSummary,
  PaymentStatus,
  RegisterAttendeeData,
  SessionAttendance,
} from "../types"

export interface RegisterPaymentPayload {
  type: "COMPLETO" | "PARCIAL" | "EXONERADO"
  amount: number
  receiptFile?: File | null
  notes?: string
}

export interface AttendeeQRResponse {
  qr_code: string
  qr_data_url: string
  attendee_id: string | number
  member_name: string
}

export interface SessionCheckInPayload {
  qr_code?: string
  attendance_id?: string | number
  notes?: string
}

export interface SessionCheckInResponse {
  attendee: Attendee
  check_in: SessionAttendance
}

function normalizeSessionAttendance(item: any): SessionAttendance {
  return {
    sessionId: item.sessionId ?? item.session_id ?? item.event_session_id,
    session_id: item.session_id ?? item.event_session_id ?? item.sessionId,
    status: item.status === "ASISTIO" ? "ASISTIO" : "AUSENTE",
    checkInTime: item.checkInTime ?? item.check_in_time ?? undefined,
    check_in_time: item.check_in_time ?? item.checkInTime ?? undefined,
  }
}

function normalizeAttendee(raw: any): Attendee {
  if (!raw) return raw

  const paidStatus: PaymentStatus = (raw.paidStatus ?? raw.paid_status ?? "PENDIENTE") as PaymentStatus
  const amountPaid =
    raw.amountPaid !== undefined && raw.amountPaid !== null
      ? Number(raw.amountPaid)
      : raw.amount_paid !== undefined && raw.amount_paid !== null
        ? Number(raw.amount_paid)
        : 0

  const rawSessions = Array.isArray(raw.sessionAttendance)
    ? raw.sessionAttendance
    : Array.isArray(raw.session_attendance)
      ? raw.session_attendance
      : Array.isArray(raw.session_attendances)
        ? raw.session_attendances
        : []

  const normalizedSessions = rawSessions.map(normalizeSessionAttendance)
  const receiptUrl = raw.receiptUrl ?? raw.receipt_url ?? undefined
  const qrCode = raw.qrCode ?? raw.qr_code ?? null
  const confirmedAt = raw.confirmedAt ?? raw.confirmed_at ?? null

  const memberRaw = raw.member || {}
  const memberName =
    memberRaw.name ||
    [memberRaw.first_name, memberRaw.last_name].filter(Boolean).join(" ").trim() ||
    "Sin nombre"

  return {
    ...raw,
    id: raw.id,
    event_id: raw.event_id ?? raw.eventId,
    eventId: raw.eventId ?? raw.event_id,
    member_id: raw.member_id ?? raw.memberId ?? memberRaw.id,
    memberId: raw.memberId ?? raw.member_id ?? memberRaw.id,
    member: {
      id: memberRaw.id ?? raw.member_id ?? raw.memberId ?? "",
      name: memberName,
      dni: memberRaw.dni ?? memberRaw.dni_user ?? "",
      cell: memberRaw.cell ?? "",
    },
    status: raw.status || "REGISTRADO",
    paidStatus,
    paid_status: paidStatus,
    amountPaid,
    amount_paid: amountPaid,
    qrCode,
    qr_code: qrCode,
    confirmedAt,
    confirmed_at: confirmedAt,
    sessionAttendance: normalizedSessions,
    session_attendance: normalizedSessions,
    receiptUrl,
    receipt_url: receiptUrl,
    notes: raw.notes ?? null,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

function normalizeFinancialSummary(raw: any): FinancialSummary {
  const dist = raw?.distribution || {}
  return {
    total_expected: Number(raw?.total_expected ?? 0),
    total_collected: Number(raw?.total_collected ?? 0),
    total_pending: Number(raw?.total_pending ?? 0),
    collection_percentage: Number(raw?.collection_percentage ?? 0),
    distribution: {
      full: Number(dist.full ?? 0),
      partial: Number(dist.partial ?? 0),
      pending: Number(dist.pending ?? 0),
      exempt: Number(dist.exempt ?? 0),
    },
  }
}

export const eventAttendanceService = {
  /**
   * Obtiene todos los asistentes registrados en un evento
   */
  async getAttendees(eventId: string | number): Promise<Attendee[]> {
    const response = await axiosInstance.get<ApiResponse<any[]>>(
      API_ENDPOINTS.EVENTS.ATTENDEES(eventId)
    )
    const list = response.data?.data || []
    return list.map(normalizeAttendee)
  },

  /**
   * Registra un miembro como asistente del evento.
   * Usa FormData si se adjunta receiptFile (campo `receipt`), o JSON si no.
   */
  async registerAttendee(
    eventId: string | number,
    data: RegisterAttendeeData
  ): Promise<Attendee> {
    if (data.receiptFile) {
      const formData = new FormData()
      formData.append("member_id", String(data.memberId))
      if (data.paidStatus) {
        formData.append("paid_status", data.paidStatus)
      }
      if (data.amountPaid !== undefined && data.amountPaid !== null) {
        formData.append("amount_paid", String(data.amountPaid))
      }
      if (data.notes !== undefined && data.notes.trim() !== "") {
        formData.append("notes", data.notes.trim())
      }
      formData.append("receipt", data.receiptFile)

      const response = await axiosInstance.post<ApiResponse<any>>(
        API_ENDPOINTS.EVENTS.ATTENDEES(eventId),
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            "X-Silent": "true",
          },
        }
      )
      return normalizeAttendee(response.data?.data)
    }

    const payload: Record<string, any> = {
      member_id: data.memberId,
    }
    if (data.paidStatus) {
      payload.paid_status = data.paidStatus
    }
    if (data.amountPaid !== undefined && data.amountPaid !== null) {
      payload.amount_paid = Number(data.amountPaid)
    }
    if (data.notes !== undefined && data.notes.trim() !== "") {
      payload.notes = data.notes.trim()
    }

    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.ATTENDEES(eventId),
      payload,
      {
        headers: {
          "X-Silent": "true",
        },
      }
    )
    return normalizeAttendee(response.data?.data)
  },

  /**
   * Elimina la inscripción de un asistente del evento
   */
  async deleteAttendee(
    eventId: string | number,
    attendanceId: string | number
  ): Promise<void> {
    await axiosInstance.delete(
      API_ENDPOINTS.EVENTS.ATTENDEE_DETAIL(eventId, attendanceId),
      {
        headers: {
          "X-Silent": "true",
        },
      }
    )
  },

  /**
   * Registra un pago (COMPLETO, PARCIAL o EXONERADO) para un asistente usando FormData
   */
  async registerPayment(
    eventId: string | number,
    attendanceId: string | number,
    data: RegisterPaymentPayload
  ): Promise<Attendee> {
    const formData = new FormData()
    formData.append("type", data.type)
    formData.append("amount", String(Number(data.amount || 0)))
    if (data.notes !== undefined && data.notes.trim() !== "") {
      formData.append("notes", data.notes.trim())
    }
    if (data.receiptFile) {
      formData.append("receipt", data.receiptFile)
    }

    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.ATTENDEE_PAYMENTS(eventId, attendanceId),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
          "X-Silent": "true",
        },
      }
    )
    return normalizeAttendee(response.data?.data)
  },

  /**
   * Obtiene el resumen financiero del evento
   */
  async getFinancialSummary(eventId: string | number): Promise<FinancialSummary> {
    const response = await axiosInstance.get<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.FINANCIAL_SUMMARY(eventId)
    )
    return normalizeFinancialSummary(response.data?.data)
  },

  /**
   * Obtiene o genera el código QR de un asistente
   */
  async getAttendeeQR(
    eventId: string | number,
    attendanceId: string | number
  ): Promise<AttendeeQRResponse> {
    const response = await axiosInstance.get<ApiResponse<AttendeeQRResponse>>(
      API_ENDPOINTS.EVENTS.ATTENDEE_QR(eventId, attendanceId)
    )
    const data = response.data?.data
    return {
      qr_code: data?.qr_code ?? "",
      qr_data_url: data?.qr_data_url ?? "",
      attendee_id: data?.attendee_id ?? attendanceId,
      member_name: data?.member_name ?? "",
    }
  },

  /**
   * Realiza el check-in de un asistente en una sesión del evento
   */
  async checkInSession(
    eventId: string | number,
    sessionId: string | number,
    payload: SessionCheckInPayload
  ): Promise<SessionCheckInResponse> {
    const response = await axiosInstance.post<ApiResponse<any>>(
      API_ENDPOINTS.EVENTS.SESSION_CHECK_IN(eventId, sessionId),
      payload
    )
    const data = response.data?.data
    return {
      attendee: normalizeAttendee(data?.attendee),
      check_in: normalizeSessionAttendance(data?.check_in || {}),
    }
  },
}
