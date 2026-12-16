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
import { CalendarDays, MapPin } from "lucide-react"
import { format } from "date-fns"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { getApiErrorMessage } from "../lib/session-time.utils"
import type {
  CreateRecurringMeetingRequest,
  RecurrenceType,
  DayOfWeek,
  SpecialServiceTypeRef,
  VenueRef,
} from "../types"

const EXTERNAL_VENUE_VALUE = "external"
const NONE_SPECIAL_TYPE = "none"

const RECURRENCE_TYPES: { value: RecurrenceType; label: string; hint: string }[] = [
  { value: "DAILY", label: "Diaria / Varios días", hint: "Se repite en los días seleccionados (ej. Lunes a Viernes). Se genera automáticamente cada semana." },
  { value: "WEEKLY", label: "Semanal", hint: "Se repite cada semana en el día elegido. Se genera automáticamente cada mes." },
  { value: "BIWEEKLY", label: "Quincenal", hint: "Se repite cada 15 días en el día elegido. Se genera automáticamente cada mes." },
  { value: "MONTHLY", label: "Mensual", hint: "Una vez al mes. Se genera automáticamente." },
  { value: "CUSTOM", label: "Único / Individual", hint: "Reunión puntual en una fecha específica (no recurrente)" },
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

export interface CreateServiceInitialSession {
  session_date: string // YYYY-MM-DD
  special_type_id?: string | null
  notes?: string
}

export interface CreateServiceSubmitPayload {
  meeting: CreateRecurringMeetingRequest
  initialSession?: CreateServiceInitialSession
}

interface CreateServiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: CreateServiceSubmitPayload) => Promise<void>
  defaultDate?: Date | null
}

const getInitialFormState = (): CreateRecurringMeetingRequest => ({
  name: "",
  description: "",
  recurrence_type: "WEEKLY",
  day_of_week: "DOMINGO",
  start_time: "10:00",
  duration_minutes: 120,
  location: "",
  venue_id: null,
  is_active: true,
})

