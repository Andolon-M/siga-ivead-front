// Enums según la API del backend
export type RecurrenceType = "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "CUSTOM"

export type DayOfWeek =
  | "DOMINGO"
  | "LUNES"
  | "MARTES"
  | "MIERCOLES"
  | "JUEVES"
  | "VIERNES"
  | "SABADO"

export type ServiceRole =
  | "DIACONADO"
  | "UJIER"
  | "DIRECTOR_CULTO"
  | "LIDER_ORACION"
  | "MULTIMEDIA"
  | "MUSICA"
  | "SONIDO"
  | "NINOS"
  | "OTRO"

export type SessionStatus = "PLANIFICADO" | "ACTIVO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO"

// Interfaces principales
export interface MinistryRef {
  id: string
  name: string
}

export interface VenueRef {
  id: string
  name: string
  capacity?: number | null
  is_virtual?: boolean
}

export interface SpecialServiceTypeRef {
  id: string
  name: string
  slug: string
  badge_color?: string | null
  default_image_url?: string | null
  notification_key?: string | null
}

export interface RecurringMeeting {
  id: string
  name: string
  description?: string | null
  recurrence_type: RecurrenceType
  day_of_week?: DayOfWeek | null
  days_of_week?: DayOfWeek[] | null
  start_time: string
  duration_minutes: number
  location: string
  venue_id?: string | number | null
  venue_name?: string | null
  venue?: VenueRef | null
  meet_link?: string | null
  meet_link_mode?: "SHARED" | "PER_SESSION"
  weekly_reminder_enabled?: boolean
  weekly_reminder_day?: DayOfWeek | null
  weekly_reminder_time?: string | null
  weekly_reminder_template_key?: string | null
  weekly_reminder_last_sent_at?: string | null
  ministry_id?: string | null
  ministry?: MinistryRef | null
  is_active: boolean
  created_at?: string
  required_roles_count?: number
  sessions_count?: number
}

export interface RequiredRole {
  id: string
  role: ServiceRole
  quantity: number
  is_required: boolean
  description?: string | null
}

export interface MeetingSession {
  id: string
  recurring_meeting_id?: string | null
  // El backend devuelve "recurring_meetings" (plural)
  recurring_meetings?: {
    id: string
    name: string
    location: string
    duration_minutes?: number
    recurrence_type?: RecurrenceType
    description?: string | null
    start_time?: string
    day_of_week?: DayOfWeek
    venue_id?: string | number | null
    venue?: VenueRef | null
  } | null
  venue_id?: string | number | null
  venue?: VenueRef | null
  special_type_id?: string | number | null
  special_type?: SpecialServiceTypeRef | null
  special_image_url?: string | null
  session_date: string
  start_time: string
  end_time: string
  status: SessionStatus
  is_santa_cena?: boolean
  actual_attendance?: number | null
  notes?: string | null
  assignments_count?: number
  attendances_count?: number
  created_at?: string
}

export interface MemberRef {
  id: string
  name: string
  last_name?: string
  cell?: string
}

export interface ServiceAssignment {
  id: string
  meeting_session_id: string
  required_role_id: string
  required_role?: {
    id: string
    role: ServiceRole
    description?: string | null
  }
  member_id: string
  member?: MemberRef
  notes?: string | null
}

// DTOs para crear/actualizar
export interface CreateRecurringMeetingRequest {
  name: string
  description?: string
  recurrence_type: RecurrenceType
  day_of_week?: DayOfWeek
  days_of_week?: DayOfWeek[] | null
  start_time: string
  duration_minutes: number
  location: string
  venue_id?: string | number | null
  ministry_id?: string
  is_active?: boolean
}

export interface UpdateRecurringMeetingRequest {
  name?: string
  description?: string
  recurrence_type?: RecurrenceType
  day_of_week?: DayOfWeek
  days_of_week?: DayOfWeek[] | null
  start_time?: string
  duration_minutes?: number
  location?: string
  venue_id?: string | number | null
  meet_link?: string | null
  meet_link_mode?: "SHARED" | "PER_SESSION"
  weekly_reminder_enabled?: boolean
  weekly_reminder_day?: DayOfWeek | null
  weekly_reminder_time?: string | null
  weekly_reminder_template_key?: string | null
  ministry_id?: string
  is_active?: boolean
}

export interface CreateRequiredRoleRequest {
  role: ServiceRole
  quantity: number
  is_required?: boolean
  description?: string
}

export interface UpdateRequiredRoleRequest {
  role?: ServiceRole
  quantity?: number
  is_required?: boolean
  description?: string
}

export interface GenerateSessionsRequest {
  recurring_meeting_id: string
  year: number
  month: number
}

export interface CreateSessionRequest {
  recurring_meeting_id?: string
  venue_id?: string | number | null
  special_type_id?: string | number | null
  special_image_url?: string | null
  session_date: string
  start_time: string
  end_time: string
  is_santa_cena?: boolean
  notes?: string
  linked_entry_id?: string | number | null
  override_conflict?: boolean
  conflict_override_reason?: string
}

export interface UpdateSessionRequest {
  venue_id?: string | number | null
  special_type_id?: string | number | null
  special_image_url?: string | null
  session_date?: string
  start_time?: string
  end_time?: string
  status?: SessionStatus
  is_santa_cena?: boolean
  actual_attendance?: number | null
  notes?: string
  linked_entry_id?: string | number | null
  override_conflict?: boolean
  conflict_override_reason?: string
}

export interface CreateAssignmentRequest {
  required_role_id: string
  member_id: string
  notes?: string
}

// Filtros
export interface RecurringMeetingFilters {
  is_active?: boolean
  recurrence_type?: RecurrenceType
  day_of_week?: DayOfWeek
  ministry_id?: string
  limit?: number
  offset?: number
}

export interface SessionFilters {
  recurring_meeting_id?: string
  status?: SessionStatus
  date_from?: string
  date_to?: string
  limit?: number
  offset?: number
}

// Respuestas de la API
export interface ApiResponse<T> {
  status: number
  message: string
  data: T
}

export interface MeetingsListResponse {
  total: number
  meetings: RecurringMeeting[]
}

export interface SessionsListResponse {
  total: number
  sessions: MeetingSession[]
}

export interface RolesListResponse {
  total: number
  roles: RequiredRole[]
}

export interface AssignmentsListResponse {
  total: number
  assignments: ServiceAssignment[]
}

export interface RecurringMeetingStats {
  total: number
  active: number
  inactive: number
  byType?: { recurrence_type: string; _count: number }[]
}

// ========== Repertorio de Canciones en la Sesión ==========
import type { Song, MusicalKey } from "@/modules/songs/types"

export interface MeetingSessionSongItem {
  id: string
  session_id: string
  song_id: string
  order: number
  custom_key?: MusicalKey | null
  notes?: string | null
  created_at?: string
  updated_at?: string
  song: Song
}

export interface CreateSessionSongRequest {
  song_id: string
  order?: number
  custom_key?: MusicalKey | null
  notes?: string | null
}

export interface UpdateSessionSongRequest {
  order?: number
  custom_key?: MusicalKey | null
  notes?: string | null
}

export interface SessionSongsListResponse {
  songs: MeetingSessionSongItem[]
}

export interface PublicSetlistSessionInfo {
  id: string
  session_date: string
  start_time: string
  end_time: string
  meeting_name: string
  location?: string | null
}

export interface PublicSetlistResponse {
  session: PublicSetlistSessionInfo
  songs: MeetingSessionSongItem[]
}

