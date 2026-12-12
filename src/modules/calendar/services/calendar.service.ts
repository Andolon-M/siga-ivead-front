import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  CalendarApiResponse,
  CalendarAttendanceMemberRef,
  CalendarAttendanceQrResponse,
  CalendarAttendanceRecord,
  CalendarAttendanceResponse,
  CalendarAttendanceStatus,
  CalendarAttendanceSummary,
  CalendarAudiencePreviewResponse,
  CalendarCheckInResponse,
  CalendarEntriesFilters,
  CalendarEntry,
  CalendarMetaResponse,
  CalendarReminderItem,
  CheckConflictsRequest,
  CheckConflictsResponse,
  CreateInternalMeetingRequest,
  LinkCalendarEntryRequest,
  SyncConvocadosResponse,
  UpdateInternalMeetingRequest,
} from "../types"

function normalizeMemberRef(raw: CalendarAttendanceMemberRef): CalendarAttendanceMemberRef {
  return {
    ...raw,
    id: String(raw.id),
  }
}

function normalizeAttendanceRecord(raw: CalendarAttendanceRecord): CalendarAttendanceRecord {
  return {
    ...raw,
    id: String(raw.id),
    entry_id: String(raw.entry_id),
    member_id: String(raw.member_id),
    member: raw.member ? normalizeMemberRef(raw.member) : null,
  }
}

function normalizeAttendanceSummary(
  raw?: Partial<CalendarAttendanceSummary> | null
): CalendarAttendanceSummary {
  return {
    total: Number(raw?.total ?? 0),
    CONVOCADO: Number(raw?.CONVOCADO ?? 0),
    CONFIRMADO: Number(raw?.CONFIRMADO ?? 0),
    ASISTIO: Number(raw?.ASISTIO ?? 0),
    AUSENTE: Number(raw?.AUSENTE ?? 0),
    EXCUSADO: Number(raw?.EXCUSADO ?? 0),
  }
}

function normalizeCalendarReminder(raw: CalendarReminderItem): CalendarReminderItem {
  return {
    ...raw,
    id: String(raw.id),
    entry_id: String(raw.entry_id),
    offset_minutes: Number(raw.offset_minutes ?? 0),
    attempts: Number(raw.attempts ?? 0),
    _count: raw._count
      ? {
          logs: Number(raw._count.logs ?? 0),
        }
      : undefined,
  }
}

function normalizeCalendarEntry(raw: CalendarEntry): CalendarEntry {
  return {
    ...raw,
    id: String(raw.id),
    source_id: raw.source_id !== null && raw.source_id !== undefined ? String(raw.source_id) : null,
    event_id: raw.event_id !== null && raw.event_id !== undefined ? String(raw.event_id) : null,
    venue_id: raw.venue_id !== null && raw.venue_id !== undefined ? String(raw.venue_id) : null,
    ministry_id:
      raw.ministry_id !== null && raw.ministry_id !== undefined ? String(raw.ministry_id) : null,
    linked_entry_id:
      raw.linked_entry_id !== null && raw.linked_entry_id !== undefined
        ? String(raw.linked_entry_id)
        : null,
    conflict_override_by:
      raw.conflict_override_by !== null && raw.conflict_override_by !== undefined
        ? String(raw.conflict_override_by)
        : null,
    created_by:
      raw.created_by !== null && raw.created_by !== undefined ? String(raw.created_by) : null,
    allowed_member_statuses: Array.isArray(raw.allowed_member_statuses)
      ? raw.allowed_member_statuses
      : null,
    venue: raw.venue ? { ...raw.venue, id: String(raw.venue.id) } : null,
    ministry: raw.ministry ? { ...raw.ministry, id: String(raw.ministry.id) } : null,
    linked_entry: raw.linked_entry
      ? {
          ...raw.linked_entry,
          id: String(raw.linked_entry.id),
          source_id:
            raw.linked_entry.source_id !== null && raw.linked_entry.source_id !== undefined
              ? String(raw.linked_entry.source_id)
              : null,
          venue_id:
            raw.linked_entry.venue_id !== null && raw.linked_entry.venue_id !== undefined
              ? String(raw.linked_entry.venue_id)
              : null,
        }
      : null,
    child_entries: Array.isArray(raw.child_entries)
      ? raw.child_entries.map((child) => ({
          ...child,
          id: String(child.id),
          source_id:
            child.source_id !== null && child.source_id !== undefined
              ? String(child.source_id)
              : null,
          venue_id:
            child.venue_id !== null && child.venue_id !== undefined
              ? String(child.venue_id)
              : null,
        }))
      : [],
    audience_rules: Array.isArray(raw.audience_rules)
      ? raw.audience_rules.map((rule) => ({
          ...rule,
          id: rule.id !== undefined && rule.id !== null ? String(rule.id) : undefined,
          entry_id:
            rule.entry_id !== undefined && rule.entry_id !== null
              ? String(rule.entry_id)
              : undefined,
          target_value: String(rule.target_value),
        }))
      : [],
    reminders: Array.isArray(raw.reminders)
      ? raw.reminders.map(normalizeCalendarReminder)
      : undefined,
    _count: raw._count
      ? {
          attendances: Number(raw._count.attendances ?? 0),
        }
      : undefined,
  }
}

