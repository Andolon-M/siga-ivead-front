import axios from "axios"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  ApiServiceToken,
  AvailableMetaTemplate,
  CreateApiTokenRequest,
  CreatedApiServiceToken,
  CreateMinistryRoleRequest,
  CreateNotificationTemplateRequest,
  CreateSpecialServiceTypeRequest,
  CreateVenueRequest,
  DeleteMinistryRoleResponse,
  MinistryRoleItem,
  NotificationTemplateMapping,
  ReminderLogItem,
  ReminderLogsFilters,
  ReminderLogsResponse,
  RunRemindersNowResponse,
  SettingsApiResponse,
  SettingsMemberStatus,
  SpecialServiceType,
  UpdateMinistryRoleRequest,
  UpdateNotificationTemplateRequest,
  UpdateSpecialServiceTypeRequest,
  UpdateVenueRequest,
  Venue,
} from "../types"

const VALID_MEMBER_STATUS_SET = new Set<string>([
  "VISITANTE",
  "ASISTENTE",
  "ACTIVO",
  "INACTIVO",
])

function normalizeAudienceStatuses(raw: unknown): SettingsMemberStatus[] | null {
  if (!Array.isArray(raw)) return null
  const valid = raw.filter(
    (item): item is SettingsMemberStatus =>
      typeof item === "string" && VALID_MEMBER_STATUS_SET.has(item)
  )
  return valid.length > 0 ? valid : null
}

function normalizeSpecialServiceType(raw: SpecialServiceType): SpecialServiceType {
  return {
    ...raw,
    id: String(raw.id),
    default_audience_statuses: normalizeAudienceStatuses(raw.default_audience_statuses),
  }
}

function normalizeNotificationTemplate(
  raw: NotificationTemplateMapping
): NotificationTemplateMapping {
  return {
    ...raw,
    id: String(raw.id),
    language: raw.language || "es_CO",
    default_offset_minutes:
      raw.default_offset_minutes !== null && raw.default_offset_minutes !== undefined
        ? Number(raw.default_offset_minutes)
        : null,
    variable_mapping:
      raw.variable_mapping && typeof raw.variable_mapping === "object"
        ? raw.variable_mapping
        : null,
    test_recipients: Array.isArray(raw.test_recipients)
      ? raw.test_recipients.map((item) => String(item))
      : null,
  }
}

function normalizeReminderLog(raw: ReminderLogItem): ReminderLogItem {
  return {
    ...raw,
    id: String(raw.id),
    reminder_id: String(raw.reminder_id),
    member_id: String(raw.member_id),
    reminder: raw.reminder
      ? {
          ...raw.reminder,
          id: String(raw.reminder.id),
          entry_id: String(raw.reminder.entry_id),
          offset_minutes: Number(raw.reminder.offset_minutes ?? 0),
          entry: raw.reminder.entry
            ? {
                ...raw.reminder.entry,
                id: String(raw.reminder.entry.id),
              }
            : null,
        }
      : null,
    member: raw.member
      ? {
          ...raw.member,
          id: String(raw.member.id),
        }
      : null,
  }
}

