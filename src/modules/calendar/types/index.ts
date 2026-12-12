export type CalendarSourceType =
  | "CULTO"
  | "EVENTO"
  | "VOLUNTARIADO"
  | "REUNION_INTERNA"

export type CalendarBlockingLevel =
  | "EXCLUSIVO"
  | "ESPACIO_COMPLETO"
  | "COMPARTIDO"
  | "INFORMATIVO"

export type CalendarVisibility = "PUBLICA" | "RESTRINGIDA"

export type CalendarEventStatus =
  | "PLANIFICADO"
  | "ACTIVO"
  | "EN_CURSO"
  | "FINALIZADO"
  | "CANCELADO"

export type CalendarViewMode = "month" | "week" | "day"

export interface CalendarVenueRef {
  id: string
  name: string
  description?: string | null
  capacity?: number | null
  is_virtual?: boolean
  is_active?: boolean
}

export interface CalendarMinistryRef {
  id: string
  name: string
  description?: string | null
}

export interface CalendarUserRef {
  id: string
  email: string
}

export interface CalendarLinkedEntryRef {
  id: string
  title: string
  source_type: CalendarSourceType
  source_sub_type?: string | null
  source_id?: string | null
  start_at: string
  end_at: string
  venue_id?: string | null
  blocking_level: CalendarBlockingLevel
  visibility: CalendarVisibility
  status: CalendarEventStatus
  venue?: {
    id: string
    name: string
  } | null
  ministry?: {
    id: string
    name: string
  } | null
}

export interface CalendarEntry {
  id: string
  source_type: CalendarSourceType
  source_id: string | null
  source_sub_type: string | null
  event_id?: string | null
  title: string
  description: string | null
  image_url: string | null
  badge_label: string | null
  badge_color: string | null
  is_featured_on_landing: boolean
  start_at: string
  end_at: string
  venue_id: string | null
  external_location: string | null
  expected_attendees: number | null
  ministry_id: string | null
  blocking_level: CalendarBlockingLevel
  visibility: CalendarVisibility
  allowed_member_statuses: string[] | null
  status: CalendarEventStatus
  linked_entry_id: string | null
  conflict_override_by: string | null
  conflict_override_reason: string | null
  created_by: string | null
  created_at?: string | null
  updated_at?: string | null
  venue?: CalendarVenueRef | null
  ministry?: CalendarMinistryRef | null
  linked_entry?: CalendarLinkedEntryRef | null
  child_entries?: CalendarLinkedEntryRef[]
  override_user?: CalendarUserRef | null
  creator?: CalendarUserRef | null
}

export interface CalendarEntriesFilters {
  from?: string
  to?: string
  source_type?: CalendarSourceType
  venue_id?: string
  ministry_id?: string
  status?: CalendarEventStatus
  visibility?: CalendarVisibility
}

export interface CalendarConflictItem {
  id: string
  title: string
  source_type: CalendarSourceType
  start_at: string
  end_at: string
  blocking_level: CalendarBlockingLevel
  venue_name: string | null
  reason: string
}

export interface CheckConflictsRequest {
  start_at: string
  end_at: string
  venue_id?: string | null
  blocking_level?: CalendarBlockingLevel
  expected_attendees?: number | null
  exclude_source?: {
    source_type: CalendarSourceType
    source_id: string
    source_sub_type?: string | null
  } | null
  exclude_entry_id?: string | null
  linked_entry_id?: string | null
}

export interface CheckConflictsResponse {
  has_blocking_conflicts: boolean
  has_warnings: boolean
  conflicts: CalendarConflictItem[]
  warnings: CalendarConflictItem[]
}

export interface LinkCalendarEntryRequest {
  linked_entry_id?: string | null
  blocking_level?: CalendarBlockingLevel
  is_featured_on_landing?: boolean
  conflict_override_reason?: string | null
}

export interface CalendarApiResponse<T> {
  status: number
  message: string
  data: T
}

export const SOURCE_TYPE_LABELS: Record<CalendarSourceType, string> = {
  CULTO: "Cultos",
  EVENTO: "Eventos",
  VOLUNTARIADO: "Voluntariado",
  REUNION_INTERNA: "Reuniones Internas",
}

export const SOURCE_TYPE_SINGULAR_LABELS: Record<CalendarSourceType, string> = {
  CULTO: "Culto",
  EVENTO: "Evento",
  VOLUNTARIADO: "Voluntariado",
  REUNION_INTERNA: "Reunión Interna",
}

export const BLOCKING_LEVEL_LABELS: Record<CalendarBlockingLevel, string> = {
  EXCLUSIVO: "Exclusivo",
  ESPACIO_COMPLETO: "Espacio completo",
  COMPARTIDO: "Compartido",
  INFORMATIVO: "Informativo",
}

export const BLOCKING_LEVEL_DESCRIPTIONS: Record<CalendarBlockingLevel, string> = {
  EXCLUSIVO: "Bloquea toda la iglesia y sus espacios durante el horario.",
  ESPACIO_COMPLETO: "Reserva el espacio seleccionado de forma exclusiva.",
  COMPARTIDO: "Permite otras actividades simultáneas dentro de la capacidad del espacio.",
  INFORMATIVO: "Solo informativo; no genera bloqueos de espacio ni horario.",
}

export const VISIBILITY_LABELS: Record<CalendarVisibility, string> = {
  PUBLICA: "Pública",
  RESTRINGIDA: "Restringida",
}

export const CALENDAR_STATUS_LABELS: Record<CalendarEventStatus, string> = {
  PLANIFICADO: "Planificado",
  ACTIVO: "Activo",
  EN_CURSO: "En curso",
  FINALIZADO: "Finalizado",
  CANCELADO: "Cancelado",
}

export const MEMBER_STATUS_LABELS: Record<string, string> = {
  VISITANTE: "Visitantes",
  ASISTENTE: "Asistentes",
  ACTIVO: "Miembros activos",
  INACTIVO: "Inactivos",
}