export const calendarService = {
  async getEntries(filters?: CalendarEntriesFilters): Promise<CalendarEntry[]> {
    const params: Record<string, string> = {}

    if (filters?.from) params.from = filters.from
    if (filters?.to) params.to = filters.to
    if (filters?.source_type) params.source_type = filters.source_type
    if (filters?.venue_id) params.venue_id = filters.venue_id
    if (filters?.ministry_id) params.ministry_id = filters.ministry_id
    if (filters?.status) params.status = filters.status
    if (filters?.visibility) params.visibility = filters.visibility

    const response = await axiosInstance.get<CalendarApiResponse<CalendarEntry[]>>(
      API_ENDPOINTS.CALENDAR.ENTRIES,
      { params }
    )

    const list = response.data?.data
    return Array.isArray(list) ? list.map(normalizeCalendarEntry) : []
  },

  async getEntryById(id: string | number): Promise<CalendarEntry> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarEntry>>(
      API_ENDPOINTS.CALENDAR.ENTRY_DETAIL(id)
    )
    return normalizeCalendarEntry(response.data.data)
  },

  async getEntryReminders(id: string | number): Promise<CalendarReminderItem[]> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarReminderItem[]>>(
      API_ENDPOINTS.CALENDAR.ENTRY_REMINDERS(id)
    )
    const list = response.data?.data
    return Array.isArray(list) ? list.map(normalizeCalendarReminder) : []
  },

  async checkConflicts(payload: CheckConflictsRequest): Promise<CheckConflictsResponse> {
    const response = await axiosInstance.post<CalendarApiResponse<CheckConflictsResponse>>(
      API_ENDPOINTS.CALENDAR.CHECK_CONFLICTS,
      payload,
      { headers: { "X-Silent": "true" } }
    )
    return response.data.data
  },

  async linkEntry(
    id: string | number,
    payload: LinkCalendarEntryRequest
  ): Promise<CalendarEntry> {
    const response = await axiosInstance.patch<CalendarApiResponse<CalendarEntry>>(
      API_ENDPOINTS.CALENDAR.LINK_ENTRY(id),
      payload
    )
    return normalizeCalendarEntry(response.data.data)
  },

  async createEntry(payload: CreateInternalMeetingRequest): Promise<CalendarEntry> {
    const body: CreateInternalMeetingRequest = {
      ...payload,
      source_type: payload.source_type ?? "REUNION_INTERNA",
    }
    const response = await axiosInstance.post<CalendarApiResponse<CalendarEntry>>(
      API_ENDPOINTS.CALENDAR.ENTRIES,
      body
    )
    return normalizeCalendarEntry(response.data.data)
  },

  async updateEntry(
    id: string | number,
    payload: UpdateInternalMeetingRequest
  ): Promise<CalendarEntry> {
    const response = await axiosInstance.put<CalendarApiResponse<CalendarEntry>>(
      API_ENDPOINTS.CALENDAR.ENTRY_DETAIL(id),
      payload
    )
    return normalizeCalendarEntry(response.data.data)
  },

  async deleteEntry(id: string | number): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.CALENDAR.ENTRY_DETAIL(id))
  },

  async getAudiencePreview(id: string | number): Promise<CalendarAudiencePreviewResponse> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarAudiencePreviewResponse>>(
      API_ENDPOINTS.CALENDAR.AUDIENCE_PREVIEW(id)
    )
    const data = response.data?.data
    return {
      count: Number(data?.count ?? 0),
      members: Array.isArray(data?.members) ? data.members.map(normalizeMemberRef) : [],
    }
  },

  async getAttendance(id: string | number): Promise<CalendarAttendanceResponse> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarAttendanceResponse>>(
      API_ENDPOINTS.CALENDAR.ATTENDANCE(id)
    )
    const data = response.data?.data
    return {
      entry_id: String(data?.entry_id ?? id),
      summary: normalizeAttendanceSummary(data?.summary),
      records: Array.isArray(data?.records) ? data.records.map(normalizeAttendanceRecord) : [],
    }
  },

  async syncConvocados(id: string | number): Promise<SyncConvocadosResponse> {
    const response = await axiosInstance.post<CalendarApiResponse<SyncConvocadosResponse>>(
      API_ENDPOINTS.CALENDAR.ATTENDANCE_SYNC(id)
    )
    const data = response.data?.data
    return {
      added: Number(data?.added ?? 0),
      total: Number(data?.total ?? 0),
      summary: normalizeAttendanceSummary(data?.summary),
      records: Array.isArray(data?.records) ? data.records.map(normalizeAttendanceRecord) : [],
    }
  },

  async updateAttendance(
    id: string | number,
    memberId: string | number,
    payload: { status: CalendarAttendanceStatus; notes?: string | null }
  ): Promise<CalendarAttendanceRecord> {
    const response = await axiosInstance.put<CalendarApiResponse<CalendarAttendanceRecord>>(
      API_ENDPOINTS.CALENDAR.ATTENDANCE_MEMBER(id, memberId),
      payload
    )
    return normalizeAttendanceRecord(response.data.data)
  },

  async getAttendanceQr(
    id: string | number,
    memberId: string | number
  ): Promise<CalendarAttendanceQrResponse> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarAttendanceQrResponse>>(
      API_ENDPOINTS.CALENDAR.ATTENDANCE_QR(id, memberId)
    )
    const data = response.data.data
    return {
      ...data,
      entry_id: String(data.entry_id),
      member_id: String(data.member_id),
      member: data.member ? normalizeMemberRef(data.member) : null,
    }
  },

  async checkInByQr(id: string | number, qrCode: string): Promise<CalendarCheckInResponse> {
    const response = await axiosInstance.post<CalendarApiResponse<CalendarCheckInResponse>>(
      API_ENDPOINTS.CALENDAR.CHECK_IN(id),
      { qr_code: qrCode }
    )
    return response.data.data
  },

  async getMeta(): Promise<CalendarMetaResponse> {
    const response = await axiosInstance.get<CalendarApiResponse<CalendarMetaResponse>>(
      API_ENDPOINTS.CALENDAR.META
    )
    const data = response.data?.data
    return {
      venues: Array.isArray(data?.venues)
        ? data.venues.map((v) => ({ ...v, id: String(v.id) }))
        : [],
      ministries: Array.isArray(data?.ministries)
        ? data.ministries.map((m) => ({ ...m, id: String(m.id) }))
        : [],
      ministry_roles: Array.isArray(data?.ministry_roles)
        ? data.ministry_roles.map((r) => ({
            ...r,
            id: String(r.id),
            ministry_id: String(r.ministry_id),
            ministry: r.ministry
              ? { ...r.ministry, id: String(r.ministry.id) }
              : null,
          }))
        : [],
      system_roles: Array.isArray(data?.system_roles)
        ? data.system_roles.map((r) => ({ ...r, id: String(r.id) }))
        : [],
      manageable_ministry_ids: Array.isArray(data?.manageable_ministry_ids)
        ? data.manageable_ministry_ids.map((id) => String(id))
        : [],
    }
  },

  async lookupMembers(params: {
    search?: string
    ids?: Array<string | number>
  }): Promise<CalendarAttendanceMemberRef[]> {
    const query: Record<string, string> = {}
    if (params.search && params.search.trim().length > 0) {
      query.search = params.search.trim()
    }
    if (params.ids && params.ids.length > 0) {
      query.ids = params.ids.map((id) => String(id)).join(",")
    }
    const response = await axiosInstance.get<CalendarApiResponse<CalendarAttendanceMemberRef[]>>(
      API_ENDPOINTS.CALENDAR.MEMBERS_LOOKUP,
      { params: query }
    )
    const list = response.data?.data
    return Array.isArray(list) ? list.map(normalizeMemberRef) : []
  },
}
