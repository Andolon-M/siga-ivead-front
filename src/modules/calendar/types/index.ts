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

export type CalendarAudienceTargetType =
  | "MEMBER_STATUS"
  | "MINISTRY"
  | "MINISTRY_ROLE"
  | "SYSTEM_ROLE"
  | "MEMBER"

export type CalendarAttendanceStatus =
  | "CONVOCADO"
  | "CONFIRMADO"
  | "ASISTIO"
  | "AUSENTE"
  | "EXCUSADO"

export type ReminderStatus =
  | "PENDIENTE"
  | "PROCESANDO"
  | "ENVIADO"
  | "FALLIDO"
  | "CANCELADO"

export interface CalendarReminderItem {
  id: string
  entry_id: string
  offset_minutes: number
  notification_key: string
  status: ReminderStatus
  locked_at: string | null
  sent_at: string | null
  attempts: number
  last_error: string | null
  _count?: {
    logs: number
  }
}

export interface ReminderConfigInput {
  offset_minutes: number
  notification_key: string
}

export interface CalendarAudienceRule {
  id?: string
  entry_id?: string
  target_type: CalendarAudienceTargetType
  target_value: string
  created_at?: string | null
  label?: string | null
}

export interface CalendarAttendanceMemberRef {
  id: string
  name: string
  last_name?: string | null
  dni_user?: string | null
  dni?: string | null
  cell?: string | null
  status?: string | null
  user_email?: string | null
}

export interface CalendarAttendanceRecord {
  id: string
  entry_id: string
  member_id: string
  status: CalendarAttendanceStatus
  qr_code: string | null
  check_in_time: string | null
  notes: string | null
  created_at?: string | null
  updated_at?: string | null
  member?: CalendarAttendanceMemberRef | null
}

export interface CalendarAttendanceSummary {
  total: number
  CONVOCADO: number
  CONFIRMADO: number
  ASISTIO: number
  AUSENTE: number
  EXCUSADO: number
}

export interface CalendarAudiencePreviewResponse {
  count: number
  members: CalendarAttendanceMemberRef[]
}

export interface CalendarAttendanceResponse {
  entry_id: string
  summary: CalendarAttendanceSummary
  records: CalendarAttendanceRecord[]
}

export interface SyncConvocadosResponse {
  added: number
  total: number
  summary: CalendarAttendanceSummary
  records: CalendarAttendanceRecord[]
}

export interface CalendarAttendanceQrResponse {
  entry_id: string
  member_id: string
  qr_code: string
  qr_data_url: string
  status: CalendarAttendanceStatus
  member?: CalendarAttendanceMemberRef | null
}

export interface CalendarCheckInResponse {
  attendee?: CalendarAttendanceRecord | null
  check_in?: {
    id?: string | number
    status?: string
    check_in_time?: string | null
  } | null
  check_in_time?: string | null
}

export interface CreateInternalMeetingRequest {
  source_type?: "REUNION_INTERNA"
  title: string
  description?: string | null
  start_at: string
  end_at: string
  venue_id?: string | number | null
  external_location?: string | null
  meet_link?: string | null
  google_event_id?: string | null
  blocking_level?: CalendarBlockingLevel
  expected_attendees?: number | null
  ministry_id?: string | number | null
  visibility?: CalendarVisibility
  status?: CalendarEventStatus
  audience_rules?: Array<{
    target_type: CalendarAudienceTargetType
    target_value: string
  }>
  reminders?: ReminderConfigInput[]
  linked_entry_id?: string | number | null
  override_conflict?: boolean
  conflict_override_reason?: string | null
}

export type UpdateInternalMeetingRequest = Partial<CreateInternalMeetingRequest>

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
  meet_link?: string | null
  google_event_id?: string | null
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
  audience_rules?: CalendarAudienceRule[]
  reminders?: CalendarReminderItem[]
  _count?: {
    attendances: number
  }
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

export const AUDIENCE_TARGET_TYPE_LABELS: Record<CalendarAudienceTargetType, string> = {
  MEMBER_STATUS: "Estado de miembro",
  MINISTRY: "Ministerio",
  MINISTRY_ROLE: "Rol de ministerio",
  SYSTEM_ROLE: "Rol del sistema",
  MEMBER: "Miembro específico",
}

export interface CalendarMetaMinistryRole {
  id: string
  ministry_id: string
  name: string
  is_leader: boolean
  notify_by_default: boolean
  ministry?: {
    id: string
    name: string
  } | null
}

export interface CalendarMetaSystemRole {
  id: string
  name: string
}

export interface CalendarMetaResponse {
  venues: CalendarVenueRef[]
  ministries: CalendarMinistryRef[]
  ministry_roles: CalendarMetaMinistryRole[]
  system_roles: CalendarMetaSystemRole[]
  manageable_ministry_ids: string[]
}

export const ATTENDANCE_STATUS_LABELS: Record<CalendarAttendanceStatus, string> = {
  CONVOCADO: "Convocado",
  CONFIRMADO: "Confirmado",
  ASISTIO: "Asistió",
  AUSENTE: "Ausente",
  EXCUSADO: "Excusado",
}

export const REMINDER_STATUS_LABELS: Record<ReminderStatus, string> = {
  PENDIENTE: "Pendiente",
  PROCESANDO: "Procesando",
  ENVIADO: "Enviado",
  FALLIDO: "Fallido",
  CANCELADO: "Cancelado",
}
