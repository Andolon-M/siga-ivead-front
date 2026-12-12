import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import type {
  CalendarApiResponse,
  CalendarEntriesFilters,
  CalendarEntry,
  CheckConflictsRequest,
  CheckConflictsResponse,
  LinkCalendarEntryRequest,
} from "../types"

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
}
