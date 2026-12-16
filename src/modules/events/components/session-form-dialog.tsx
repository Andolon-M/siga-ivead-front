import { useState, useEffect } from "react"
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
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Globe, Loader2, Lock, MapPin } from "lucide-react"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import {
  computeEndDateFromDuration,
  durationFromRange,
  formatCalculatedEndLabel,
  getDurationMinutes,
  type DurationUnit,
} from "@/shared/utils/duration.utils"
import {
  ConflictResolutionDialog,
  type ConflictItem,
} from "@/shared/components/conflict-resolution-dialog"
import type { CreateSessionData, EventSession, EventVenueRef, MemberStatus } from "../types"
import { MEMBER_STATUS_LABELS } from "../types"

const MEMBER_STATUS_OPTIONS: MemberStatus[] = ["VISITANTE", "ASISTENTE", "ACTIVO", "INACTIVO"]
const EXTERNAL_VENUE_VALUE = "external"

export interface SessionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session?: EventSession | null
  defaultLocation?: string
  defaultVenueId?: string | number | null
  defaultCapacity?: number | null
  defaultIsPublic?: boolean
  defaultAllowedStatuses?: MemberStatus[] | null
  onSubmit: (data: CreateSessionData) => Promise<void>
}

/**
 * Convierte una fecha ISO a formato compatible con input[type="datetime-local"] (YYYY-MM-DDTHH:mm)
 * respetando la zona horaria local del navegador.
 */
