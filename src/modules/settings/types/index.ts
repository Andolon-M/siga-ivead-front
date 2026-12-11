// ========== Tipos comunes de Configuración del Sistema ==========

export interface SettingsApiResponse<T> {
  status: number
  message: string
  data: T
}

export type SettingsMemberStatus = "VISITANTE" | "ASISTENTE" | "ACTIVO" | "INACTIVO"

export const MEMBER_STATUS_OPTIONS: ReadonlyArray<{
  value: SettingsMemberStatus
  label: string
  description: string
}> = [
  {
    value: "VISITANTE",
    label: "Visitante",
    description: "Personas nuevas o invitados ocasionales",
  },
  {
    value: "ASISTENTE",
    label: "Asistente",
    description: "Personas que asisten con regularidad",
  },
  {
    value: "ACTIVO",
    label: "Miembro Activo",
    description: "Miembros activos de la congregación",
  },
  {
    value: "INACTIVO",
    label: "Inactivo",
    description: "Miembros temporalmente inactivos",
  },
]

// ========== 1. Espacios / Venues ==========

export interface Venue {
  id: string
  name: string
  description: string | null
  capacity: number | null
  is_virtual: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  deleted_at?: string | null
}

export interface CreateVenueRequest {
  name: string
  description?: string | null
  capacity?: number | null
  is_virtual?: boolean
  is_active?: boolean
}

export interface UpdateVenueRequest {
  name?: string
  description?: string | null
  capacity?: number | null
  is_virtual?: boolean
  is_active?: boolean
}

// ========== 2. Tipos de Cultos Especiales ==========

export interface SpecialServiceType {
  id: string
  name: string
  slug: string
  description: string | null
  default_image_url: string | null
  badge_color: string | null
  default_reminder_offset_minutes: number | null
  notification_key: string | null
  default_is_public: boolean
  default_audience_statuses: SettingsMemberStatus[] | null
  show_in_landing: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  deleted_at?: string | null
}

export interface CreateSpecialServiceTypeRequest {
  name: string
  slug?: string | null
  description?: string | null
  default_image_url?: string | null
  imageFile?: File | null
  badge_color?: string | null
  default_reminder_offset_minutes?: number | null
  notification_key?: string | null
  default_is_public?: boolean
  default_audience_statuses?: SettingsMemberStatus[] | null
  show_in_landing?: boolean
  is_active?: boolean
}

export interface UpdateSpecialServiceTypeRequest {
  name?: string
  slug?: string
  description?: string | null
  default_image_url?: string | null
  imageFile?: File | null
  remove_image?: boolean
  badge_color?: string | null
  default_reminder_offset_minutes?: number | null
  notification_key?: string | null
  default_is_public?: boolean
  default_audience_statuses?: SettingsMemberStatus[] | null
  show_in_landing?: boolean
  is_active?: boolean
}

// ========== 3. Roles de Ministerios ==========

export interface MinistryRoleSummaryMinistry {
  id: string
  name: string
}

export interface MinistryRoleItem {
  id: string
  ministry_id: string
  name: string
  description: string | null
  is_leader: boolean
  notify_by_default: boolean
  created_at: string
  updated_at: string
  deleted_at?: string | null
  ministry?: MinistryRoleSummaryMinistry | null
  _count?: {
    members: number
  }
}

export interface CreateMinistryRoleRequest {
  ministry_id: string | number
  name: string
  description?: string | null
  is_leader?: boolean
  notify_by_default?: boolean
}

export interface UpdateMinistryRoleRequest {
  ministry_id?: string | number
  name?: string
  description?: string | null
  is_leader?: boolean
  notify_by_default?: boolean
}

export interface DeleteMinistryRoleResponse {
  id: string
  unassigned_members_count: number
}

// ========== 4. Tokens de Integración / SARA ==========

export interface ApiTokenCreator {
  id: string
  email: string
}

export interface ApiServiceToken {
  id: string
  service_name: string
  description: string | null
  token_prefix: string
  is_active: boolean
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
  creator?: ApiTokenCreator | null
}

export interface CreatedApiServiceToken extends ApiServiceToken {
  plain_token: string
}

export interface CreateApiTokenRequest {
  service_name: string
  description?: string | null
}
