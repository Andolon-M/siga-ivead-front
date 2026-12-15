import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ActivityRemindersCard,
  type ActivityReminderItem,
} from "@/modules/calendar/components/activity-reminders-card"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { eventsService } from "../services/events.service"
import type { Event, EventSession } from "../types"

interface EventRemindersTabProps {
  event: Event
  sessions: EventSession[]
  canManage: boolean
}

export function EventRemindersTab({ event, sessions, canManage }: EventRemindersTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [reminders, setReminders] = useState<ActivityReminderItem[]>([])

  const loadReminders = useCallback(async () => {
    try {
      setLoading(true)
      const data = await eventsService.getEventReminders(event.id)
      const list = (data?.configured_reminders ?? []).map((r) => ({
        offset_minutes: r.offset_minutes,
        notification_key: r.notification_key,
        media_url: r.media_url ?? null,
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

  const nextSession = useMemo(() => {
    if (!sessions.length) return null
    const now = Date.now()
    const upcoming = sessions
      .filter((s) => Boolean(s.start_date) && new Date(s.start_date!).getTime() >= now)
      .sort((a, b) => new Date(a.start_date!).getTime() - new Date(b.start_date!).getTime())
    return upcoming[0] ?? sessions[0]
  }, [sessions])

  const { contextVariables, previewData } = useMemo(() => {
    const startDate = nextSession?.start_date ? new Date(nextSession.start_date) : null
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
    const locationStr = nextSession?.location || event.location || "Auditorio Principal"
    const ministryStr = event.ministry_name || "General"

    const vars: TemplateContextVariable[] = [
      { name: "user_name", label: "Nombre del asistente", sample: "Juan", positionalIndex: 1 },
      { name: "title", label: "Título del evento", sample: event.title, positionalIndex: 2 },
      { name: "date_time", label: "Fecha y hora", sample: dateTimeStr, positionalIndex: 3 },
      { name: "location", label: "Lugar / Espacio", sample: locationStr, positionalIndex: 4 },
      { name: "date", label: "Solo fecha", sample: dateStr },
      { name: "time", label: "Solo hora", sample: timeStr },
      { name: "ministry_name", label: "Ministerio", sample: ministryStr },
    ]

    const data: Record<string, string> = {
      "1": "Juan",
      "2": event.title,
      "3": dateTimeStr,
      "4": locationStr,
      user_name: "Juan",
      first_name: "Juan",
      nombre: "Juan",
      title: event.title,
      event_title: event.title,
      evento: event.title,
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

    return { contextVariables: vars, previewData: data }
  }, [event, nextSession])

  const handlePersist = async (next: ActivityReminderItem[]): Promise<boolean> => {
    try {
      setSaving(true)
      await eventsService.updateEventReminders(
        event.id,
        next.map((r) => ({
          offset_minutes: r.offset_minutes,
          notification_key: r.notification_key,
          media_url: r.media_url ?? null,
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
      onPersist={handlePersist}
    />
  )
}
