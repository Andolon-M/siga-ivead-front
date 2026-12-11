export type EventStatus = "PLANIFICADO" | "ACTIVO" | "FINALIZADO" | "CANCELADO"

export type AttendeeStatus = "REGISTRADO" | "CONFIRMADO" | "ASISTIO" | "AUSENTE" | "CANCELADO"

export type PaymentStatus = "PENDIENTE" | "PARCIAL" | "COMPLETO" | "EXONERADO"

export type PaymentType = "COMPLETO" | "PARCIAL"

/**
 * Reglas de transición de estado del backend
 */
export const VALID_STATUS_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  PLANIFICADO: ["ACTIVO", "CANCELADO"],
  ACTIVO: ["FINALIZADO", "CANCELADO"],
  FINALIZADO: [],
  CANCELADO: [],
}

export function isValidStatusTransition(currentStatus: EventStatus, newStatus: EventStatus): boolean {
  if (currentStatus === newStatus) return true
  return VALID_STATUS_TRANSITIONS[currentStatus]?.includes(newStatus) || false
}

export function getAvailableStatusTransitions(currentStatus: EventStatus): EventStatus[] {
  return VALID_STATUS_TRANSITIONS[currentStatus] || []
}

export interface Member {
  id: number | string
  name: string
  dni: string
  cell: string
}

export interface Event {
  id: number | string
  title: string
  description: string
  location: string
  max_capacity?: number | null
  capacity?: number // alias de max_capacity
  status: EventStatus
  responsible_id?: string | number
  responsible_email?: string | null
  responsible?: string // alias de responsible_email
  image_url?: string | null
  imageUrl?: string | null // alias de image_url
  has_price?: boolean
  hasPrice?: boolean // alias de has_price
  price?: number | null
  ministry_id?: string | number | null
  ministry_name?: string | null
  ministry?: string // alias de ministry_name
  created_at?: string
  updated_at?: string
  current_attendees?: number | string
  registered?: number // alias de current_attendees
  sessions_count?: number
  next_session_date?: string | null
  date?: string
  time?: string
}

export interface EventFilters {
  status?: EventStatus
  responsible_id?: string | number
  ministry_id?: string | number
  has_price?: boolean
  limit?: number
  offset?: number
}

export interface EventStats {
  total_events: number
  planned_events: number
  active_events: number
  finished_events: number
  cancelled_events: number
  paid_events: number
  free_events: number
}

export interface CreateEventRequest {
  title: string
  description: string
  location: string
  max_capacity?: number
  image_url?: string
  has_price?: boolean
  price?: number
  ministry_id?: string | number
}

export type CreateEventData = CreateEventRequest & {
  // Campos opcionales usados en formularios UI
  date?: string
  time?: string
  capacity?: number
  ministry?: string
  hasPrice?: boolean
}

export interface UpdateEventRequest {
  title?: string
  description?: string
  location?: string
  max_capacity?: number
  status?: EventStatus
  image_url?: string
  has_price?: boolean
  price?: number
  ministry_id?: string | number
}

export type UpdateEventData = UpdateEventRequest & {
  responsible?: string
  capacity?: number
  ministry?: string
  hasPrice?: boolean
  date?: string
  time?: string
}

export interface ApiResponse<T> {
  status: number
  message: string
  data: T
}

export interface EventSession {
  id: number | string
  event_id?: number | string
  eventId?: number | string
  title: string
  startDate: string
  endDate: string
  start_date?: string
  end_date?: string
  location: string
  capacity: number
  registered: number
  attendance_count?: number
  created_at?: string
  updated_at?: string
}

export interface SessionAttendance {
  sessionId: number | string
  session_id?: number | string
  status: "ASISTIO" | "AUSENTE"
  checkInTime?: string
  check_in_time?: string
}

export interface Attendee {
  id: number | string
  event_id?: number | string
  eventId?: number | string
  member_id?: number | string
  memberId?: number | string
  member: Member
  status: AttendeeStatus
  paidStatus: PaymentStatus
  paid_status?: PaymentStatus
  amountPaid: number
  amount_paid?: number
  qrCode: string | null
  qr_code?: string | null
  confirmedAt: string | null
  confirmed_at?: string | null
  sessionAttendance: SessionAttendance[]
  session_attendance?: SessionAttendance[]
  receiptUrl?: string
  receipt_url?: string
  notes?: string | null
  created_at?: string
  updated_at?: string
}

export interface FinancialSummary {
  total_expected: number
  total_collected: number
  total_pending: number
  collection_percentage: number
  distribution: {
    full: number
    partial: number
    pending: number
    exempt: number
  }
}

export interface EventPayment {
  id: number | string
  amount: number
  payment_type: PaymentType
  receipt_url?: string | null
  notes?: string | null
  created_at: string
}

export interface CreateSessionData {
  title: string
  startDate: string
  endDate: string
  location: string
  capacity: number
}

export interface UpdateSessionData extends Partial<CreateSessionData> {}

export interface RegisterAttendeeData {
  memberId: number | string
  paidStatus?: PaymentStatus
  amountPaid?: number
  receiptFile?: File
  notes?: string
}

export interface PaymentData {
  attendeeId: number | string
  type: PaymentType
  amount: number
  receiptFile?: File
  notes?: string
}
