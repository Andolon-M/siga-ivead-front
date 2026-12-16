import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ActivityRemindersCard,
  type ActivityReminderItem,
} from "@/modules/calendar/components/activity-reminders-card"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { testRecipientsService } from "@/modules/settings/services/test-recipients.service"
import { meetingsService } from "../services/meetings.service"
import type { MeetingSession } from "../types"

interface SessionRemindersTabProps {
  session: MeetingSession
  formattedDate: string
  timeStr: string
}

export function SessionRemindersTab({
  session,
  formattedDate,
  timeStr,
}: SessionRemindersTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [reminders, setReminders] = useState<ActivityReminderItem[]>([])
  const [defaultImageUrl, setDefaultImageUrl] = useState<string | null>(
    session.special_image_url ?? session.special_type?.default_image_url ?? null
  )

  const loadReminders = useCallback(async () => {
    try {
      setLoading(true)
      const data = await meetingsService.getSessionReminders(session.id)
      const list = (data?.configured_reminders ?? []).map((r) => ({
        offset_minutes: r.offset_minutes,
        notification_key: r.notification_key,
        media_url: r.media_url ?? null,
        sent_count: r.sent_count,
        total_logs: r.total_logs,
      }))
      setReminders(list)
      if (data?.default_image_url !== undefined) {
        setDefaultImageUrl(data.default_image_url)
      }
    } catch (err) {
      console.error("Error al cargar recordatorios de la sesión:", err)
    } finally {
      setLoading(false)
    }
  }, [session.id])

  useEffect(() => {
    void loadReminders()
  }, [loadReminders])

  const displayTitle = useMemo(() => {
    const baseName = session.recurring_meetings?.name || "Culto"
    const specialName = session.special_type?.name || (session.is_santa_cena ? "Santa Cena" : null)
    return specialName ? `${baseName} — ${specialName}` : baseName
  }, [session])

  const defaultTemplateName =
    session.special_type?.notification_key || "anuncio_culto_especial"

  const { contextVariables, previewData } = useMemo(() => {
    const dateTimeStr = `${formattedDate} a las ${timeStr}`
    const locationStr =
      session.venue?.name || session.recurring_meetings?.location || "Templo Principal"

    const vars: TemplateContextVariable[] = [
      { name: "user_name", label: "Nombre del miembro", sample: "Juan", positionalIndex: 1 },
      { name: "title", label: "Nombre del culto", sample: displayTitle, positionalIndex: 2 },
      { name: "date_time", label: "Fecha y hora", sample: dateTimeStr, positionalIndex: 3 },
      { name: "location", label: "Lugar / Espacio", sample: locationStr, positionalIndex: 4 },
      { name: "date", label: "Solo fecha", sample: formattedDate },
      { name: "time", label: "Solo hora", sample: timeStr },
    ]

    const data: Record<string, string> = {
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
      date: formattedDate,
      fecha: formattedDate,
      time: timeStr,
      hora: timeStr,
      location: locationStr,
      lugar: locationStr,
    }

    return { contextVariables: vars, previewData: data }
  }, [displayTitle, formattedDate, timeStr, session])

  const handlePersist = async (next: ActivityReminderItem[]): Promise<boolean> => {
    try {
      setSaving(true)
      await meetingsService.updateSessionReminders(
        session.id,
        next.map((r) => ({
          offset_minutes: r.offset_minutes,
          notification_key: r.notification_key,
          media_url: r.media_url ?? null,
        }))
      )
      toast.success("Recordatorios del culto guardados")
      await loadReminders()
      return true
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudieron guardar los recordatorios del culto"
      )
      return false
    } finally {
      setSaving(false)
    }
  }

  return (
    <ActivityRemindersCard
      description="Configura uno o varios recordatorios por WhatsApp para este culto especial, cada uno con su propia anticipación, plantilla e imagen."
      reminders={reminders}
      loading={loading}
      saving={saving}
      canManage
      defaultTemplateName={defaultTemplateName}
      defaultNewTemplateName={`anuncio_${session.special_type?.name || "culto_especial"}`}
      contextLabel={`Culto especial: ${displayTitle}`}
      contextVariables={contextVariables}
      previewData={previewData}
      defaultImageUrl={defaultImageUrl}
      defaultImageLabel="Portada del culto"
      activityNoun="este culto"
      onPersist={handlePersist}
      onSendTest={(payload) => testRecipientsService.sendServiceSessionTest(session.id, payload)}
    />
  )
}
