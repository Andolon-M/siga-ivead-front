import { useCallback, useEffect, useMemo, useState } from "react"
import { Bell, Clock, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { eventsService } from "../services/events.service"
import type { Event, EventSession } from "../types"

interface EventRemindersTabProps {
  event: Event
  sessions: EventSession[]
  canManage: boolean
}

interface DraftEventReminder {
  offset_minutes: number
  notification_key: string
  sent_count?: number
  total_logs?: number
}

function formatOffsetLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min antes`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (mins === 0) return `${hours} ${hours === 1 ? "hora" : "horas"} antes`
  return `${hours} h ${mins} min antes`
}

export function EventRemindersTab({ event, sessions, canManage }: EventRemindersTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [reminders, setReminders] = useState<DraftEventReminder[]>([])
  const [offsetValue, setOffsetValue] = useState("24")
  const [offsetUnit, setOffsetUnit] = useState<"hours" | "minutes">("hours")
  const [selectedTemplate, setSelectedTemplate] = useState("recordatorio_evento")
  const [dirty, setDirty] = useState(false)

  const loadReminders = useCallback(async () => {
    try {
      setLoading(true)
      const data = await eventsService.getEventReminders(event.id)
      const list = (data?.configured_reminders ?? []).map((r) => ({
        offset_minutes: r.offset_minutes,
        notification_key: r.notification_key,
        sent_count: r.sent_count,
        total_logs: r.total_logs,
      }))
      setReminders(list)
      setDirty(false)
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

  const handleAddReminder = () => {
    const raw = Number(offsetValue)
    if (!Number.isFinite(raw) || raw <= 0 || !Number.isInteger(raw)) {
      toast.error("Ingresa una anticipación entera mayor a 0")
      return
    }
    const tpl = selectedTemplate.trim()
    if (!tpl) {
      toast.error("Selecciona o crea una plantilla de WhatsApp")
      return
    }
    const offsetMinutes = offsetUnit === "hours" ? raw * 60 : raw
    const exists = reminders.some(
      (r) => r.offset_minutes === offsetMinutes && r.notification_key === tpl
    )
    if (exists) {
      toast.info("Ya existe un recordatorio con esa misma anticipación y plantilla")
      return
    }
    setReminders((prev) =>
      [...prev, { offset_minutes: offsetMinutes, notification_key: tpl }].sort(
        (a, b) => b.offset_minutes - a.offset_minutes
      )
    )
    setDirty(true)
  }

  const handleRemoveReminder = (offsetMinutes: number, key: string) => {
    setReminders((prev) =>
      prev.filter((r) => !(r.offset_minutes === offsetMinutes && r.notification_key === key))
    )
    setDirty(true)
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      await eventsService.updateEventReminders(
        event.id,
        reminders.map((r) => ({
          offset_minutes: r.offset_minutes,
          notification_key: r.notification_key,
        }))
      )
      toast.success("Recordatorios del evento guardados exitosamente")
      await loadReminders()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudieron guardar los recordatorios del evento"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Recordatorios automáticos por WhatsApp
          </CardTitle>
          <CardDescription>
            Elige la plantilla de Meta y cuándo enviar recordatorios a los inscritos y audiencia de este evento.
          </CardDescription>
        </div>
        {canManage && (
          <Button onClick={handleSave} disabled={saving || !dirty || sessions.length === 0}>
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Guardar recordatorios
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {sessions.length === 0 ? (
          <Alert>
            <AlertDescription>
              Primero programa al menos una sesión en la pestaña <strong>Sesiones</strong> para poder activar recordatorios automáticos.
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando recordatorios configurados...
          </div>
        ) : (
          <>
            {/* Lista de recordatorios activos */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Recordatorios programados ({reminders.length})
              </Label>
              {reminders.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  Este evento aún no tiene recordatorios programados. Agrega uno abajo (por ejemplo, 24 horas y 2 horas antes).
                </div>
              ) : (
                <div className="space-y-2">
                  {reminders.map((rem) => (
                    <div
                      key={`${rem.offset_minutes}:${rem.notification_key}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 bg-card"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <Clock className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-medium text-sm">
                          {formatOffsetLabel(rem.offset_minutes)}
                        </span>
                        <Badge variant="secondary" className="font-mono text-xs">
                          {rem.notification_key}
                        </Badge>
                        {rem.sent_count ? (
                          <Badge
                            variant="outline"
                            className="text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                          >
                            {rem.sent_count} enviado(s) · {rem.total_logs ?? 0} destinatarios
                          </Badge>
                        ) : null}
                      </div>
                      {canManage ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleRemoveReminder(rem.offset_minutes, rem.notification_key)
                          }
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Quitar
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Constructor de nuevo recordatorio con vista previa real */}
            {canManage && sessions.length > 0 ? (
              <div className="rounded-lg border bg-muted/20 p-4 space-y-4">
                <p className="text-sm font-medium">Agregar recordatorio al evento</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Anticipación</Label>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={offsetValue}
                      onChange={(e) => setOffsetValue(e.target.value)}
                      placeholder="24"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Unidad</Label>
                    <Select
                      value={offsetUnit}
                      onValueChange={(v) => setOffsetUnit(v as "hours" | "minutes")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hours">Horas antes</SelectItem>
                        <SelectItem value="minutes">Minutos antes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Button type="button" className="w-full" onClick={handleAddReminder}>
                      <Plus className="h-4 w-4 mr-1.5" />
                      Agregar recordatorio
                    </Button>
                  </div>
                </div>

                <WhatsAppTemplatePicker
                  value={selectedTemplate}
                  onChange={setSelectedTemplate}
                  contextVariables={contextVariables}
                  previewData={previewData}
                  defaultNewTemplateName={`recordatorio_${event.title}`}
                  contextLabel={`Evento: ${event.title}`}
                  label="Plantilla de WhatsApp (con vista previa de este evento)"
                />
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