export const settingsService = {
  // ==================== ESPACIOS (VENUES) ====================

  async getVenues(onlyActive?: boolean): Promise<Venue[]> {
    const response = await axiosInstance.get<SettingsApiResponse<Venue[]>>(
      API_ENDPOINTS.SETTINGS.VENUES,
      {
        params: onlyActive !== undefined ? { only_active: onlyActive } : undefined,
      }
    )
    const list = response.data?.data
    return Array.isArray(list) ? list : []
  },

  async createVenue(data: CreateVenueRequest): Promise<Venue> {
    const payload: CreateVenueRequest = {
      name: data.name.trim(),
      description:
        data.description !== undefined && data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null,
      capacity: data.capacity ?? null,
      is_virtual: data.is_virtual ?? false,
      is_active: data.is_active ?? true,
    }

    const response = await axiosInstance.post<SettingsApiResponse<Venue>>(
      API_ENDPOINTS.SETTINGS.VENUES,
      payload
    )
    return response.data.data
  },

  async updateVenue(id: string | number, data: UpdateVenueRequest): Promise<Venue> {
    const payload: UpdateVenueRequest = {}

    if (data.name !== undefined) payload.name = data.name.trim()
    if (data.description !== undefined) {
      payload.description =
        data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null
    }
    if (data.capacity !== undefined) payload.capacity = data.capacity
    if (data.is_virtual !== undefined) payload.is_virtual = data.is_virtual
    if (data.is_active !== undefined) payload.is_active = data.is_active

    const response = await axiosInstance.put<SettingsApiResponse<Venue>>(
      API_ENDPOINTS.SETTINGS.VENUE_DETAIL(id),
      payload
    )
    return response.data.data
  },

  async deleteVenue(id: string | number): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.SETTINGS.VENUE_DETAIL(id))
  },

  // ==================== TIPOS DE CULTOS ESPECIALES ====================

  async getSpecialServiceTypes(onlyActive?: boolean): Promise<SpecialServiceType[]> {
    const response = await axiosInstance.get<SettingsApiResponse<SpecialServiceType[]>>(
      API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPES,
      {
        params: onlyActive !== undefined ? { only_active: onlyActive } : undefined,
      }
    )
    const list = response.data?.data
    return Array.isArray(list) ? list.map(normalizeSpecialServiceType) : []
  },

  async createSpecialServiceType(
    data: CreateSpecialServiceTypeRequest
  ): Promise<SpecialServiceType> {
    const isPublic = data.default_is_public ?? true
    const audienceStatuses = isPublic ? null : (data.default_audience_statuses ?? null)

    if (data.imageFile) {
      const formData = new FormData()
      formData.append("name", data.name.trim())

      if (data.slug !== undefined && data.slug !== null && data.slug.trim() !== "") {
        formData.append("slug", data.slug.trim())
      }
      if (data.description !== undefined) {
        formData.append("description", data.description?.trim() ?? "")
      }
      if (data.badge_color !== undefined && data.badge_color !== null) {
        formData.append("badge_color", data.badge_color.trim())
      }
      if (data.default_reminder_offset_minutes !== undefined) {
        formData.append(
          "default_reminder_offset_minutes",
          data.default_reminder_offset_minutes === null
            ? ""
            : String(data.default_reminder_offset_minutes)
        )
      }
      if (data.notification_key !== undefined) {
        formData.append("notification_key", data.notification_key?.trim() ?? "")
      }
      formData.append("default_is_public", String(Boolean(isPublic)))
      if (!isPublic && audienceStatuses && audienceStatuses.length > 0) {
        formData.append("default_audience_statuses", JSON.stringify(audienceStatuses))
      }
      if (data.show_in_landing !== undefined) {
        formData.append("show_in_landing", String(Boolean(data.show_in_landing)))
      }
      if (data.is_active !== undefined) {
        formData.append("is_active", String(Boolean(data.is_active)))
      }
      formData.append("image", data.imageFile)

      const response = await axiosInstance.post<SettingsApiResponse<SpecialServiceType>>(
        API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPES,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      )
      return normalizeSpecialServiceType(response.data.data)
    }

    const payload: Record<string, unknown> = {
      name: data.name.trim(),
      description:
        data.description !== undefined && data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null,
      default_is_public: Boolean(isPublic),
      default_audience_statuses: audienceStatuses,
      show_in_landing: data.show_in_landing ?? true,
      is_active: data.is_active ?? true,
    }

    if (data.slug !== undefined && data.slug !== null && data.slug.trim() !== "") {
      payload.slug = data.slug.trim()
    }
    if (data.default_image_url !== undefined) {
      payload.default_image_url = data.default_image_url?.trim() || null
    }
    if (data.badge_color !== undefined) {
      payload.badge_color = data.badge_color?.trim() || null
    }
    if (data.default_reminder_offset_minutes !== undefined) {
      payload.default_reminder_offset_minutes = data.default_reminder_offset_minutes
    }
    if (data.notification_key !== undefined) {
      payload.notification_key = data.notification_key?.trim() || null
    }

    const response = await axiosInstance.post<SettingsApiResponse<SpecialServiceType>>(
      API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPES,
      payload
    )
    return normalizeSpecialServiceType(response.data.data)
  },

  async updateSpecialServiceType(
    id: string | number,
    data: UpdateSpecialServiceTypeRequest
  ): Promise<SpecialServiceType> {
    if (data.imageFile) {
      const formData = new FormData()

      if (data.name !== undefined) {
        formData.append("name", data.name.trim())
      }
      if (data.slug !== undefined && data.slug.trim() !== "") {
        formData.append("slug", data.slug.trim())
      }
      if (data.description !== undefined) {
        formData.append("description", data.description?.trim() ?? "")
      }
      if (data.badge_color !== undefined) {
        formData.append("badge_color", data.badge_color?.trim() ?? "")
      }
      if (data.default_reminder_offset_minutes !== undefined) {
        formData.append(
          "default_reminder_offset_minutes",
          data.default_reminder_offset_minutes === null
            ? ""
            : String(data.default_reminder_offset_minutes)
        )
      }
      if (data.notification_key !== undefined) {
        formData.append("notification_key", data.notification_key?.trim() ?? "")
      }
      if (data.default_is_public !== undefined) {
        formData.append("default_is_public", String(Boolean(data.default_is_public)))
        if (!data.default_is_public) {
          formData.append(
            "default_audience_statuses",
            JSON.stringify(data.default_audience_statuses ?? [])
          )
        }
      } else if (data.default_audience_statuses !== undefined) {
        formData.append(
          "default_audience_statuses",
          data.default_audience_statuses === null
            ? ""
            : JSON.stringify(data.default_audience_statuses)
        )
      }
      if (data.show_in_landing !== undefined) {
        formData.append("show_in_landing", String(Boolean(data.show_in_landing)))
      }
      if (data.is_active !== undefined) {
        formData.append("is_active", String(Boolean(data.is_active)))
      }
      formData.append("image", data.imageFile)

      const response = await axiosInstance.put<SettingsApiResponse<SpecialServiceType>>(
        API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPE_DETAIL(id),
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      )
      return normalizeSpecialServiceType(response.data.data)
    }

    const payload: Record<string, unknown> = {}

    if (data.name !== undefined) payload.name = data.name.trim()
    if (data.slug !== undefined && data.slug.trim() !== "") {
      payload.slug = data.slug.trim()
    }
    if (data.description !== undefined) {
      payload.description =
        data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null
    }
    if (data.remove_image) {
      payload.remove_image = true
    } else if (data.default_image_url !== undefined) {
      payload.default_image_url = data.default_image_url?.trim() || null
    }
    if (data.badge_color !== undefined) {
      payload.badge_color = data.badge_color?.trim() || null
    }
    if (data.default_reminder_offset_minutes !== undefined) {
      payload.default_reminder_offset_minutes = data.default_reminder_offset_minutes
    }
    if (data.notification_key !== undefined) {
      payload.notification_key = data.notification_key?.trim() || null
    }
    if (data.default_is_public !== undefined) {
      payload.default_is_public = Boolean(data.default_is_public)
      if (data.default_is_public) {
        payload.default_audience_statuses = null
      } else if (data.default_audience_statuses !== undefined) {
        payload.default_audience_statuses = data.default_audience_statuses
      }
    } else if (data.default_audience_statuses !== undefined) {
      payload.default_audience_statuses = data.default_audience_statuses
    }
    if (data.show_in_landing !== undefined) {
      payload.show_in_landing = Boolean(data.show_in_landing)
    }
    if (data.is_active !== undefined) {
      payload.is_active = Boolean(data.is_active)
    }

    const response = await axiosInstance.put<SettingsApiResponse<SpecialServiceType>>(
      API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPE_DETAIL(id),
      payload
    )
    return normalizeSpecialServiceType(response.data.data)
  },

  async deleteSpecialServiceType(id: string | number): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPE_DETAIL(id))
  },

  // ==================== ROLES DE MINISTERIOS ====================

  async getMinistryRoles(ministryId?: string | number): Promise<MinistryRoleItem[]> {
    const hasMinistryId =
      ministryId !== undefined && ministryId !== null && String(ministryId).trim() !== ""

    const response = await axiosInstance.get<SettingsApiResponse<MinistryRoleItem[]>>(
      API_ENDPOINTS.SETTINGS.MINISTRY_ROLES,
      {
        params: hasMinistryId ? { ministry_id: String(ministryId) } : undefined,
      }
    )
    const list = response.data?.data
    return Array.isArray(list) ? list : []
  },

  async createMinistryRole(data: CreateMinistryRoleRequest): Promise<MinistryRoleItem> {
    const payload: CreateMinistryRoleRequest = {
      ministry_id:
        data.ministry_id !== null &&
        data.ministry_id !== undefined &&
        String(data.ministry_id).trim() !== ""
          ? String(data.ministry_id)
          : null,
      name: data.name.trim(),
      description:
        data.description !== undefined && data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null,
      is_leader: data.is_leader ?? false,
      notify_by_default: data.notify_by_default ?? true,
    }

    const response = await axiosInstance.post<SettingsApiResponse<MinistryRoleItem>>(
      API_ENDPOINTS.SETTINGS.MINISTRY_ROLES,
      payload
    )
    return response.data.data
  },

  async updateMinistryRole(
    id: string | number,
    data: UpdateMinistryRoleRequest
  ): Promise<MinistryRoleItem> {
    const payload: Record<string, unknown> = {}

    if (data.ministry_id !== undefined) {
      payload.ministry_id =
        data.ministry_id !== null && String(data.ministry_id).trim() !== ""
          ? String(data.ministry_id)
          : null
    }
    if (data.name !== undefined) payload.name = data.name.trim()
    if (data.description !== undefined) {
      payload.description =
        data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null
    }
    if (data.is_leader !== undefined) payload.is_leader = Boolean(data.is_leader)
    if (data.notify_by_default !== undefined) {
      payload.notify_by_default = Boolean(data.notify_by_default)
    }

    const response = await axiosInstance.put<SettingsApiResponse<MinistryRoleItem>>(
      API_ENDPOINTS.SETTINGS.MINISTRY_ROLE_DETAIL(id),
      payload
    )
    return response.data.data
  },

  async deleteMinistryRole(id: string | number): Promise<DeleteMinistryRoleResponse | null> {
    const response = await axiosInstance.delete<
      SettingsApiResponse<DeleteMinistryRoleResponse | null>
    >(API_ENDPOINTS.SETTINGS.MINISTRY_ROLE_DETAIL(id))
    return response.data?.data ?? null
  },

  // ==================== TOKENS DE INTEGRACIÓN / SARA ====================

  async getApiTokens(): Promise<ApiServiceToken[]> {
    const response = await axiosInstance.get<SettingsApiResponse<ApiServiceToken[]>>(
      API_ENDPOINTS.SETTINGS.API_TOKENS
    )
    const list = response.data?.data
    return Array.isArray(list) ? list : []
  },

  async createApiToken(data: CreateApiTokenRequest): Promise<CreatedApiServiceToken> {
    const payload = {
      service_name: data.service_name.trim(),
      description:
        data.description !== undefined && data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null,
    }

    const response = await axiosInstance.post<SettingsApiResponse<CreatedApiServiceToken>>(
      API_ENDPOINTS.SETTINGS.API_TOKENS,
      payload
    )
    return response.data.data
  },

  async revokeApiToken(id: string | number): Promise<ApiServiceToken> {
    const response = await axiosInstance.patch<SettingsApiResponse<ApiServiceToken>>(
      API_ENDPOINTS.SETTINGS.API_TOKEN_REVOKE(id)
    )
    return response.data.data
  },

  async rotateApiToken(id: string | number): Promise<CreatedApiServiceToken> {
    const response = await axiosInstance.post<SettingsApiResponse<CreatedApiServiceToken>>(
      API_ENDPOINTS.SETTINGS.API_TOKEN_ROTATE(id)
    )
    return response.data.data
  },

  // ==================== PLANTILLAS Y RECORDATORIOS WHATSAPP ====================

  async getNotificationTemplates(isActive?: boolean): Promise<NotificationTemplateMapping[]> {
    const response = await axiosInstance.get<SettingsApiResponse<NotificationTemplateMapping[]>>(
      API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATES,
      {
        params: isActive !== undefined ? { is_active: isActive } : undefined,
      }
    )
    const list = response.data?.data
    return Array.isArray(list) ? list.map(normalizeNotificationTemplate) : []
  },

  async createNotificationTemplate(
    data: CreateNotificationTemplateRequest
  ): Promise<NotificationTemplateMapping> {
    const payload: CreateNotificationTemplateRequest = {
      notification_key: data.notification_key.trim().toUpperCase(),
      display_name: data.display_name.trim(),
      description:
        data.description !== undefined && data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null,
      meta_template_name: data.meta_template_name.trim(),
      language: data.language?.trim() || "es_CO",
      variable_mapping: data.variable_mapping ?? null,
      default_offset_minutes: data.default_offset_minutes ?? null,
      is_active: data.is_active ?? true,
      is_test_mode: data.is_test_mode ?? false,
      test_recipients: data.is_test_mode ? (data.test_recipients ?? []) : (data.test_recipients ?? null),
    }

    const response = await axiosInstance.post<SettingsApiResponse<NotificationTemplateMapping>>(
      API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATES,
      payload
    )
    return normalizeNotificationTemplate(response.data.data)
  },

  async updateNotificationTemplate(
    id: string | number,
    data: UpdateNotificationTemplateRequest
  ): Promise<NotificationTemplateMapping> {
    const payload: UpdateNotificationTemplateRequest = {}

    if (data.display_name !== undefined) payload.display_name = data.display_name.trim()
    if (data.description !== undefined) {
      payload.description =
        data.description !== null && data.description.trim() !== ""
          ? data.description.trim()
          : null
    }
    if (data.meta_template_name !== undefined) {
      payload.meta_template_name = data.meta_template_name.trim()
    }
    if (data.language !== undefined) {
      payload.language = data.language.trim() || "es_CO"
    }
    if (data.variable_mapping !== undefined) {
      payload.variable_mapping = data.variable_mapping
    }
    if (data.default_offset_minutes !== undefined) {
      payload.default_offset_minutes = data.default_offset_minutes
    }
    if (data.is_active !== undefined) {
      payload.is_active = Boolean(data.is_active)
    }
    if (data.is_test_mode !== undefined) {
      payload.is_test_mode = Boolean(data.is_test_mode)
    }
    if (data.test_recipients !== undefined) {
      payload.test_recipients = data.test_recipients
    }

    const response = await axiosInstance.put<SettingsApiResponse<NotificationTemplateMapping>>(
      API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATE_DETAIL(id),
      payload
    )
    return normalizeNotificationTemplate(response.data.data)
  },

  async deleteNotificationTemplate(id: string | number): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.SETTINGS.NOTIFICATION_TEMPLATE_DETAIL(id))
  },

  async getReminderLogs(filters?: ReminderLogsFilters): Promise<ReminderLogsResponse> {
    const params: Record<string, string | number> = {}
    if (filters?.page !== undefined) params.page = filters.page
    if (filters?.limit !== undefined) params.limit = filters.limit
    if (filters?.status) params.status = filters.status
    if (filters?.notification_key) params.notification_key = filters.notification_key
    if (filters?.entry_id !== undefined && filters.entry_id !== "") {
      params.entry_id = String(filters.entry_id)
    }
    if (filters?.from) params.from = filters.from
    if (filters?.to) params.to = filters.to

    const response = await axiosInstance.get<SettingsApiResponse<ReminderLogsResponse>>(
      API_ENDPOINTS.SETTINGS.REMINDER_LOGS,
      { params }
    )
    const data = response.data?.data
    return {
      logs: Array.isArray(data?.logs) ? data.logs.map(normalizeReminderLog) : [],
      pagination: {
        total: Number(data?.pagination?.total ?? 0),
        page: Number(data?.pagination?.page ?? 1),
        limit: Number(data?.pagination?.limit ?? 20),
        totalPages: Number(data?.pagination?.totalPages ?? 1),
      },
      summary: {
        total: Number(data?.summary?.total ?? 0),
        sent: Number(data?.summary?.sent ?? 0),
        failed: Number(data?.summary?.failed ?? 0),
      },
    }
  },

  async triggerRemindersNow(): Promise<RunRemindersNowResponse> {
    const response = await axiosInstance.post<SettingsApiResponse<RunRemindersNowResponse>>(
      API_ENDPOINTS.CALENDAR.RUN_REMINDERS_NOW,
      {},
      { headers: { "X-Silent": "true" } }
    )
    const data = response.data?.data
    return {
      recoveredLocks: Number(data?.recoveredLocks ?? 0),
      candidates: Number(data?.candidates ?? 0),
      claimed: Number(data?.claimed ?? 0),
      sentReminders: Number(data?.sentReminders ?? 0),
      failedReminders: Number(data?.failedReminders ?? 0),
      messagesSent: Number(data?.messagesSent ?? 0),
      messagesFailed: Number(data?.messagesFailed ?? 0),
    }
  },

  async getAvailableMetaTemplates(): Promise<AvailableMetaTemplate[]> {
    try {
      const token = localStorage.getItem("token")
      const response = await axios.get<
        SettingsApiResponse<{ templates?: AvailableMetaTemplate[] } | AvailableMetaTemplate[]>
      >(`${import.meta.env.VITE_API_BASE_URL}${API_ENDPOINTS.META_TEMPLATES.LIST}`, {
        withCredentials: true,
        timeout: 8000,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      const rawData = response.data?.data
      const templates = Array.isArray(rawData)
        ? rawData
        : Array.isArray(rawData?.templates)
          ? rawData.templates
          : []

      return templates
        .filter((tpl) => !tpl.status || tpl.status === "APPROVED")
        .map((tpl) => ({
          id: String(tpl.id ?? tpl.name),
          name: String(tpl.name),
          language: String(tpl.language || "es_CO"),
          category: tpl.category,
          status: tpl.status,
        }))
    } catch {
      return []
    }
  },
}
