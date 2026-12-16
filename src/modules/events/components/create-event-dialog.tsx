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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { Switch } from "@/shared/components/ui/switch"
import { Checkbox } from "@/shared/components/ui/checkbox"
import { Calendar, DollarSign, Globe, ImagePlus, Loader2, Lock, MapPin, Trash2 } from "lucide-react"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import {
  computeEndDateFromDuration,
  formatCalculatedEndLabel,
  getDurationMinutes,
  type DurationUnit,
} from "@/shared/utils/duration.utils"
import { ministriesService } from "@/modules/ministries/services/ministries.service"
import type { Ministry } from "@/modules/ministries/types"
import type { CreateEventRequest, EventVenueRef, MemberStatus } from "../types"
import { MEMBER_STATUS_LABELS } from "../types"

const MEMBER_STATUS_OPTIONS: MemberStatus[] = ["VISITANTE", "ASISTENTE", "ACTIVO", "INACTIVO"]
const EXTERNAL_VENUE_VALUE = "external"

interface CreateEventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: CreateEventRequest) => Promise<void> | void
}

export function CreateEventDialog({ open, onOpenChange, onSubmit }: CreateEventDialogProps) {
  const [ministries, setMinistries] = useState<Ministry[]>([])
  const [loadingMinistries, setLoadingMinistries] = useState(false)
  const [venues, setVenues] = useState<EventVenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [venueSelection, setVenueSelection] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [hasMultipleSessions, setHasMultipleSessions] = useState(false)
  const [sessionStartDate, setSessionStartDate] = useState("")
  const [sessionDurationValue, setSessionDurationValue] = useState("2")
  const [sessionDurationUnit, setSessionDurationUnit] = useState<DurationUnit>("hours")
  const [sessionObservations, setSessionObservations] = useState("")
  const [isPublic, setIsPublic] = useState(true)
  const [allowedMemberStatuses, setAllowedMemberStatuses] = useState<MemberStatus[]>([])

  const [formData, setFormData] = useState<{
    title: string
    description: string
    location: string
    venue_id: string | number | null
    max_capacity?: number
    has_price: boolean
    price?: number
    ministry_id?: string
  }>({
    title: "",
    description: "",
    location: "",
    venue_id: null,
    max_capacity: undefined,
    has_price: false,
    price: undefined,
    ministry_id: undefined,
  })

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    if (!file) return

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]
    if (!allowed.includes(file.type)) {
      setFormErrors((prev) => ({
        ...prev,
        image: "Solo se permiten imágenes JPG, PNG, WEBP o GIF",
      }))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormErrors((prev) => ({
        ...prev,
        image: "La imagen no puede superar los 5MB",
      }))
      return
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    setFormErrors((prev) => {
      const { image, ...rest } = prev
      return rest
    })
  }

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(null)
    setImagePreview(null)
  }

  // Cargar ministerios y espacios activos cuando se abre el diálogo
  useEffect(() => {
    if (open) {
      loadMinistries()
      loadVenues()
      setFormErrors({})
    }
  }, [open])

  const loadMinistries = async () => {
    try {
      setLoadingMinistries(true)
      const res = await ministriesService.getMinistries({ pageSize: 100 })
      if ("data" in res && Array.isArray(res.data)) {
        setMinistries(res.data)
      } else if (Array.isArray(res)) {
        setMinistries(res)
      }
    } catch (err) {
      console.error("Error al cargar ministerios:", err)
    } finally {
      setLoadingMinistries(false)
    }
  }

  const loadVenues = async () => {
    try {
      setLoadingVenues(true)
      const res = await axiosInstance.get(API_ENDPOINTS.SETTINGS.VENUES + "?only_active=true")
      const raw = res.data?.data ?? res.data
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.venues) ? raw.venues : []
      setVenues(list)
    } catch (err) {
      console.error("Error al cargar espacios:", err)
    } finally {
      setLoadingVenues(false)
    }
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
    if (formErrors.location) {
      setFormErrors((prev) => ({ ...prev, location: "" }))
    }
  }

  const validate = (): boolean => {
    const errors: Record<string, string> = {}

    if (!formData.title.trim()) {
      errors.title = "El título es requerido"
    } else if (formData.title.trim().length < 3) {
      errors.title = "El título debe tener al menos 3 caracteres"
    } else if (formData.title.trim().length > 255) {
      errors.title = "El título no puede exceder 255 caracteres"
    }

    if (!formData.description.trim()) {
      errors.description = "La descripción es requerida"
    } else if (formData.description.trim().length < 10) {
      errors.description = "La descripción debe tener al menos 10 caracteres"
    } else if (formData.description.trim().length > 1000) {
      errors.description = "La descripción no puede exceder 1000 caracteres"
    }

    if (!venueSelection) {
      errors.location = "Selecciona un espacio o una ubicación externa"
    } else if (!formData.location.trim()) {
      errors.location = "La ubicación es requerida"
    } else if (formData.location.trim().length < 3) {
      errors.location = "La ubicación debe tener al menos 3 caracteres"
    }

    if (formData.max_capacity !== undefined && formData.max_capacity !== null) {
      if (formData.max_capacity < 1 || formData.max_capacity > 10000) {
        errors.max_capacity = "La capacidad debe estar entre 1 y 10,000"
      }
    }

    if (formData.has_price) {
      if (formData.price === undefined || formData.price === null || formData.price <= 0) {
        errors.price = "El precio es requerido y debe ser mayor a 0 cuando el evento tiene costo"
      } else if (formData.price > 999999.99) {
        errors.price = "El precio máximo permitido es 999,999.99"
      }
    }

    if (!isPublic && allowedMemberStatuses.length === 0) {
      errors.allowed_member_statuses = "Selecciona al menos un estado de miembro permitido"
    }

    if (!hasMultipleSessions) {
      if (!sessionStartDate) {
        errors.sessionStartDate = "La fecha y hora de inicio son requeridas"
      } else if (Number.isNaN(new Date(sessionStartDate).getTime())) {
        errors.sessionStartDate = "La fecha de inicio no es válida"
      }
      const durationMins = getDurationMinutes(sessionDurationValue, sessionDurationUnit)
      if (!durationMins) {
        errors.sessionDuration = "Ingresa una duración mayor a 0"
      } else if (durationMins > 60 * 24 * 14) {
        errors.sessionDuration = "La duración no puede superar los 14 días"
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return

    try {
      setSubmitting(true)
      const resolvedVenueId =
        venueSelection === EXTERNAL_VENUE_VALUE || !venueSelection
          ? null
          : formData.venue_id ?? venueSelection

      const computedInitialEnd = !hasMultipleSessions
        ? computeEndDateFromDuration(sessionStartDate, sessionDurationValue, sessionDurationUnit)
        : null

      const payload: CreateEventRequest = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        location: formData.location.trim(),
        venue_id: resolvedVenueId,
        has_price: formData.has_price,
        has_multiple_sessions: hasMultipleSessions,
        is_public: isPublic,
        allowed_member_statuses: isPublic ? null : allowedMemberStatuses,
        max_capacity: formData.max_capacity ? Number(formData.max_capacity) : undefined,
        imageFile: imageFile ?? undefined,
        price: formData.has_price && formData.price ? Number(formData.price) : undefined,
        ministry_id: formData.ministry_id && formData.ministry_id !== "none" ? formData.ministry_id : undefined,
        initial_session: !hasMultipleSessions && computedInitialEnd
          ? {
              startDate: sessionStartDate,
              endDate: computedInitialEnd.toISOString(),
              venue_id: resolvedVenueId,
              observations: sessionObservations.trim() || undefined,
              is_public: isPublic,
              allowed_member_statuses: isPublic ? null : allowedMemberStatuses,
            }
          : undefined,
      }

      await onSubmit(payload)
      resetForm()
      onOpenChange(false)
    } catch (err) {
      console.error("Error al crear evento:", err)
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      location: "",
      venue_id: null,
      max_capacity: undefined,
      has_price: false,
      price: undefined,
      ministry_id: undefined,
    })
    setVenueSelection("")
    setHasMultipleSessions(false)
    setSessionStartDate("")
    setSessionDurationValue("2")
    setSessionDurationUnit("hours")
    setSessionObservations("")
    setIsPublic(true)
    setAllowedMemberStatuses([])
    clearImage()
    setFormErrors({})
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Evento</DialogTitle>
          <DialogDescription>
            Ingresa los datos para registrar un nuevo evento en el sistema.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4 py-2">
          {/* Título */}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="title">Título del Evento *</Label>
            <Input
              id="title"
              placeholder="Ej: Conferencia Anual de Jóvenes"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value })
                if (formErrors.title) setFormErrors({ ...formErrors, title: "" })
              }}
              className={formErrors.title ? "border-destructive" : ""}
            />
            {formErrors.title && (
              <p className="text-xs text-destructive">{formErrors.title}</p>
            )}
          </div>

          {/* Descripción */}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="description">Descripción *</Label>
            <Textarea
              id="description"
              placeholder="Describe detalladamente de qué trata el evento (mínimo 10 caracteres)..."
              rows={3}
              value={formData.description}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value })
                if (formErrors.description) setFormErrors({ ...formErrors, description: "" })
              }}
              className={formErrors.description ? "border-destructive" : ""}
            />
            {formErrors.description && (
              <p className="text-xs text-destructive">{formErrors.description}</p>
            )}
          </div>

          {/* Espacio / Lugar */}
          <div className="col-span-2 space-y-2">
            <Label htmlFor="venue_id">Espacio / Lugar *</Label>
            <Select
              value={venueSelection}
              onValueChange={handleVenueChange}
              disabled={loadingVenues || submitting}
            >
              <SelectTrigger
                id="venue_id"
                className={formErrors.location && !venueSelection ? "border-destructive" : ""}
              >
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
              <div className="space-y-1.5 pt-1">
                <Label htmlFor="location">Ubicación externa *</Label>
                <Input
                  id="location"
                  placeholder="Ej: Finca de Retiros La Montaña"
                  value={formData.location}
                  onChange={(e) => {
                    setFormData({ ...formData, location: e.target.value })
                    if (formErrors.location) setFormErrors({ ...formErrors, location: "" })
                  }}
                  className={formErrors.location ? "border-destructive" : ""}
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

            {formErrors.location && (
              <p className="text-xs text-destructive">{formErrors.location}</p>
            )}
          </div>

          {/* Capacidad máxima */}
          <div className="space-y-1.5">
            <Label htmlFor="max_capacity">Capacidad Máxima (opcional)</Label>
            <Input
              id="max_capacity"
              type="number"
              min={1}
              max={10000}
              placeholder="Ej: 200"
              value={formData.max_capacity ?? ""}
              onChange={(e) => {
                const val = e.target.value ? parseInt(e.target.value) : undefined
                setFormData({ ...formData, max_capacity: val })
                if (formErrors.max_capacity) setFormErrors({ ...formErrors, max_capacity: "" })
              }}
              className={formErrors.max_capacity ? "border-destructive" : ""}
            />
            {formErrors.max_capacity && (
              <p className="text-xs text-destructive">{formErrors.max_capacity}</p>
            )}
          </div>

          {/* Ministerio organizador */}
          <div className="space-y-1.5">
            <Label htmlFor="ministry_id">Ministerio Asociado</Label>
            <Select
              value={formData.ministry_id || "none"}
              onValueChange={(value) => setFormData({ ...formData, ministry_id: value === "none" ? undefined : value })}
              disabled={loadingMinistries}
            >
              <SelectTrigger id="ministry_id">
                <SelectValue placeholder={loadingMinistries ? "Cargando..." : "Sin ministerio asignado"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin ministerio asignado</SelectItem>
                {ministries.map((m) => (
                  <SelectItem key={String(m.id)} value={String(m.id)}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* ¿Tiene costo? */}
          <div className="space-y-1.5">
            <Label htmlFor="has-price">¿Tiene costo de inscripción?</Label>
            <Select
              value={formData.has_price ? "yes" : "no"}
              onValueChange={(value) => {
                const hasPrice = value === "yes"
                setFormData({
                  ...formData,
                  has_price: hasPrice,
                  price: hasPrice ? formData.price : undefined,
                })
                if (!hasPrice && formErrors.price) {
                  const { price, ...rest } = formErrors
                  setFormErrors(rest)
                }
              }}
            >
              <SelectTrigger id="has-price">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="no">No (Evento Gratuito)</SelectItem>
                <SelectItem value="yes">Sí (Evento con Costo)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Precio (si tiene costo) */}
          {formData.has_price && (
            <div className="space-y-1.5">
              <Label htmlFor="price">Precio por Asistente ($) *</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="50000"
                  className={`pl-10 ${formErrors.price ? "border-destructive" : ""}`}
                  value={formData.price ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? parseFloat(e.target.value) : undefined
                    setFormData({ ...formData, price: val })
                    if (formErrors.price) setFormErrors({ ...formErrors, price: "" })
                  }}
                />
              </div>
              {formErrors.price && (
                <p className="text-xs text-destructive">{formErrors.price}</p>
              )}
            </div>
          )}

          {/* Audiencia / Público objetivo */}
          <div className="col-span-2 rounded-lg border p-3.5 space-y-3 bg-muted/20">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="create-is-public-switch" className="text-sm font-medium flex items-center gap-2 cursor-pointer">
                  {isPublic ? (
                    <Globe className="h-4 w-4 text-primary" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  )}
                  Abierto a todo el público
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isPublic
                    ? "Cualquier persona o miembro puede asistir a este evento."
                    : "Restringido únicamente a los estados de miembro seleccionados."}
                </p>
              </div>
              <Switch
                id="create-is-public-switch"
                checked={isPublic}
                onCheckedChange={(checked) => {
                  setIsPublic(checked)
                  if (checked && formErrors.allowed_member_statuses) {
                    setFormErrors((prev) => {
                      const { allowed_member_statuses: _a, ...rest } = prev
                      return rest
                    })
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
                        htmlFor={`create-audience-${status}`}
                        className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                          checked
                            ? "border-primary bg-primary/5 font-medium"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <Checkbox
                          id={`create-audience-${status}`}
                          checked={checked}
                          onCheckedChange={(isChecked) => {
                            setAllowedMemberStatuses((prev) =>
                              isChecked
                                ? prev.includes(status)
                                  ? prev
                                  : [...prev, status]
                                : prev.filter((s) => s !== status)
                            )
                            if (formErrors.allowed_member_statuses) {
                              setFormErrors((prev) => {
                                const { allowed_member_statuses: _a, ...rest } = prev
                                return rest
                              })
                            }
                          }}
                        />
                        <span>{MEMBER_STATUS_LABELS[status]}</span>
                      </label>
                    )
                  })}
                </div>
                {formErrors.allowed_member_statuses && (
                  <p className="text-xs text-destructive">{formErrors.allowed_member_statuses}</p>
                )}
              </div>
            )}
          </div>

          {/* Switch de Múltiples Sesiones vs Sesión Única */}
          <div className="col-span-2 rounded-lg border p-3.5 space-y-3 bg-muted/20">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="multiple-sessions-switch" className="text-sm font-medium flex items-center gap-2 cursor-pointer">
                  <Calendar className="h-4 w-4 text-primary" />
                  Múltiples sesiones
                </Label>
                <p className="text-xs text-muted-foreground">
                  {hasMultipleSessions
                    ? "Activado: podrás agregar y gestionar múltiples sesiones desde el detalle del evento."
                    : "Desactivado: el evento se creará con una sesión única definida aquí mismo."}
                </p>
              </div>
              <Switch
                id="multiple-sessions-switch"
                checked={hasMultipleSessions}
                onCheckedChange={(checked) => {
                  setHasMultipleSessions(checked)
                  if (checked) {
                    setFormErrors((prev) => {
                      const { sessionStartDate: _s, sessionDuration: _d, ...rest } = prev
                      return rest
                    })
                  }
                }}
              />
            </div>

            {!hasMultipleSessions && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="session-start-date">Fecha y Hora de Inicio *</Label>
                  <Input
                    id="session-start-date"
                    type="datetime-local"
                    value={sessionStartDate}
                    onChange={(e) => {
                      setSessionStartDate(e.target.value)
                      if (formErrors.sessionStartDate) {
                        setFormErrors((prev) => ({ ...prev, sessionStartDate: "" }))
                      }
                    }}
                    className={formErrors.sessionStartDate ? "border-destructive" : ""}
                  />
                  {formErrors.sessionStartDate && (
                    <p className="text-xs text-destructive">{formErrors.sessionStartDate}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="session-duration">Duración *</Label>
                  <div className="flex gap-2">
                    <Input
                      id="session-duration"
                      type="number"
                      min={sessionDurationUnit === "hours" ? 0.5 : 1}
                      step={sessionDurationUnit === "hours" ? "0.5" : "1"}
                      placeholder={sessionDurationUnit === "hours" ? "Ej: 2" : "Ej: 90"}
                      value={sessionDurationValue}
                      onChange={(e) => {
                        setSessionDurationValue(e.target.value)
                        if (formErrors.sessionDuration) {
                          setFormErrors((prev) => ({ ...prev, sessionDuration: "" }))
                        }
                      }}
                      className={`w-24 ${formErrors.sessionDuration ? "border-destructive" : ""}`}
                    />
                    <Select
                      value={sessionDurationUnit}
                      onValueChange={(v) => {
                        setSessionDurationUnit(v as DurationUnit)
                        if (formErrors.sessionDuration) {
                          setFormErrors((prev) => ({ ...prev, sessionDuration: "" }))
                        }
                      }}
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
                      computeEndDateFromDuration(
                        sessionStartDate,
                        sessionDurationValue,
                        sessionDurationUnit
                      )
                    )
                    return endLabel ? (
                      <p className="text-[11px] text-muted-foreground">{endLabel}</p>
                    ) : null
                  })()}
                  {formErrors.sessionDuration && (
                    <p className="text-xs text-destructive">{formErrors.sessionDuration}</p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="session-observations">Observaciones / Detalles de la sesión (opcional)</Label>
                  <Textarea
                    id="session-observations"
                    rows={2}
                    placeholder="Ej: Requerimientos técnicos, materiales, código de vestimenta o indicaciones..."
                    value={sessionObservations}
                    onChange={(e) => setSessionObservations(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Imagen promocional (MinIO) */}
          <div className="col-span-2 space-y-2">
            <Label htmlFor="event-image">Imagen Promocional (opcional)</Label>
            {imagePreview ? (
              <div className="relative rounded-lg border overflow-hidden bg-muted/30">
                <img
                  src={imagePreview}
                  alt="Vista previa de imagen promocional"
                  className="w-full max-h-48 object-cover"
                />
                <div className="flex items-center justify-between px-3 py-2 bg-background/90 border-t text-xs">
                  <span className="truncate text-muted-foreground">
                    {imageFile?.name} ({((imageFile?.size || 0) / 1024).toFixed(1)} KB)
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearImage}
                    className="h-7 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Quitar
                  </Button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="event-image"
                className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 cursor-pointer transition-colors hover:bg-muted/40 ${
                  formErrors.image ? "border-destructive" : "border-muted-foreground/25"
                }`}
              >
                <ImagePlus className="h-8 w-8 text-muted-foreground" />
                <div className="text-center">
                  <p className="text-sm font-medium">Haz clic para subir una imagen promocional</p>
                  <p className="text-xs text-muted-foreground">JPG, PNG, WEBP o GIF (máx. 5MB)</p>
                </div>
                <Input
                  id="event-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
            {formErrors.image && (
              <p className="text-xs text-destructive">{formErrors.image}</p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Crear Evento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