function isoToDateTimeLocal(isoString?: string): string {
  if (!isoString) return ""
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ""

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

/**
 * Convierte el valor local de input[type="datetime-local"] a formato ISO 8601.
 */
function dateTimeLocalToIso(localValue: string): string {
  const date = new Date(localValue)
  if (Number.isNaN(date.getTime())) {
    return localValue
  }
  return date.toISOString()
}

export function SessionFormDialog({
  open,
  onOpenChange,
  session,
  defaultLocation = "",
  defaultVenueId = null,
  defaultCapacity = null,
  defaultIsPublic = true,
  defaultAllowedStatuses = null,
  onSubmit,
}: SessionFormDialogProps) {
  const isEditing = Boolean(session)

  const [venues, setVenues] = useState<EventVenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [venueSelection, setVenueSelection] = useState<string>("")
  const [venueId, setVenueId] = useState<string | number | null>(null)
  const [venueTouched, setVenueTouched] = useState(false)

  const [title, setTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [durationValue, setDurationValue] = useState("2")
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("hours")
  const [location, setLocation] = useState("")
  const [capacity, setCapacity] = useState("")
  const [observations, setObservations] = useState("")
  const [isPublic, setIsPublic] = useState(true)
  const [allowedMemberStatuses, setAllowedMemberStatuses] = useState<MemberStatus[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pendingPayload, setPendingPayload] = useState<CreateSessionData | null>(null)
  const [conflictState, setConflictState] = useState<{
    conflicts: ConflictItem[]
    warnings: any[]
    canOverride: boolean
  } | null>(null)
  const [conflictSubmitting, setConflictSubmitting] = useState(false)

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
    if (!open) {
      setConflictState(null)
      setPendingPayload(null)
      return
    }

    setErrors({})
    setVenueTouched(false)
    setConflictState(null)
    setPendingPayload(null)

    if (session) {
      const existingVenueId =
        session.venue_id !== undefined &&
        session.venue_id !== null &&
        String(session.venue_id).trim() !== ""
          ? String(session.venue_id)
          : null

      setTitle(session.title || "")
      setStartDate(isoToDateTimeLocal(session.startDate || session.start_date))
      const initialDuration = durationFromRange(
        session.startDate || session.start_date,
        session.endDate || session.end_date,
        2
      )
      setDurationValue(initialDuration.value)
      setDurationUnit(initialDuration.unit)
      setLocation(session.location || session.venue_name || session.venue?.name || "")
      setVenueId(existingVenueId)
      setVenueSelection(existingVenueId ?? EXTERNAL_VENUE_VALUE)
      setCapacity(
        session.capacity && session.capacity > 0 ? String(session.capacity) : ""
      )
      setObservations(session.observations || "")
      setIsPublic(session.is_public ?? true)
      setAllowedMemberStatuses(
        Array.isArray(session.allowed_member_statuses)
          ? session.allowed_member_statuses
          : []
      )
    } else {
      const inheritedPublic = defaultIsPublic ?? true
      const inheritedVenueId =
        defaultVenueId !== undefined &&
        defaultVenueId !== null &&
        String(defaultVenueId).trim() !== ""
          ? String(defaultVenueId)
          : null

      setTitle("")
      setStartDate("")
      setDurationValue("2")
      setDurationUnit("hours")
      setLocation(defaultLocation || "")
      setVenueId(inheritedVenueId)
      setVenueSelection(
        inheritedVenueId ?? (defaultLocation.trim() ? EXTERNAL_VENUE_VALUE : "")
      )
      setCapacity(
        defaultCapacity && defaultCapacity > 0 ? String(defaultCapacity) : ""
      )
      setObservations("")
      setIsPublic(inheritedPublic)
      setAllowedMemberStatuses(
        !inheritedPublic && Array.isArray(defaultAllowedStatuses)
          ? defaultAllowedStatuses
          : []
      )
    }
  }, [
    open,
    session,
    defaultLocation,
    defaultVenueId,
    defaultCapacity,
    defaultIsPublic,
    defaultAllowedStatuses,
  ])

  // Si se crea una nueva sesión con defaultLocation pero sin defaultVenueId,
  // vincula automáticamente el espacio si el nombre coincide con un espacio activo.
  useEffect(() => {
    if (!open || session || venueTouched || defaultVenueId || !defaultLocation.trim()) return
    const normalized = defaultLocation.trim().toLowerCase()
    const matched = venues.find((v) => v.name.trim().toLowerCase() === normalized)
    if (matched) {
      setVenueSelection(String(matched.id))
      setVenueId(matched.id)
      setLocation(matched.name)
    }
  }, [open, session, venueTouched, defaultVenueId, defaultLocation, venues])

  const handleVenueChange = (value: string) => {
    setVenueTouched(true)
    setVenueSelection(value)
    if (value === EXTERNAL_VENUE_VALUE) {
      const wasInternal = venueSelection !== "" && venueSelection !== EXTERNAL_VENUE_VALUE
      setVenueId(null)
      if (wasInternal) {
        setLocation("")
      }
    } else {
      const selected = venues.find((v) => String(v.id) === value)
      setVenueId(selected ? selected.id : value)
      if (selected) {
        setLocation(selected.name)
      }
    }
    clearFieldError("location")
  }

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {}

    if (!title.trim()) {
      nextErrors.title = "El título de la sesión es requerido"
    } else if (title.trim().length > 255) {
      nextErrors.title = "El título no puede exceder 255 caracteres"
    }

    if (!startDate) {
      nextErrors.startDate = "La fecha y hora de inicio es requerida"
    } else if (Number.isNaN(new Date(startDate).getTime())) {
      nextErrors.startDate = "La fecha de inicio no es válida"
    }

    const durationMins = getDurationMinutes(durationValue, durationUnit)
    if (!durationMins) {
      nextErrors.duration = "Ingresa una duración mayor a 0"
    } else if (durationMins > 60 * 24 * 14) {
      nextErrors.duration = "La duración no puede superar los 14 días"
    }

    if (location.trim().length > 255) {
      nextErrors.location = "La ubicación no puede exceder 255 caracteres"
    }

    if (capacity.trim() !== "") {
      const parsedCapacity = Number(capacity)
      if (
        Number.isNaN(parsedCapacity) ||
        !Number.isInteger(parsedCapacity) ||
        parsedCapacity < 1
      ) {
        nextErrors.capacity = "La capacidad debe ser un número entero mayor o igual a 1"
      } else if (parsedCapacity > 10000) {
        nextErrors.capacity = "La capacidad no puede superar 10,000"
      }
    }

    if (!isPublic && allowedMemberStatuses.length === 0) {
      nextErrors.allowed_member_statuses =
        "Selecciona al menos un estado de miembro permitido"
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const extractConflictState = (err: any) => {
    const status = err?.response?.status
    const conflictData = err?.response?.data?.data
    if (status === 409 && Array.isArray(conflictData?.conflicts)) {
      return {
        conflicts: conflictData.conflicts as ConflictItem[],
        warnings: Array.isArray(conflictData.warnings) ? conflictData.warnings : [],
        canOverride: Boolean(conflictData.can_override),
      }
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const computedEnd = computeEndDateFromDuration(startDate, durationValue, durationUnit)
    if (!computedEnd) return

    const payload: CreateSessionData = {
      title: title.trim(),
      startDate: dateTimeLocalToIso(startDate),
      endDate: computedEnd.toISOString(),
      location: location.trim(),
      venue_id:
        venueSelection === EXTERNAL_VENUE_VALUE || !venueSelection
          ? null
          : venueId ?? venueSelection,
      capacity: capacity.trim() !== "" ? Number(capacity) : 0,
      observations: observations.trim() || null,
      is_public: isPublic,
      allowed_member_statuses: isPublic ? null : allowedMemberStatuses,
    }

    try {
      setSubmitting(true)
      await onSubmit(payload)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setPendingPayload(payload)
        setConflictState(detected)
        return
      }
      // Otros errores ya son notificados por el hook llamador
    } finally {
      setSubmitting(false)
    }
  }

  const handleLinkToEntry = async (entryId: string | number) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onSubmit({
        ...pendingPayload,
        linked_entry_id: entryId,
      })
      setConflictState(null)
      setPendingPayload(null)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setConflictState(detected)
      }
    } finally {
      setConflictSubmitting(false)
    }
  }

  const handleOverrideConfirm = async (reason: string) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onSubmit({
        ...pendingPayload,
        override_conflict: true,
        conflict_override_reason: reason,
      })
      setConflictState(null)
      setPendingPayload(null)
      onOpenChange(false)
    } catch (err) {
      const detected = extractConflictState(err)
      if (detected) {
        setConflictState(detected)
      }
    } finally {
      setConflictSubmitting(false)
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar Sesión" : "Nueva Sesión"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Modifica el horario, ubicación o capacidad de esta sesión."
              : "Define el horario, ubicación y capacidad para la nueva sesión del evento."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="session-title">
              Título <span className="text-destructive">*</span>
            </Label>
            <Input
              id="session-title"
              placeholder="Ej: Sesión de Apertura"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                clearFieldError("title")
              }}
              disabled={submitting}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="session-start-date">
                Fecha y hora de inicio <span className="text-destructive">*</span>
              </Label>
              <Input
                id="session-start-date"
                type="datetime-local"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value)
                  clearFieldError("startDate")
                  clearFieldError("duration")
                }}
                disabled={submitting}
              />
              {errors.startDate && (
                <p className="text-xs text-destructive">{errors.startDate}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="session-duration">
                Duración <span className="text-destructive">*</span>
              </Label>
              <div className="flex gap-2">
                <Input
                  id="session-duration"
                  type="number"
                  min={durationUnit === "hours" ? 0.5 : 1}
                  step={durationUnit === "hours" ? "0.5" : "1"}
                  placeholder={durationUnit === "hours" ? "Ej: 2" : "Ej: 90"}
                  value={durationValue}
                  onChange={(e) => {
                    setDurationValue(e.target.value)
                    clearFieldError("duration")
                  }}
                  disabled={submitting}
                  className="w-24"
                />
                <Select
                  value={durationUnit}
                  onValueChange={(v) => {
                    setDurationUnit(v as DurationUnit)
                    clearFieldError("duration")
                  }}
                  disabled={submitting}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hours">Horas</SelectItem>
                    <SelectItem value="minutes">Minutos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(() => {
                const endLabel = formatCalculatedEndLabel(
                  computeEndDateFromDuration(startDate, durationValue, durationUnit)
                )
                return endLabel ? (
                  <p className="text-[11px] text-muted-foreground">{endLabel}</p>
                ) : null
              })()}
              {errors.duration && (
                <p className="text-xs text-destructive">{errors.duration}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="session-venue">Espacio / Lugar</Label>
            <Select
              value={venueSelection}
              onValueChange={handleVenueChange}
              disabled={loadingVenues || submitting}
            >
              <SelectTrigger id="session-venue">
                <SelectValue
                  placeholder={
                    loadingVenues
                      ? "Cargando espacios..."
                      : "Selecciona un espacio o ubicación externa"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {session?.venue_id &&
                  !venues.some((v) => String(v.id) === String(session.venue_id)) && (
                    <SelectItem value={String(session.venue_id)}>
                      {session.venue_name ||
                        session.venue?.name ||
                        session.location ||
                        `Espacio #${session.venue_id}`}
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
              <div className="space-y-1.5 pt-1">
                <Label htmlFor="session-location">Ubicación externa</Label>
                <Input
                  id="session-location"
                  placeholder="Ej: Finca de Retiros La Montaña"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value)
                    clearFieldError("location")
                  }}
                  disabled={submitting}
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
                  Espacio asignado: <strong className="text-foreground">{location}</strong>
                </span>
              </p>
            )}

            {errors.location && (
              <p className="text-xs text-destructive">{errors.location}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="session-capacity">Capacidad (opcional)</Label>
            <Input
              id="session-capacity"
              type="number"
              min={1}
              max={10000}
              step={1}
              placeholder="Sin límite si se deja vacío"
              value={capacity}
              onChange={(e) => {
                setCapacity(e.target.value)
                clearFieldError("capacity")
              }}
              disabled={submitting}
            />
            {errors.capacity && (
              <p className="text-xs text-destructive">{errors.capacity}</p>
            )}
          </div>

          {/* Audiencia de la sesión */}
          <div className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label
                  htmlFor="session-is-public-switch"
                  className="text-sm font-medium flex items-center gap-2 cursor-pointer"
                >
                  {isPublic ? (
                    <Globe className="h-4 w-4 text-primary" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  )}
                  Abierto a todo el público
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isPublic
                    ? "Cualquier persona o miembro puede asistir a esta sesión."
                    : "Restringido únicamente a los estados de miembro seleccionados."}
                </p>
              </div>
              <Switch
                id="session-is-public-switch"
                checked={isPublic}
                disabled={submitting}
                onCheckedChange={(checked) => {
                  setIsPublic(checked)
                  if (checked) {
                    clearFieldError("allowed_member_statuses")
                  }
                }}
              />
            </div>

            {!isPublic && (
              <div className="space-y-2 pt-1">
                <Label className="text-xs font-medium text-muted-foreground">
                  Estados de miembro permitidos *
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  {MEMBER_STATUS_OPTIONS.map((status) => {
                    const checked = allowedMemberStatuses.includes(status)
                    return (
                      <label
                        key={status}
                        htmlFor={`session-audience-${status}`}
                        className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                          checked
                            ? "border-primary bg-primary/5 font-medium"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <Checkbox
                          id={`session-audience-${status}`}
                          checked={checked}
                          disabled={submitting}
                          onCheckedChange={(isChecked) => {
                            setAllowedMemberStatuses((prev) =>
                              isChecked
                                ? prev.includes(status)
                                  ? prev
                                  : [...prev, status]
                                : prev.filter((s) => s !== status)
                            )
                            clearFieldError("allowed_member_statuses")
                          }}
                        />
                        <span>{MEMBER_STATUS_LABELS[status]}</span>
                      </label>
                    )
                  })}
                </div>
                {errors.allowed_member_statuses && (
                  <p className="text-xs text-destructive">
                    {errors.allowed_member_statuses}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="session-observations">Observaciones / Detalles (opcional)</Label>
            <Textarea
              id="session-observations"
              rows={3}
              placeholder="Ej: Requerimientos técnicos, materiales, temas a tratar o indicaciones para asistentes..."
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              disabled={submitting}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditing ? "Guardar Cambios" : "Crear Sesión"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <ConflictResolutionDialog
      open={Boolean(conflictState)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setConflictState(null)
        }
      }}
      conflicts={conflictState?.conflicts ?? []}
      warnings={conflictState?.warnings ?? []}
      canOverride={conflictState?.canOverride ?? false}
      submitting={conflictSubmitting}
      onLinkToEntry={handleLinkToEntry}
      onOverrideConfirm={handleOverrideConfirm}
    />
    </>
  )
}
