// Endpoints de la API
export const API_ENDPOINTS = {
  // Auth
  AUTH: {
    LOGIN: "/auth/login",
    REGISTER: "/auth/register",
    LOGOUT: "/auth/logout",
    REFRESH_TOKEN: "/auth/refresh-token",
    FORGOT_PASSWORD: "/auth/request-reset",
    RESET_PASSWORD: "/auth/reset-password",
    VERIFY_TOKEN: (token: string) => `/auth/verify-token/${token}`,
    ME: "/auth/me",
    // Sesiones
    SESSIONS: "/auth/sessions",
    REVOKE_SESSION: (id: string) => `/auth/sessions/${id}`,
    REVOKE_OTHER_SESSIONS: "/auth/sessions/revoke-others",
    // 2FA
    TWO_FACTOR_SETUP: "/auth/2fa/setup",
    TWO_FACTOR_ENABLE: "/auth/2fa/enable",
    TWO_FACTOR_DISABLE: "/auth/2fa/disable",
    TWO_FACTOR_STATUS: "/auth/2fa/status",
    TWO_FACTOR_VERIFY: "/auth/2fa/verify",
  },
  
  // Users
  USERS: {
    LIST: "/users",
    CREATE: "/users",
    UPDATE: (id: string) => `/users/${id}`,
    DELETE: (id: string) => `/users/${id}`,
    GET: (id: string) => `/users/${id}`,
    STATS: "/users/stats",
  },
  
  // Members
  MEMBERS: {
    LIST: "/members",
    CREATE: "/members",
    UPDATE: (id: string) => `/members/${id}`,
    DELETE: (id: string) => `/members/${id}`,
    GET: (id: string) => `/members/${id}`,
    EXPORT: "/members/export",
    STATS: "/members/stats",
  },

  // Meta Templates
  META_TEMPLATES: {
    LIST: "/meta-templates",
    GET: (id: string) => `/meta-templates/${id}`,
    CREATE: "/meta-templates",
    UPLOAD_MEDIA: "/meta-templates/upload-media",
    UPDATE: (id: string) => `/meta-templates/${id}`,
    DELETE: (id: string) => `/meta-templates/${id}`,
  },

  // Mass Messaging
  MASS_MESSAGING: {
    SEND_TEMPLATE: "/mass-messaging/sendtemplate",
    UPLOAD_MEDIA: "/mass-messaging/upload-media",
    STATUS: (requestId: string) => `/mass-messaging/requests/${requestId}/status`,
  },
  
  // Events
  EVENTS: {
    LIST: "/events",
    CREATE: "/events",
    UPDATE: (id: string | number) => `/events/${id}`,
    DELETE: (id: string | number) => `/events/${id}`,
    GET: (id: string | number) => `/events/${id}`,
    STATS: "/events/stats",
    BY_RESPONSIBLE: (responsibleId: string | number) => `/events/responsible/${responsibleId}`,
    BY_MINISTRY: (ministryId: string | number) => `/events/ministry/${ministryId}`,
    SESSIONS: (eventId: string | number) => `/events/${eventId}/sessions`,
    ATTENDEES: (eventId: string | number) => `/events/${eventId}/attendees`,
    SESSION_DETAIL: (eventId: string | number, sessionId: string | number) =>
      `/events/${eventId}/sessions/${sessionId}`,
    SESSION_CHECK_IN: (eventId: string | number, sessionId: string | number) =>
      `/events/${eventId}/sessions/${sessionId}/check-in`,
    ATTENDEE_DETAIL: (eventId: string | number, attendanceId: string | number) =>
      `/events/${eventId}/attendees/${attendanceId}`,
    ATTENDEE_PAYMENTS: (eventId: string | number, attendanceId: string | number) =>
      `/events/${eventId}/attendees/${attendanceId}/payments`,
    ATTENDEE_QR: (eventId: string | number, attendanceId: string | number) =>
      `/events/${eventId}/attendees/${attendanceId}/qr`,
    FINANCIAL_SUMMARY: (eventId: string | number) => `/events/${eventId}/financial-summary`,
    PAYMENTS: (eventId: string | number) => `/events/${eventId}/payments`,
    REMINDERS: (eventId: string | number) => `/events/${eventId}/reminders`,
    REMINDERS_TEST: (eventId: string | number) => `/events/${eventId}/reminders/test`,
  },
  
  // Ministries
  MINISTRIES: {
    LIST: "/ministries",
    CREATE: "/ministries",
    UPDATE: (id: string) => `/ministries/${id}`,
    DELETE: (id: string) => `/ministries/${id}`,
    GET: (id: string) => `/ministries/${id}`,
    STATS: "/ministries/stats",
    // Ministry Members
    MEMBERS: {
      LIST: (ministryId: string) => `/ministries/${ministryId}/members`,
      ADD: (ministryId: string) => `/ministries/${ministryId}/members`,
      REMOVE: (ministryId: string, memberId: string) => `/ministries/${ministryId}/members/${memberId}`,
      UPDATE_ROLE: (ministryId: string, memberId: string) => `/ministries/${ministryId}/members/${memberId}/role`,
      STATS: (ministryId: string) => `/ministries/${ministryId}/members/stats`,
    },
    // Member's Ministries
    MEMBER_MINISTRIES: (memberId: string) => `/ministries/members/${memberId}/ministries`,
    MEMBER_STATS: (memberId: string) => `/ministries/members/${memberId}/stats`,
  },
  
  // Teams
  TEAMS: {
    LIST: "/teams",
    CREATE: "/teams",
    UPDATE: (id: number) => `/teams/${id}`,
    DELETE: (id: number) => `/teams/${id}`,
    GET: (id: number) => `/teams/${id}`,
    MEMBERS: (teamId: number) => `/teams/${teamId}/members`,
  },
  
  // Roles (rutas bajo /auth según documentación)
  ROLES: {
    LIST: "/auth/roles",
    CREATE: "/auth/roles",
    UPDATE: (id: string) => `/auth/roles/${id}`,
    DELETE: (id: string) => `/auth/roles/${id}`,
    GET: (id: string) => `/auth/roles/${id}`,
    PERMISSIONS: (roleId: string) => `/auth/roles/${roleId}/permissions`,
    ASSIGN_PERMISSIONS: (roleId: string) => `/auth/roles/${roleId}/permissions`,
    STATS: "/auth/roles-permissions/stats",
  },

  // Permisos
  PERMISSIONS: {
    LIST: "/auth/permissions",
    CREATE: "/auth/permissions",
    GET: (id: string) => `/auth/permissions/${id}`,
    UPDATE: (id: string) => `/auth/permissions/${id}`,
    DELETE: (id: string) => `/auth/permissions/${id}`,
  },
  
  // Reports
  REPORTS: {
    FINANCIAL: "/reports/financial",
    DEPOSITS: "/reports/deposits",
    EXPENSES: "/reports/expenses",
    WEEKLY: "/reports/weekly",
  },
  
  // Files
  FILES: {
    LIST: "/files",
    UPLOAD: "/files/upload",
    DELETE: (id: number) => `/files/${id}`,
    DOWNLOAD: (id: number) => `/files/${id}/download`,
  },
  
  // Settings (Etapa 0: Centro de Configuración del Sistema)
  SETTINGS: {
    GET: "/settings",
    UPDATE: "/settings",
    GENERAL: "/settings/general",
    DONATIONS: "/settings/donations",
    DONATIONS_QR: "/settings/donations/qr",
    VENUES: "/settings/venues",
    VENUE_DETAIL: (id: string | number) => `/settings/venues/${id}`,
    SPECIAL_SERVICE_TYPES: "/settings/special-service-types",
    SPECIAL_SERVICE_TYPE_DETAIL: (id: string | number) => `/settings/special-service-types/${id}`,
    MINISTRY_ROLES: "/settings/ministry-roles",
    MINISTRY_ROLE_DETAIL: (id: string | number) => `/settings/ministry-roles/${id}`,
    TEST_RECIPIENTS: "/settings/test-recipients",
    TEST_RECIPIENT_DETAIL: (id: string | number) => `/settings/test-recipients/${id}`,
    GOOGLE_STATUS: "/settings/google/status",
    GOOGLE_AUTH_URL: "/settings/google/auth-url",
    GOOGLE_PREFERENCES: "/settings/google/preferences",
    GOOGLE_DISCONNECT: "/settings/google/disconnect",
    API_TOKENS: "/settings/api-tokens",
    API_TOKEN_REVOKE: (id: string | number) => `/settings/api-tokens/${id}/revoke`,
    API_TOKEN_ROTATE: (id: string | number) => `/settings/api-tokens/${id}/rotate`,
    NOTIFICATION_TEMPLATES: "/settings/notification-templates",
    NOTIFICATION_TEMPLATE_DETAIL: (id: string | number) => `/settings/notification-templates/${id}`,
    REMINDER_LOGS: "/settings/reminder-logs",
  },

  // Calendar (Etapa 1 & 2: Matriz de Calendario Organizacional, Reuniones Internas y Asistencia Dual)
  CALENDAR: {
    PUBLIC_FEATURED: "/calendar/public-featured",
    META: "/calendar/meta",
    MEMBERS_LOOKUP: "/calendar/members-lookup",
    ENTRIES: "/calendar/entries",
    ENTRY_DETAIL: (id: string | number) => `/calendar/entries/${id}`,
    CHECK_CONFLICTS: "/calendar/check-conflicts",
    LINK_ENTRY: (id: string | number) => `/calendar/entries/${id}/link`,
    AUDIENCE_PREVIEW: (id: string | number) => `/calendar/entries/${id}/audience-preview`,
    ATTENDANCE: (id: string | number) => `/calendar/entries/${id}/attendance`,
    ATTENDANCE_SYNC: (id: string | number) => `/calendar/entries/${id}/attendance/sync-convocados`,
    ATTENDANCE_MEMBER: (id: string | number, memberId: string | number) =>
      `/calendar/entries/${id}/attendance/${memberId}`,
    ATTENDANCE_QR: (id: string | number, memberId: string | number) =>
      `/calendar/entries/${id}/attendance/${memberId}/qr`,
    CHECK_IN: (id: string | number) => `/calendar/entries/${id}/check-in`,
    ENTRY_REMINDERS: (id: string | number) => `/calendar/entries/${id}/reminders`,
    ENTRY_REMINDERS_TEST: (id: string | number) => `/calendar/entries/${id}/reminders/test`,
    ENTRY_GENERATE_MEET: (id: string | number) => `/calendar/entries/${id}/generate-meet`,
    RUN_REMINDERS_NOW: "/calendar/reminders/run-now",
  },

  // Meetings (Servicios / Reuniones Recurrentes)
  MEETINGS: {
    RECURRING: {
      LIST: "/meetings/recurring",
      CREATE: "/meetings/recurring",
      GENERATE_MEET: (id: string) => `/meetings/recurring/${id}/generate-meet`,
      SEND_ANNOUNCEMENT: (id: string) => `/meetings/recurring/${id}/send-announcement`,
      GET: (id: string) => `/meetings/recurring/${id}`,
      UPDATE: (id: string) => `/meetings/recurring/${id}`,
      DELETE: (id: string) => `/meetings/recurring/${id}`,
      STATS: "/meetings/recurring/stats",
      ROLES: (recurringMeetingId: string) => `/meetings/recurring/${recurringMeetingId}/roles`,
    },
    ROLES: {
      GET: (id: string) => `/meetings/roles/${id}`,
      UPDATE: (id: string) => `/meetings/roles/${id}`,
      DELETE: (id: string) => `/meetings/roles/${id}`,
    },
    SESSIONS: {
      LIST: "/meetings/sessions",
      CREATE: "/meetings/sessions",
      GENERATE: "/meetings/sessions/generate",
      GET: (id: string) => `/meetings/sessions/${id}`,
      UPDATE: (id: string) => `/meetings/sessions/${id}`,
      DELETE: (id: string) => `/meetings/sessions/${id}`,
      ROLES_CHECK: (sessionId: string) => `/meetings/sessions/${sessionId}/roles/check`,
      ASSIGNMENTS: (sessionId: string) => `/meetings/sessions/${sessionId}/assignments`,
      REMINDERS: (sessionId: string) => `/meetings/sessions/${sessionId}/reminders`,
      REMINDERS_TEST: (sessionId: string) => `/meetings/sessions/${sessionId}/reminders/test`,
      PUBLIC_SETLIST: (sessionId: string) => `/meetings/sessions/public/setlist/${sessionId}`,
      SONGS: {
        LIST: (sessionId: string) => `/meetings/sessions/${sessionId}/songs`,
        ADD: (sessionId: string) => `/meetings/sessions/${sessionId}/songs`,
        REORDER: (sessionId: string) => `/meetings/sessions/${sessionId}/songs/reorder`,
        UPDATE: (sessionId: string, songItemId: string) => `/meetings/sessions/${sessionId}/songs/${songItemId}`,
        DELETE: (sessionId: string, songItemId: string) => `/meetings/sessions/${sessionId}/songs/${songItemId}`,
      },
    },
    ASSIGNMENTS: {
      GET: (id: string) => `/meetings/assignments/${id}`,
      UPDATE: (id: string) => `/meetings/assignments/${id}`,
      DELETE: (id: string) => `/meetings/assignments/${id}`,
      CONFIRM: (id: string) => `/meetings/assignments/${id}/confirm`,
      CANCEL: (id: string) => `/meetings/assignments/${id}/cancel`,
      MEMBER_LIST: (memberId: string) => `/meetings/assignments/member/${memberId}`,
      MEMBER_STATS: (memberId: string) => `/meetings/assignments/member/${memberId}/stats`,
    },
  },

  // YouTube (público, sin auth)
  YOUTUBE: {
    VIDEOS: "/youtube/videos",
  },

  // Volunteers
  VOLUNTEERS: {
    TASKS: {
      LIST: "/volunteers/tasks",
      CREATE: "/volunteers/tasks",
      GET: (id: string) => `/volunteers/tasks/${id}`,
      UPDATE: (id: string) => `/volunteers/tasks/${id}`,
      DELETE: (id: string) => `/volunteers/tasks/${id}`,
    },
    OCCURRENCES: {
      LIST: "/volunteers/occurrences",
      GET: (id: string) => `/volunteers/occurrences/${id}`,
      GENERATE: (taskId: string) => `/volunteers/tasks/${taskId}/occurrences/generate`,
    },
    TASK_ASSIGNMENTS: {
      CREATE: (occurrenceId: string) => `/volunteers/occurrences/${occurrenceId}/assignments`,
      BY_OCCURRENCE: (occurrenceId: string) => `/volunteers/occurrences/${occurrenceId}/assignments`,
      UPDATE: (id: string) => `/volunteers/assignments/task/${id}`,
      CONFIRM: (id: string) => `/volunteers/assignments/task/${id}/confirm`,
      CANCEL: (id: string) => `/volunteers/assignments/task/${id}/cancel`,
      DELETE: (id: string) => `/volunteers/assignments/task/${id}`,
      BY_MEMBER: (memberId: string) => `/volunteers/assignments/member/${memberId}`,
    },
    ACTIVITIES: {
      LIST: "/volunteers/activities",
      CREATE: "/volunteers/activities",
      GET: (id: string) => `/volunteers/activities/${id}`,
      UPDATE: (id: string) => `/volunteers/activities/${id}`,
      DELETE: (id: string) => `/volunteers/activities/${id}`,
    },
    ACTIVITY_SLOTS: {
      LIST: (activityId: string) => `/volunteers/activities/${activityId}/slots`,
      ASSIGN: (activityId: string) => `/volunteers/activities/${activityId}/slots/assign`,
    },
    ACTIVITY_ASSIGNMENTS: {
      BY_ACTIVITY: (activityId: string) => `/volunteers/activities/${activityId}/assignments`,
      UPDATE: (id: string) => `/volunteers/assignments/activity/${id}`,
      CONFIRM: (id: string) => `/volunteers/assignments/activity/${id}/confirm`,
      CANCEL: (id: string) => `/volunteers/assignments/activity/${id}/cancel`,
      DELETE: (id: string) => `/volunteers/assignments/activity/${id}`,
      BY_MEMBER: (memberId: string) => `/volunteers/assignments/member/${memberId}/activities`,
    },
  },

  // Sara Admin (Sub-panel)
  SARA_ADMIN: {
    CHATS: "/sara/admin/chats",
    CHAT_MESSAGES: (id: string) => `/sara/admin/chats/${id}/messages`,
    CHAT_TAKEOVER: (id: string) => `/sara/admin/chats/${id}/takeover`,
    CHAT_RELEASE: (id: string) => `/sara/admin/chats/${id}/release`,
    CHAT_READ: (id: string) => `/sara/admin/chats/${id}/read`,
    CHAT_TYPING: (id: string) => `/sara/admin/chats/${id}/typing`,
  },

  // Songs / Cancionero Musical
  SONGS: {
    LIST: "/songs",
    CREATE: "/songs",
    GET: (id: string) => `/songs/${id}`,
    UPDATE: (id: string) => `/songs/${id}`,
    DELETE: (id: string) => `/songs/${id}`,
    VERSION_TYPES: "/songs/version-types",
    CREATE_VERSION_TYPE: "/songs/version-types",
    UPDATE_VERSION_TYPE: (id: string) => `/songs/version-types/${id}`,
    DELETE_VERSION_TYPE: (id: string) => `/songs/version-types/${id}`,
    TAGS: "/songs/tags",
    CREATE_TAG: "/songs/tags",
    UPDATE_TAG: (id: string) => `/songs/tags/${id}`,
    DELETE_TAG: (id: string) => `/songs/tags/${id}`,
    ARTISTS: "/songs/artists",
    CREATE_ARTIST: "/songs/artists",
    UPDATE_ARTIST: (id: string) => `/songs/artists/${id}`,
    DELETE_ARTIST: (id: string) => `/songs/artists/${id}`,
    PREFERENCES: (id: string) => `/songs/${id}/preferences`,
  },

  // Finances / Contabilidad
  FINANCES: {
    RECONCILIATION_RECEIPTS: "/finances/reconciliation/receipts",
    RECONCILIATION_PENDING_COUNT: "/finances/reconciliation/pending-count",
    RECONCILIATION_CONFIRM: (id: string) => `/finances/reconciliation/receipts/${id}/confirm`,
    RECONCILIATION_REJECT: (id: string) => `/finances/reconciliation/receipts/${id}/reject`,
    RECONCILIATION_ASSIGN_MEMBER: (id: string) => `/finances/reconciliation/receipts/${id}/assign-member`,
    DASHBOARD: "/finances/dashboard",
    TITHERS_SEARCH: "/finances/tithers/search",
    TITHERS: "/finances/tithers",
    SESSIONS: "/finances/sessions",
    SESSION_DETAIL: (id: string) => `/finances/sessions/${id}`,
    SESSION_EXPORT_PDF: (id: string) => `/finances/sessions/${id}/export/pdf`,
    DEPOSITS: "/finances/deposits",
    DEPOSIT_DELETE: (id: string) => `/finances/deposits/${id}`,
    EGRESSES: "/finances/egresses",
    EGRESS_DELETE: (id: string) => `/finances/egresses/${id}`,
    DEBTS: "/finances/debts",
    WEEKLY_CURRENT: "/finances/reports/weekly/current",
    WEEKLY_DETAIL: (id: string) => `/finances/reports/weekly/${id}`,
    WEEKLY_LIST: "/finances/reports/weekly",
    WEEKLY_REQUEST_SIGNATURE: (id: string) => `/finances/reports/weekly/${id}/request-signature`,
    WEEKLY_EXPORT_EXCEL: (id: string) => `/finances/reports/weekly/${id}/export/excel`,
    WEEKLY_EXPORT_PDF: (id: string) => `/finances/reports/weekly/${id}/export/pdf`,
    MONTHLY_DETAIL: (id: string) => `/finances/reports/monthly/${id}`,
    MONTHLY_LIST: "/finances/reports/monthly",
    MONTHLY_EXPORT_EXCEL: (id: string) => `/finances/reports/monthly/${id}/export/excel`,
    SIGNING_GET: (token: string) => `/finances/signing/${token}`,
    SIGNING_SUBMIT: (token: string) => `/finances/signing/${token}`,
  },

  // Donaciones Públicas (/donar -> Bold API de Pagos en Línea)
  PUBLIC_DONATIONS: {
    CONFIG: "/public/donations/config",
    PSE_BANKS: "/public/donations/pse/banks",
    LOOKUP: "/public/donations/lookup",
    CREATE_INTENT: "/public/donations/intents",
    PAY_INTENT: (reference: string) => `/public/donations/intents/${encodeURIComponent(reference)}/pay`,
    INTENT_STATUS: (reference: string) => `/public/donations/intents/${encodeURIComponent(reference)}/status`,
  },
}

