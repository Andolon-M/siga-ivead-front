import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  ApiServiceToken,
  CreateApiTokenRequest,
  CreatedApiServiceToken,
  CreateMinistryRoleRequest,
  CreateSpecialServiceTypeRequest,
  CreateVenueRequest,
  DeleteMinistryRoleResponse,
  MinistryRoleItem,
  SettingsApiResponse,
  SettingsMemberStatus,
  SpecialServiceType,
  UpdateMinistryRoleRequest,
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
    const payload = {
      ministry_id: String(data.ministry_id),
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

    if (data.ministry_id !== undefined) payload.ministry_id = String(data.ministry_id)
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
}
