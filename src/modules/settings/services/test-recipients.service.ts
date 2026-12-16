import { API_ENDPOINTS, axiosInstance, type ApiResponse } from "@/shared/api"

export interface TestRecipientMember {
  id: string
  name: string | null
  last_name: string | null
  full_name: string
  dni_user: string | null
  cell: string | null
  has_valid_phone: boolean
  status: string | null
}

export interface TestRecipientItem {
  id: string
  member_id: string
  label: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
  member: TestRecipientMember
}

export interface SendTestReminderPayload {
  notification_key: string
  media_url?: string | null
  session_id?: string | null
  mode: "test_group" | "member"
  test_recipient_ids?: string[]
  member_id?: string
}

export interface SendTestReminderResult {
  template_name: string
  total_recipients: number
  sent: number
  failed: number
  results: Array<{
    member_id: string
    name: string
    phone: string
    status: "SENT" | "FAILED"
    error?: string
  }>
}

export const testRecipientsService = {
  async list(onlyActive = false): Promise<TestRecipientItem[]> {
    const url = onlyActive
      ? `${API_ENDPOINTS.SETTINGS.TEST_RECIPIENTS}?only_active=true`
      : API_ENDPOINTS.SETTINGS.TEST_RECIPIENTS
    const res = await axiosInstance.get<ApiResponse<TestRecipientItem[]>>(url)
    return Array.isArray(res.data?.data) ? res.data.data : []
  },

  async create(payload: {
    member_id: string
    label?: string | null
    is_active?: boolean
  }): Promise<TestRecipientItem> {
    const res = await axiosInstance.post<ApiResponse<TestRecipientItem>>(
      API_ENDPOINTS.SETTINGS.TEST_RECIPIENTS,
      payload
    )
    return res.data.data
  },

  async update(
    id: string,
    payload: { label?: string | null; is_active?: boolean }
  ): Promise<TestRecipientItem> {
    const res = await axiosInstance.put<ApiResponse<TestRecipientItem>>(
      API_ENDPOINTS.SETTINGS.TEST_RECIPIENT_DETAIL(id),
      payload
    )
    return res.data.data
  },

  async remove(id: string): Promise<void> {
    await axiosInstance.delete(API_ENDPOINTS.SETTINGS.TEST_RECIPIENT_DETAIL(id))
  },

  async sendEventTest(
    eventId: string | number,
    payload: SendTestReminderPayload
  ): Promise<{ message: string; data: SendTestReminderResult | null }> {
    const res = await axiosInstance.post<ApiResponse<SendTestReminderResult>>(
      API_ENDPOINTS.EVENTS.REMINDERS_TEST(eventId),
      payload
    )
    return { message: res.data.message, data: res.data.data }
  },

  async sendServiceSessionTest(
    sessionId: string,
    payload: SendTestReminderPayload
  ): Promise<{ message: string; data: SendTestReminderResult | null }> {
    const res = await axiosInstance.post<ApiResponse<SendTestReminderResult>>(
      API_ENDPOINTS.MEETINGS.SESSIONS.REMINDERS_TEST(sessionId),
      payload
    )
    return { message: res.data.message, data: res.data.data }
  },

  async sendCalendarEntryTest(
    entryId: string | number,
    payload: SendTestReminderPayload
  ): Promise<{ message: string; data: SendTestReminderResult | null }> {
    const res = await axiosInstance.post<ApiResponse<SendTestReminderResult>>(
      API_ENDPOINTS.CALENDAR.ENTRY_REMINDERS_TEST(entryId),
      payload
    )
    return { message: res.data.message, data: res.data.data }
  },
}
