import { useState, useEffect } from "react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Switch } from "@/shared/components/ui/switch"
import { Bell, Copy, Loader2, MapPin, Video } from "lucide-react"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { getApiErrorMessage } from "../lib/session-time.utils"
import type {
  RecurringMeeting,
  UpdateRecurringMeetingRequest,
  RecurrenceType,
  DayOfWeek,
  VenueRef,
} from "../types"

const EXTERNAL_VENUE_VALUE = "external"

const RECURRENCE_TYPES: { value: RecurrenceType; label: string }[] = [
  { value: "DAILY", label: "Diaria / Varios días" },
  { value: "WEEKLY", label: "Semanal" },
  { value: "BIWEEKLY", label: "Quincenal" },
  { value: "MONTHLY", label: "Mensual" },
  { value: "CUSTOM", label: "Único / Personalizado" },
]

const WEEKDAYS_PRESET: DayOfWeek[] = ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"]
const ALL_DAYS_PRESET: DayOfWeek[] = [
  "LUNES",
  "MARTES",
  "MIERCOLES",
  "JUEVES",
  "VIERNES",
  "SABADO",
  "DOMINGO",
]

const DAYS_SHORT: { value: DayOfWeek; short: string }[] = [
  { value: "LUNES", short: "Lun" },
  { value: "MARTES", short: "Mar" },
  { value: "MIERCOLES", short: "Mié" },
  { value: "JUEVES", short: "Jue" },
  { value: "VIERNES", short: "Vie" },
  { value: "SABADO", short: "Sáb" },
  { value: "DOMINGO", short: "Dom" },
]

const DAYS_OF_WEEK: { value: DayOfWeek; label: string }[] = [
  { value: "DOMINGO", label: "Domingo" },
  { value: "LUNES", label: "Lunes" },
  { value: "MARTES", label: "Martes" },
  { value: "MIERCOLES", label: "Miércoles" },
  { value: "JUEVES", label: "Jueves" },
  { value: "VIERNES", label: "Viernes" },
  { value: "SABADO", label: "Sábado" },
]

interface EditServiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: RecurringMeeting | null
  onSubmit: (id: string, data: UpdateRecurringMeetingRequest) => Promise<void>
}

