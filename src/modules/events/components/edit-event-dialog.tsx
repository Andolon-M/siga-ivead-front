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
import { AlertTriangle, Calendar, DollarSign, Globe, ImagePlus, Loader2, Lock, Info, MapPin, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { ministriesService } from "@/modules/ministries/services/ministries.service"
import type { Ministry } from "@/modules/ministries/types"
import type { Event, EventVenueRef, UpdateEventRequest, EventStatus, MemberStatus } from "../types"
import { getAvailableStatusTransitions, MEMBER_STATUS_LABELS } from "../types"

const MEMBER_STATUS_OPTIONS: MemberStatus[] = ["VISITANTE", "ASISTENTE", "ACTIVO", "INACTIVO"]
const EXTERNAL_VENUE_VALUE = "external"

interface EditEventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: Event | null
  onSubmit: (data: UpdateEventRequest) => Promise<void> | void
}

export function EditEventDialog({ open, onOpenChange, event, onSubmit }: EditEventDialogProps) {
  const [ministries, setMinistries] = useState<Ministry[]>([])
  const [loadingMinistries, setLoadingMinistries] = useState(false)
  const [venues, setVenues] = useState<EventVenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [venueSelection, setVenueSelection] = useState<string>(EXTERNAL_VENUE_VALUE)
  const [submitting, setSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [removeExistingImage, setRemoveExistingImage] = useState(false)

  const [formData, setFormData] = useState<{
    title: string
    description: string
    location: string
    venue_id: string | number | null
    max_capacity?: number
    status: EventStatus
    image_url?: string
    has_price: boolean
    has_multiple_sessions: boolean
    is_public: boolean
    allowed_member_statuses: MemberStatus[]
    price?: number
    ministry_id?: string
  }>({
    title: "",
    description: "",
    location: "",
    venue_id: null,
    max_capacity: undefined,
    status: "PLANIFICADO",
    image_url: "",
    has_price: false,
    has_multiple_sessions: false,
    is_public: true,
    allowed_member_statuses: [],
    price: undefined,
    ministry_id: undefined,
  })
  const [multipleSessionsWarning, setMultipleSessionsWarning] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  // Cargar lista de ministerios y espacios activos
  useEffect(() => {
    if (open) {
      loadMinistries()
      loadVenues()
      setFormErrors({})
    }
  }, [open])

  // Llenar formulario con los datos actuales del evento
  useEffect(() => {
    if (event && open) {
      const hasPrice = Boolean(event.has_price ?? event.hasPrice)
      const maxCap = event.max_capacity !== undefined && event.max_capacity !== null
        ? Number(event.max_capacity)
        : event.capacity !== undefined ? Number(event.capacity) : undefined
      const initialVenueId =
        event.venue_id !== undefined && event.venue_id !== null && String(event.venue_id).trim() !== ""
          ? String(event.venue_id)
          : null

      setFormData({
        title: event.title || "",
        description: event.description || "",
        location: event.location || event.venue_name || event.venue?.name || "",
        venue_id: initialVenueId,
        max_capacity: maxCap,
        status: event.status || "PLANIFICADO",
        image_url: event.image_url || event.imageUrl || "",
        has_price: hasPrice,
        has_multiple_sessions: Boolean(event.has_multiple_sessions) || (event.sessions_count ?? 0) > 1,
        is_public: event.is_public ?? true,
        allowed_member_statuses: Array.isArray(event.allowed_member_statuses)
          ? event.allowed_member_statuses
          : [],
        price: event.price !== undefined && event.price !== null ? Number(event.price) : undefined,
        ministry_id: event.ministry_id ? String(event.ministry_id) : undefined,
      })
      setVenueSelection(initialVenueId ?? EXTERNAL_VENUE_VALUE)
      setImageFile(null)
      setImagePreview(null)
      setRemoveExistingImage(false)
      setMultipleSessionsWarning(null)
    }
  }, [event, open])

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
    setRemoveExistingImage(false)
    setFormErrors((prev) => {
      const { image, ...rest } = prev
      return rest
    })
  }

  const handleRemoveImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(null)
    setImagePreview(null)
    setRemoveExistingImage(true)
  }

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
        location: selected
          ? selected.name
          : event?.venue_name || event?.venue?.name || prev.location,
      }))
    }
    if (formErrors.location) {
      setFormErrors((prev) => ({ ...prev, location: "" }))
    }
  }

  if (!event) return null

  // Calcular transiciones de estado permitidas según la lógica de negocio
  const availableTransitions = getAvailableStatusTransitions(event.status)
  const isStatusLocked = availableTransitions.length === 0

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
    }

    if (!formData.location.trim()) {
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
        errors.price = "El precio es requerido cuando el evento tiene costo"
      }
    }

    if (!formData.is_public && formData.allowed_member_statuses.length === 0) {
      errors.allowed_member_statuses = "Selecciona al menos un estado de miembro permitido"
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

      const payload: UpdateEventRequest = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        location: formData.location.trim(),
        venue_id: resolvedVenueId,
        status: formData.status,
        has_price: formData.has_price,
        has_multiple_sessions: formData.has_multiple_sessions,
        is_public: formData.is_public,
        allowed_member_statuses: formData.is_public ? null : formData.allowed_member_statuses,
        max_capacity: formData.max_capacity ? Number(formData.max_capacity) : undefined,
        imageFile: imageFile ?? undefined,
        remove_image: removeExistingImage && !imageFile ? true : undefined,
        price: formData.has_price && formData.price ? Number(formData.price) : undefined,
        ministry_id: formData.ministry_id && formData.ministry_id !== "none" ? formData.ministry_id : undefined,
      }

      await onSubmit(payload)
      onOpenChange(false)
    } catch (err) {
      console.error("Error al actualizar evento:", err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Evento</DialogTitle>
          <DialogDescription>
            Actualiza los datos y el estado del evento según las políticas permitidas.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4 py-2">
          {/* Título */}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="edit-title">Título del Evento *</Label>
            <Input
              id="edit-title"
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
            <Label htmlFor="edit-description">Descripción *</Label>
            <Textarea
              id="edit-description"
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
            <Label htmlFor="edit-venue">Espacio / Lugar *</Label>
            <Select
              value={venueSelection}
              onValueChange={handleVenueChange}
              disabled={loadingVenues || submitting}
            >
              <SelectTrigger id="edit-venue">
                <SelectValue
                  placeholder={
                    loadingVenues
                      ? "Cargando espacios..."
                      : "Selecciona un espacio o ubicación externa"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {event.venue_id &&
                  !venues.some((v) => String(v.id) === String(event.venue_id)) && (
                    <SelectItem value={String(event.venue_id)}>
                      {event.venue_name || event.venue?.name || event.location || `Espacio #${event.venue_id}`}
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
                <Label htmlFor="edit-location">Ubicación externa *</Label>
                <Input
                  id="edit-location"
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

          {/* Estado del Evento con Reglas de Negocio */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-status">Estado del Evento</Label>
            {isStatusLocked ? (
              <div className="flex items-center gap-2 p-2 rounded-md bg-muted text-sm text-muted-foreground border">
                <Info className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>Estado final: <strong>{event.status}</strong> (no admite cambios)</span>
              </div>
            ) : (
              <Select
                value={formData.status}
                onValueChange={(val) => setFormData({ ...formData, status: val as EventStatus })}
              >
                <SelectTrigger id="edit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {/* Opción actual */}
                  <SelectItem value={event.status}>
                    {event.status} (Actual)
                  </SelectItem>
                  {/* Transiciones permitidas */}
                  {availableTransitions.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Capacidad máxima */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-capacity">Capacidad Máxima (opcional)</Label>
            <Input
              id="edit-capacity"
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
            <Label htmlFor="edit-ministry">Ministerio Asociado</Label>
            <Select
              value={formData.ministry_id || "none"}
              onValueChange={(value) => setFormData({ ...formData, ministry_id: value === "none" ? undefined : value })}
              disabled={loadingMinistries}
            >
              <SelectTrigger id="edit-ministry">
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
            <Label htmlFor="edit-has-price">¿Tiene costo?</Label>
            <Select
              value={formData.has_price ? "yes" : "no"}
              onValueChange={(value) => {
                const hasPrice = value === "yes"
                setFormData({
                  ...formData,
                  has_price: hasPrice,
                  price: hasPrice ? formData.price : undefined,
                })
              }}
            >
              <SelectTrigger id="edit-has-price">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="no">No (Gratuito)</SelectItem>
                <SelectItem value="yes">Sí (Con Costo)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Precio */}
          {formData.has_price && (
            <div className="space-y-1.5">
              <Label htmlFor="edit-price">Precio por Asistente ($) *</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  min="0.01"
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
                <Label htmlFor="edit-is-public-switch" className="text-sm font-medium flex items-center gap-2 cursor-pointer">
                  {formData.is_public ? (
                    <Globe className="h-4 w-4 text-primary" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  )}
                  Abierto a todo el público
                </Label>
                <p className="text-xs text-muted-foreground">
                  {formData.is_public
                    ? "Cualquier persona o miembro puede asistir a este evento."
                    : "Restringido únicamente a los estados de miembro seleccionados."}
                </p>
              </div>
              <Switch
                id="edit-is-public-switch"
                checked={formData.is_public}
                onCheckedChange={(checked) => {
                  setFormData({ ...formData, is_public: checked })
                  if (checked && formErrors.allowed_member_statuses) {
                    setFormErrors((prev) => {
                      const { allowed_member_statuses: _a, ...rest } = prev
                      return rest
                    })
                  }
                }}
              />
            </div>

            {!formData.is_public && (
              <div className="space-y-2 pt-1">
                <Label className="text-xs font-medium text-muted-foreground">
                  Estados de miembro permitidos *
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  {MEMBER_STATUS_OPTIONS.map((status) => {
                    const checked = formData.allowed_member_statuses.includes(status)
                    return (
                      <label
                        key={status}
                        htmlFor={`edit-audience-${status}`}
                        className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                          checked
                            ? "border-primary bg-primary/5 font-medium"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <Checkbox
                          id={`edit-audience-${status}`}
                          checked={checked}
                          onCheckedChange={(isChecked) => {
                            const next = isChecked
                              ? formData.allowed_member_statuses.includes(status)
                                ? formData.allowed_member_statuses
                                : [...formData.allowed_member_statuses, status]
                              : formData.allowed_member_statuses.filter((s) => s !== status)
                            setFormData({ ...formData, allowed_member_statuses: next })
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

          {/* Switch de Múltiples Sesiones */}
          <div className="col-span-2 rounded-lg border p-3.5 space-y-2 bg-muted/20">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="edit-multiple-sessions-switch" className="text-sm font-medium flex items-center gap-2 cursor-pointer">
                  <Calendar className="h-4 w-4 text-primary" />
                  Múltiples sesiones
                </Label>
                <p className="text-xs text-muted-foreground">
                  {formData.has_multiple_sessions
                    ? "Activado: este evento admite múltiples sesiones."
                    : "Desactivado: este evento está configurado como sesión única."}
                </p>
              </div>
              <Switch
                id="edit-multiple-sessions-switch"
                checked={formData.has_multiple_sessions}
                onCheckedChange={(checked) => {
                  const sessionsCount = event.sessions_count ?? 0
                  if (!checked && sessionsCount > 1) {
                    const msg = `No es posible volver a sesión única porque este evento tiene ${sessionsCount} sesiones creadas. Elimina sesiones hasta dejar solo una.`
                    setMultipleSessionsWarning(msg)
                    toast.warning(msg)
                    return
                  }
                  setMultipleSessionsWarning(null)
                  setFormData({ ...formData, has_multiple_sessions: checked })
                }}
              />
            </div>

            {multipleSessionsWarning && (
              <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{multipleSessionsWarning}</span>
              </div>
            )}
          </div>

          {/* Imagen Promocional (MinIO) */}
          <div className="col-span-2 space-y-2">
            <Label htmlFor="edit-event-image">Imagen Promocional (opcional)</Label>
            {imagePreview || (!removeExistingImage && formData.image_url) ? (
              <div className="relative rounded-lg border overflow-hidden bg-muted/30">
                <img
                  src={imagePreview || formData.image_url}
                  alt="Imagen promocional del evento"
                  className="w-full max-h-48 object-cover"
                />
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-background/90 border-t text-xs">
                  <span className="truncate text-muted-foreground">
                    {imageFile ? `${imageFile.name} (${(imageFile.size / 1024).toFixed(1)} KB)` : "Imagen actual"}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Label
                      htmlFor="edit-event-image"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium cursor-pointer hover:bg-accent"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Cambiar
                    </Label>
                    <Input
                      id="edit-event-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveImage}
                      className="h-7 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Quitar
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="edit-event-image"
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
                  id="edit-event-image"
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
            Guardar Cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