export function CreateServiceDialog({
  open,
  onOpenChange,
  onSubmit,
  defaultDate,
}: CreateServiceDialogProps) {
  const [formData, setFormData] = useState<CreateRecurringMeetingRequest>(getInitialFormState)
  const [venues, setVenues] = useState<VenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [specialTypes, setSpecialTypes] = useState<SpecialServiceTypeRef[]>([])
  const [loadingSpecialTypes, setLoadingSpecialTypes] = useState(false)
  const [venueSelection, setVenueSelection] = useState<string>("")
  const [sessionDate, setSessionDate] = useState<string>(
    defaultDate ? format(defaultDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd")
  )
  const [specialTypeId, setSpecialTypeId] = useState<string>(NONE_SPECIAL_TYPE)
  const [sessionNotes, setSessionNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return

    let active = true
    const loadCatalogs = async () => {
      try {
        setLoadingVenues(true)
        setLoadingSpecialTypes(true)
        const [venuesRes, specialTypesRes] = await Promise.allSettled([
          axiosInstance.get(API_ENDPOINTS.SETTINGS.VENUES + "?only_active=true"),
          axiosInstance.get(API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPES + "?only_active=true"),
        ])
        if (!active) return

        if (venuesRes.status === "fulfilled") {
          const raw = venuesRes.value.data?.data ?? venuesRes.value.data
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.venues) ? raw.venues : []
          setVenues(list)
        }
        if (specialTypesRes.status === "fulfilled") {
          const raw = specialTypesRes.value.data?.data ?? specialTypesRes.value.data
          const list = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.special_service_types)
              ? raw.special_service_types
              : []
          setSpecialTypes(list)
        }
      } catch (err) {
        console.error("Error al cargar catálogos de servicio:", err)
      } finally {
        if (active) {
          setLoadingVenues(false)
          setLoadingSpecialTypes(false)
        }
      }
    }

    void loadCatalogs()
    return () => {
      active = false
    }
  }, [open])

  const needsDayOfWeek = formData.recurrence_type === "WEEKLY" || formData.recurrence_type === "BIWEEKLY"
  const isDaily = formData.recurrence_type === "DAILY"
  const isCustom = formData.recurrence_type === "CUSTOM"
  const selectedDays = formData.days_of_week ?? WEEKDAYS_PRESET

  const toggleDailyDay = (day: DayOfWeek) => {
    const current = formData.days_of_week ?? WEEKDAYS_PRESET
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day]
    setFormData((prev) => ({ ...prev, days_of_week: next }))
  }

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
        location: selected ? selected.name : prev.location,
      }))
    }
  }

  const resetForm = () => {
    setFormData(getInitialFormState())
    setVenueSelection("")
    setSessionDate(defaultDate ? format(defaultDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"))
    setSpecialTypeId(NONE_SPECIAL_TYPE)
    setSessionNotes("")
  }

  const handleSubmit = async () => {
    if (!formData.name.trim() || formData.name.trim().length < 3) {
      toast.error("El nombre debe tener al menos 3 caracteres")
      return
    }
    if (!venueSelection) {
      toast.error("Selecciona un espacio o una ubicación externa")
      return
    }
    if (!formData.location.trim() || formData.location.trim().length < 3) {
      toast.error("La ubicación debe tener al menos 3 caracteres")
      return
    }
    if (needsDayOfWeek && !formData.day_of_week) {
      toast.error("Selecciona el día de la semana")
      return
    }
    if (isDaily && selectedDays.length === 0) {
      toast.error("Selecciona al menos un día de la semana")
      return
    }
    if (isCustom && !sessionDate) {
      toast.error("Selecciona la fecha de la reunión individual")
      return
    }

    try {
      setIsSubmitting(true)
      const resolvedVenueId =
        venueSelection === EXTERNAL_VENUE_VALUE || !venueSelection
          ? null
          : formData.venue_id ?? venueSelection

      const meetingPayload: CreateRecurringMeetingRequest = {
        ...formData,
        name: formData.name.trim(),
        location: formData.location.trim(),
        venue_id: resolvedVenueId,
        description: formData.description?.trim() || undefined,
        day_of_week: needsDayOfWeek ? formData.day_of_week : undefined,
        days_of_week: isDaily ? selectedDays : null,
      }

      await onSubmit({
        meeting: meetingPayload,
        initialSession: isCustom
          ? {
              session_date: sessionDate,
              special_type_id: specialTypeId === NONE_SPECIAL_TYPE ? null : specialTypeId,
              notes: sessionNotes.trim() || undefined,
            }
          : undefined,
      })

      resetForm()
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Error al crear el servicio"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const selectedRecurrenceInfo = RECURRENCE_TYPES.find((t) => t.value === formData.recurrence_type)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuevo Servicio / Culto</DialogTitle>
          <DialogDescription>
            Crea un culto recurrente o una reunión individual con fecha específica.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Nombre *</Label>
            <Input
              id="name"
              placeholder={isCustom ? "Ej: Vigilia de Oración" : "Ej: Culto Dominical"}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={isSubmitting}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              placeholder="Describe el servicio o reunión..."
              rows={2}
              value={formData.description ?? ""}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              disabled={isSubmitting}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Tipo de recurrencia</Label>
              <Select
                value={formData.recurrence_type}
                onValueChange={(value: RecurrenceType) =>
                  setFormData({
                    ...formData,
                    recurrence_type: value,
                    day_of_week:
                      value === "WEEKLY" || value === "BIWEEKLY"
                        ? formData.day_of_week ?? "DOMINGO"
                        : undefined,
                    days_of_week:
                      value === "DAILY"
                        ? (formData.days_of_week && formData.days_of_week.length > 0
                            ? formData.days_of_week
                            : WEEKDAYS_PRESET)
                        : null,
                  })
                }
                disabled={isSubmitting}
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
              {selectedRecurrenceInfo && (
                <p className="text-xs text-muted-foreground">{selectedRecurrenceInfo.hint}</p>
              )}
            </div>

            {needsDayOfWeek && (
              <div className="grid gap-2">
                <Label>Día de la semana *</Label>
                <Select
                  value={formData.day_of_week ?? "DOMINGO"}
                  onValueChange={(value: DayOfWeek) =>
                    setFormData({ ...formData, day_of_week: value })
                  }
                  disabled={isSubmitting}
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
              <div className="sm:col-span-2 grid gap-2 rounded-lg border bg-muted/20 p-3">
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

            {isCustom && (
              <div className="grid gap-2">
                <Label htmlFor="session_date">Fecha de la reunión *</Label>
                <Input
                  id="session_date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="start_time">Hora de inicio *</Label>
              <Input
                id="start_time"
                type="time"
                value={formData.start_time}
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
                value={formData.duration_minutes}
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
            <Label htmlFor="service-venue">Espacio / Lugar *</Label>
            <Select
              value={venueSelection}
              onValueChange={handleVenueChange}
              disabled={loadingVenues || isSubmitting}
            >
              <SelectTrigger id="service-venue">
                <SelectValue
                  placeholder={
                    loadingVenues
                      ? "Cargando espacios..."
                      : "Selecciona un espacio o ubicación externa"
                  }
                />
              </SelectTrigger>
              <SelectContent>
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
                  value={formData.location}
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
                  Espacio asignado: <strong className="text-foreground">{formData.location}</strong>
                </span>
              </p>
            )}
          </div>

          {isCustom && (
            <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <CalendarDays className="h-4 w-4 text-primary" />
                <span>Sesión inicial automática</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Se creará la reunión y se agendará automáticamente en la fecha seleccionada. Si luego necesitas agregar más fechas, podrás hacerlo desde &ldquo;Apartar fechas&rdquo;.
              </p>
              <div className="grid gap-1.5">
                <Label htmlFor="create_special_type">Enfoque / Culto Especial</Label>
                <Select
                  value={specialTypeId}
                  onValueChange={setSpecialTypeId}
                  disabled={loadingSpecialTypes || isSubmitting}
                >
                  <SelectTrigger id="create_special_type">
                    <SelectValue
                      placeholder={
                        loadingSpecialTypes ? "Cargando tipos..." : "Ninguno (Culto regular)"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_SPECIAL_TYPE}>Ninguno (Culto regular)</SelectItem>
                    {specialTypes.map((type) => (
                      <SelectItem key={String(type.id)} value={String(type.id)}>
                        <span className="inline-flex items-center gap-2">
                          {type.badge_color && (
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: type.badge_color }}
                            />
                          )}
                          <span>{type.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="session_notes">Notas de la sesión (opcional)</Label>
                <Input
                  id="session_notes"
                  placeholder="Ej: Traer invitados especiales..."
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          )}

          <div className="flex items-center space-x-2">
            <Switch
              id="is_active"
              checked={formData.is_active ?? true}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, is_active: checked })
              }
              disabled={isSubmitting}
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
              !formData.name.trim() ||
              !venueSelection ||
              !formData.location.trim() ||
              (needsDayOfWeek && !formData.day_of_week) ||
              (isCustom && !sessionDate)
            }
          >
            {isSubmitting
              ? "Creando..."
              : isCustom
                ? "Crear y Agendar Reunión"
                : "Crear Servicio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