export function EditServiceDialog({
  open,
  onOpenChange,
  service,
  onSubmit,
}: EditServiceDialogProps) {
  const [formData, setFormData] = useState<UpdateRecurringMeetingRequest>({})
  const [venues, setVenues] = useState<VenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [venueSelection, setVenueSelection] = useState<string>(EXTERNAL_VENUE_VALUE)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [generatingMeet, setGeneratingMeet] = useState(false)

  useEffect(() => {
    if (!open) return

    let active = true
    const loadVenues = async () => {
      try {
        setLoadingVenues(true)
        const res = await axiosInstance.get(API_ENDPOINTS.SETTINGS.VENUES + "?only_active=true")
        if (!active) return
        const raw = res.data?.data ?? res.data
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.venues) ? raw.venues : []
        setVenues(list)
      } catch (err) {
        console.error("Error al cargar espacios:", err)
      } finally {
        if (active) setLoadingVenues(false)
      }
    }

    loadVenues()
    return () => {
      active = false
    }
  }, [open])

  useEffect(() => {
    if (service && open) {
      const initialVenueId =
        service.venue_id !== undefined &&
        service.venue_id !== null &&
        String(service.venue_id).trim() !== ""
          ? String(service.venue_id)
          : null

      setFormData({
        name: service.name,
        description: service.description ?? "",
        recurrence_type: service.recurrence_type,
        day_of_week: service.day_of_week ?? undefined,
        days_of_week: service.days_of_week ?? null,
        start_time: service.start_time,
        duration_minutes: service.duration_minutes,
        location: service.location || service.venue_name || service.venue?.name || "",
        venue_id: initialVenueId,
        meet_link: service.meet_link ?? "",
        meet_link_mode: service.meet_link_mode === "PER_SESSION" ? "PER_SESSION" : "SHARED",
        weekly_reminder_enabled: Boolean(service.weekly_reminder_enabled),
        weekly_reminder_day: service.weekly_reminder_day ?? "LUNES",
        weekly_reminder_time: service.weekly_reminder_time ?? "08:00",
        weekly_reminder_template_key:
          service.weekly_reminder_template_key ?? "anuncio_culto_especial",
        is_active: service.is_active,
      })
      setVenueSelection(initialVenueId ?? EXTERNAL_VENUE_VALUE)
    }
  }, [service, open])

  const handleVenueChange = (value: string) => {
    setVenueSelection(value)
    if (value === EXTERNAL_VENUE_VALUE) {
      const wasInternal = venueSelection !== "" && venueSelection !== EXTERNAL_VENUE_VALUE
      setFormData((prev) => ({
        ...prev,
        venue_id: null,
        location: wasInternal ? "" : prev.location,
      }))
    } else {
      const selected = venues.find((v) => String(v.id) === value)
      setFormData((prev) => ({
        ...prev,
        venue_id: selected ? selected.id : value,
        location: selected
          ? selected.name
          : service?.venue_name || service?.venue?.name || prev.location,
      }))
    }
  }

  const currentRecurrence = formData.recurrence_type ?? service?.recurrence_type
  const needsDayOfWeek =
    currentRecurrence === "WEEKLY" || currentRecurrence === "BIWEEKLY"
  const isDaily = currentRecurrence === "DAILY"
  const selectedDays = formData.days_of_week ?? service?.days_of_week ?? WEEKDAYS_PRESET

  const toggleDailyDay = (day: DayOfWeek) => {
    const next = selectedDays.includes(day)
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day]
    setFormData((prev) => ({ ...prev, days_of_week: next }))
  }

  const selectedVenue = venues.find((v) => String(v.id) === venueSelection) ?? service?.venue ?? null
  const isVirtualVenue = Boolean(selectedVenue?.is_virtual)

  const handleGenerateMeet = async () => {
    if (!service) return
    try {
      setGeneratingMeet(true)
      const res = await axiosInstance.post<{ data?: { meet_link?: string }; message?: string }>(
        API_ENDPOINTS.MEETINGS.RECURRING.GENERATE_MEET(service.id)
      )
      const link = res.data?.data?.meet_link
      if (link) {
        setFormData((prev) => ({ ...prev, meet_link: link }))
        toast.success("Enlace de Google Meet generado y aplicado a las sesiones futuras")
      }
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          "No se pudo generar el enlace de Google Meet. Conecta Google Workspace en Configuración → Integraciones / SARA."
        )
      )
    } finally {
      setGeneratingMeet(false)
    }
  }

  const handleSubmit = async () => {
    if (!service) return
    if (!formData.name?.trim() || !formData.location?.trim()) return
    if (isDaily && selectedDays.length === 0) {
      toast.error("Selecciona al menos un día de la semana")
      return
    }

    try {
      setIsSubmitting(true)
      const resolvedVenueId =
        venueSelection === EXTERNAL_VENUE_VALUE || !venueSelection
          ? null
          : formData.venue_id ?? venueSelection

      const payload: UpdateRecurringMeetingRequest = {
        ...formData,
        name: formData.name.trim(),
        location: formData.location.trim(),
        venue_id: resolvedVenueId,
        day_of_week: needsDayOfWeek ? (formData.day_of_week ?? "DOMINGO") : undefined,
        days_of_week: isDaily ? selectedDays : null,
      }
      await onSubmit(service.id, payload)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Error al actualizar servicio"))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!service) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Servicio</DialogTitle>
          <DialogDescription>Modifica los datos del servicio</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Nombre *</Label>
            <Input
              id="name"
              placeholder="Ej: Culto Dominical"
              value={formData.name ?? ""}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={isSubmitting}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              placeholder="Describe el servicio..."
              rows={2}
              value={formData.description ?? ""}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              disabled={isSubmitting}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Tipo de recurrencia</Label>
              <Select
                value={formData.recurrence_type ?? service.recurrence_type}
                onValueChange={(value: RecurrenceType) =>
                  setFormData({
                    ...formData,
                    recurrence_type: value,
                    days_of_week:
                      value === "DAILY"
                        ? (selectedDays.length > 0 ? selectedDays : [...WEEKDAYS_PRESET])
                        : null,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECURRENCE_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {needsDayOfWeek && (
              <div className="grid gap-2">
                <Label>Día de la semana</Label>
                <Select
                  value={formData.day_of_week ?? service.day_of_week ?? "DOMINGO"}
                  onValueChange={(value: DayOfWeek) =>
                    setFormData({ ...formData, day_of_week: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS_OF_WEEK.map((day) => (
                      <SelectItem key={day.value} value={day.value}>
                        {day.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {isDaily && (
              <div className="col-span-2 grid gap-2 rounded-lg border bg-muted/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-medium">Días de la semana *</Label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, days_of_week: [...WEEKDAYS_PRESET] }))
                      }
                      disabled={isSubmitting}
                    >
                      Lun – Vie
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, days_of_week: [...ALL_DAYS_PRESET] }))
                      }
                      disabled={isSubmitting}
                    >
                      Todos
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_SHORT.map((d) => {
                    const active = selectedDays.includes(d.value)
                    return (
                      <Button
                        key={d.value}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className="h-8 px-3 text-xs"
                        onClick={() => toggleDailyDay(d.value)}
                        disabled={isSubmitting}
                      >
                        {d.short}
                      </Button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="start_time">Hora de inicio *</Label>
              <Input
                id="start_time"
                type="time"
                value={formData.start_time ?? service.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                disabled={isSubmitting}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="duration_minutes">Duración (minutos)</Label>
              <Input
                id="duration_minutes"
                type="number"
                min={1}
                max={1440}
                value={formData.duration_minutes ?? service.duration_minutes}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    duration_minutes: Math.max(1, Math.min(1440, parseInt(e.target.value) || 120)),
                  })
                }
                disabled={isSubmitting}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-service-venue">Espacio / Lugar *</Label>
            <Select
              value={venueSelection}
              onValueChange={handleVenueChange}
              disabled={loadingVenues || isSubmitting}
            >
              <SelectTrigger id="edit-service-venue">
                <SelectValue
                  placeholder={
                    loadingVenues
                      ? "Cargando espacios..."
                      : "Selecciona un espacio o ubicación externa"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {service.venue_id &&
                  !venues.some((v) => String(v.id) === String(service.venue_id)) && (
                    <SelectItem value={String(service.venue_id)}>
                      {service.venue_name ||
                        service.venue?.name ||
                        service.location ||
                        `Espacio #${service.venue_id}`}
                    </SelectItem>
                  )}
                {venues.map((venue) => (
                  <SelectItem key={String(venue.id)} value={String(venue.id)}>
                    {venue.name}
                    {venue.is_virtual ? " (Virtual)" : ""}
                    {venue.capacity ? ` · Cap. ${venue.capacity}` : ""}
                  </SelectItem>
                ))}
                <SelectItem value={EXTERNAL_VENUE_VALUE}>
                  Ubicación externa (fuera de la iglesia)
                </SelectItem>
              </SelectContent>
            </Select>

            {venueSelection === EXTERNAL_VENUE_VALUE && (
              <div className="grid gap-1.5 pt-1">
                <Label htmlFor="location">Ubicación externa *</Label>
                <Input
                  id="location"
                  placeholder="Ej: Finca de Retiros La Montaña"
                  value={formData.location ?? ""}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  disabled={isSubmitting}
                />
                <p className="text-xs text-muted-foreground">
                  Las ubicaciones externas no bloquean salones internos de la iglesia.
                </p>
              </div>
            )}

            {venueSelection && venueSelection !== EXTERNAL_VENUE_VALUE && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>
                  Espacio asignado:{" "}
                  <strong className="text-foreground">{formData.location ?? service.location}</strong>
                </span>
              </p>
            )}
          </div>

          {(isVirtualVenue || Boolean(formData.meet_link)) && (
            <div className="grid gap-3 rounded-lg border bg-muted/20 p-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-medium flex items-center gap-1.5">
                  <Video className="h-3.5 w-3.5 text-primary" />
                  Modo de enlace de Google Meet
                </Label>
                <Select
                  value={formData.meet_link_mode ?? "SHARED"}
                  onValueChange={(v) =>
                    setFormData((prev) => ({
                      ...prev,
                      meet_link_mode: v as "SHARED" | "PER_SESSION",
                    }))
                  }
                  disabled={isSubmitting || generatingMeet}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SHARED">
                      Enlace único reutilizable para todas las sesiones
                    </SelectItem>
                    <SelectItem value="PER_SESSION">
                      Enlace individual automático para cada sesión
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(formData.meet_link_mode ?? "SHARED") === "SHARED" ? (
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="edit-service-meet-link" className="text-xs text-muted-foreground">
                      URL fija de Google Meet
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs gap-1.5"
                      disabled={generatingMeet || isSubmitting}
                      onClick={() => void handleGenerateMeet()}
                    >
                      {generatingMeet ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Video className="h-3.5 w-3.5 text-primary" />
                      )}
                      {formData.meet_link ? "Regenerar Meet" : "Generar enlace Meet"}
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="edit-service-meet-link"
                      placeholder="https://meet.google.com/xxx-xxxx-xxx"
                      value={formData.meet_link ?? ""}
                      onChange={(e) => setFormData({ ...formData, meet_link: e.target.value })}
                      disabled={isSubmitting || generatingMeet}
                      className="font-mono text-xs"
                    />
                    {formData.meet_link ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        title="Copiar enlace"
                        onClick={() => {
                          void navigator.clipboard?.writeText(String(formData.meet_link))
                          toast.success("Enlace de Google Meet copiado")
                        }}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Cada nueva sesión generada creará automáticamente su propio enlace de Google Meet en el calendario.
                </p>
              )}
            </div>
          )}

          {/* Aviso semanal automático (1 vez por semana para no saturar) */}
          <div className="grid gap-3 rounded-lg border p-3 bg-muted/15">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="weekly-reminder-switch" className="text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                  <Bell className="h-3.5 w-3.5 text-primary" />
                  Aviso semanal automático por WhatsApp
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Envía 1 solo recordatorio a la semana a la congregación activa con el horario y enlace fijo (sin saturar).
                </p>
              </div>
              <Switch
                id="weekly-reminder-switch"
                checked={Boolean(formData.weekly_reminder_enabled)}
                onCheckedChange={(checked) =>
                  setFormData((prev) => ({ ...prev, weekly_reminder_enabled: checked }))
                }
                disabled={isSubmitting}
              />
            </div>

            {formData.weekly_reminder_enabled && (
              <div className="grid gap-3 pt-1 border-t">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Día de envío</Label>
                    <Select
                      value={formData.weekly_reminder_day ?? "LUNES"}
                      onValueChange={(v) =>
                        setFormData((prev) => ({
                          ...prev,
                          weekly_reminder_day: v as DayOfWeek,
                        }))
                      }
                      disabled={isSubmitting}
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DAYS_OF_WEEK.map((d) => (
                          <SelectItem key={`wr-${d.value}`} value={d.value}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Hora de envío</Label>
                    <Input
                      type="time"
                      value={formData.weekly_reminder_time ?? "08:00"}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          weekly_reminder_time: e.target.value,
                        }))
                      }
                      disabled={isSubmitting}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
                <WhatsAppTemplatePicker
                  value={formData.weekly_reminder_template_key ?? "anuncio_culto_especial"}
                  onChange={(tpl) =>
                    setFormData((prev) => ({ ...prev, weekly_reminder_template_key: tpl }))
                  }
                  defaultNewTemplateName={`aviso_semanal_${formData.name || service.name}`}
                  contextLabel={`Aviso semanal: ${formData.name || service.name}`}
                  label="Plantilla de WhatsApp para el aviso semanal"
                  disabled={isSubmitting}
                />
              </div>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="is_active"
              checked={formData.is_active ?? service.is_active}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_active: checked })
              }
            />
            <Label htmlFor="is_active">Servicio activo</Label>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              isSubmitting ||
              !formData.name?.trim() ||
              !formData.location?.trim()
            }
          >
            {isSubmitting ? "Guardando..." : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
