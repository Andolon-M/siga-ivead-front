import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ALL_REMINDER_TARGETS_VALUE,
  ActivityRemindersCard,
  type ActivityReminderItem,
  type ActivityReminderTargetOption,
} from "@/modules/calendar/components/activity-reminders-card"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { testRecipientsService } from "@/modules/settings/services/test-recipients.service"
import { eventsService } from "../services/events.service"
import type { Event, EventSession } from "../types"

interface EventRemindersTabProps {
  event: Event
  sessions: EventSession[]
  canManage: boolean
}

function buildSessionPreview(
  event: Event,
  session: EventSession | null,
  useSessionTitle = false
): {
  contextVariables: TemplateContextVariable[]
  previewData: Record<string, string>
} {
  const startDate = session?.start_date ? new Date(session.start_date) : null
  const dateStr =
    startDate && !Number.isNaN(startDate.getTime())
      ? new Intl.DateTimeFormat("es-CO", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }).format(startDate)
      : "sábado 27 de diciembre"
  const timeStr =
    startDate && !Number.isNaN(startDate.getTime())
      ? new Intl.DateTimeFormat("es-CO", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }).format(startDate)
      : "9:00 a. m."
  const dateTimeStr = `${dateStr} a las ${timeStr}`
  const displayTitle =
    useSessionTitle && session?.title && session.title !== event.title
      ? `${event.title} — ${session.title}`
      : event.title
  const locationStr = session?.location || event.location || "Auditorio Principal"
  const ministryStr = event.ministry_name || "General"

  const contextVariables: TemplateContextVariable[] = [
    { name: "user_name", label: "Nombre del asistente", sample: "Juan", positionalIndex: 1 },
    { name: "title", label: "Título del evento", sample: displayTitle, positionalIndex: 2 },
    { name: "date_time", label: "Fecha y hora", sample: dateTimeStr, positionalIndex: 3 },
    { name: "location", label: "Lugar / Espacio", sample: locationStr, positionalIndex: 4 },
    { name: "date", label: "Solo fecha", sample: dateStr },
    { name: "time", label: "Solo hora", sample: timeStr },
    { name: "ministry_name", label: "Ministerio", sample: ministryStr },
  ]

  const previewData: Record<string, string> = {
    "1": "Juan",
    "2": displayTitle,
    "3": dateTimeStr,
    "4": locationStr,
    user_name: "Juan",
    first_name: "Juan",
    nombre: "Juan",
    title: displayTitle,
    event_title: displayTitle,
    evento: displayTitle,
    date_time: dateTimeStr,
    fecha_hora: dateTimeStr,
    date: dateStr,
    fecha: dateStr,
    time: timeStr,
    hora: timeStr,
    location: locationStr,
    lugar: locationStr,
    ministry_name: ministryStr,
    ministerio: ministryStr,
  }

  return { contextVariables, previewData }
}

function formatShortSessionDate(rawDate?: string | null): string {
  if (!rawDate) return ""
  const d = new Date(rawDate)
  if (Number.isNaN(d.getTime())) return ""
  const datePart = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
  }).format(d)
  const timePart = new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d)
  return `${datePart} · ${timePart}`
}

export function EventRemindersTab({ event, sessions, canManage }: EventRemindersTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [reminders, setReminders] = useState<ActivityReminderItem[]>([])

  const sortedSessions = useMemo(() => {
    return [...sessions].sort((a, b) => {
      const aTime = a.start_date ? new Date(a.start_date).getTime() : 0
      const bTime = b.start_date ? new Date(b.start_date).getTime() : 0
      return aTime - bTime
    })
  }, [sessions])

  const loadReminders = useCallback(async () => {
    try {
      setLoading(true)
      const data = await eventsService.getEventReminders(event.id)
      const list = (data?.configured_reminders ?? []).map((r) => ({
        offset_minutes: r.offset_minutes,
        notification_key: r.notification_key,
        media_url: r.media_url ?? null,
        target_id: r.session_id ?? null,
        target_label: r.session_id ? r.session_title || `Sesión #${r.session_id}` : "Evento",
        sent_count: r.sent_count,
        total_logs: r.total_logs,
      }))
      setReminders(list)
    } catch (err) {
      console.error("Error al cargar recordatorios del evento:", err)
    } finally {
      setLoading(false)
    }
  }, [event.id])

  useEffect(() => {
    void loadReminders()
  }, [loadReminders])

  const firstSession = useMemo(() => sortedSessions[0] ?? null, [sortedSessions])

  const { contextVariables, previewData } = useMemo(
    () => buildSessionPreview(event, firstSession, false),
    [event, firstSession]
  )

  const targetOptions = useMemo<ActivityReminderTargetOption[] | undefined>(() => {
    if (sortedSessions.length <= 1 && !event.has_multiple_sessions) {
      return undefined
    }

    const options: ActivityReminderTargetOption[] = [
      {
        value: ALL_REMINDER_TARGETS_VALUE,
        label: "Evento",
        badgeLabel: "Evento",
        previewData,
        contextVariables,
        contextLabel: `Evento: ${event.title}`,
      },
    ]

    sortedSessions.forEach((session, index) => {
      const shortDate = formatShortSessionDate(session.start_date)
      const sessionTitle = session.title?.trim() || `Sesión ${index + 1}`
      const { contextVariables: sVars, previewData: sPreview } = buildSessionPreview(
        event,
        session,
        true
      )
      options.push({
        value: String(session.id),
        label: shortDate
          ? `Sesión ${index + 1}: ${sessionTitle} (${shortDate})`
          : `Sesión ${index + 1}: ${sessionTitle}`,
        badgeLabel: `Sesión ${index + 1}: ${sessionTitle}`,
        previewData: sPreview,
        contextVariables: sVars,
        contextLabel: `Sesión: ${sessionTitle}`,
      })
    })

    return options
  }, [contextVariables, event, previewData, sortedSessions])

  const handlePersist = async (next: ActivityReminderItem[]): Promise<boolean> => {
    try {
      setSaving(true)
      await eventsService.updateEventReminders(
        event.id,
        next.map((r) => ({
          offset_minutes: r.offset_minutes,
          notification_key: r.notification_key,
          media_url: r.media_url ?? null,
          session_id: r.target_id ?? null,
        }))
      )
      toast.success("Recordatorios del evento guardados")
      await loadReminders()
      return true
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudieron guardar los recordatorios del evento"
      )
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <ActivityRemindersCard
      description="Elige la plantilla de Meta y cuándo enviar recordatorios a los inscritos y audiencia de este evento."
      reminders={reminders}
      loading={loading}
      saving={saving}
      canManage={canManage}
      disabledNotice={
        sessions.length === 0
          ? "Primero programa al menos una sesión en la pestaña Sesiones para poder activar recordatorios automáticos."
          : null
      }
      defaultTemplateName="recordatorio_evento"
      defaultNewTemplateName={`recordatorio_${event.title}`}
      contextLabel={`Evento: ${event.title}`}
      contextVariables={contextVariables}
      previewData={previewData}
      defaultImageUrl={event.image_url}
      defaultImageLabel="Portada del evento"
      activityNoun="este evento"
      targetFieldLabel="Vincular recordatorio a"
      targetFieldHint="Si eliges Evento, se enviará un único recordatorio antes del inicio del evento; si eliges una sesión, solo para esa sesión."
      targetOptions={targetOptions}
      onPersist={handlePersist}
      onSendTest={(payload) => testRecipientsService.sendEventTest(event.id, payload)}
    />
  )
}
