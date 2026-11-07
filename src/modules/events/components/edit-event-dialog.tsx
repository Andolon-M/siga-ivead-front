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
import { DollarSign, Loader2, Info } from "lucide-react"
import { ministriesService } from "@/modules/ministries/services/ministries.service"
import type { Ministry } from "@/modules/ministries/types"
import type { Event, UpdateEventRequest, EventStatus } from "../types"
import { getAvailableStatusTransitions } from "../types"

interface EditEventDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: Event | null
  onSubmit: (data: UpdateEventRequest) => Promise<void> | void
}

export function EditEventDialog({ open, onOpenChange, event, onSubmit }: EditEventDialogProps) {
  const [ministries, setMinistries] = useState<Ministry[]>([])
  const [loadingMinistries, setLoadingMinistries] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const [formData, setFormData] = useState<{
    title: string
    description: string
    location: string
    max_capacity?: number
    status: EventStatus
    image_url?: string
    has_price: boolean
    price?: number
    ministry_id?: string
  }>({
    title: "",
    description: "",
    location: "",
    max_capacity: undefined,
    status: "PLANIFICADO",
    image_url: "",
    has_price: false,
    price: undefined,
    ministry_id: undefined,
  })

  // Cargar lista de ministerios
  useEffect(() => {
    if (open) {
      loadMinistries()
      setFormErrors({})
    }
  }, [open])

  // Llenar formulario con los datos actuales del evento
  useEffect(() => {
    if (event) {
      const hasPrice = Boolean(event.has_price ?? event.hasPrice)
      const maxCap = event.max_capacity !== undefined && event.max_capacity !== null
        ? Number(event.max_capacity)
        : event.capacity !== undefined ? Number(event.capacity) : undefined

      setFormData({
        title: event.title || "",
        description: event.description || "",
        location: event.location || "",
        max_capacity: maxCap,
        status: event.status || "PLANIFICADO",
        image_url: event.image_url || event.imageUrl || "",
        has_price: hasPrice,
        price: event.price !== undefined && event.price !== null ? Number(event.price) : undefined,
        ministry_id: event.ministry_id ? String(event.ministry_id) : undefined,
      })
    }
  }, [event])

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

    if (formData.image_url && formData.image_url.trim()) {
      try {
        new URL(formData.image_url.trim())
      } catch {
        errors.image_url = "Debe ser una URL válida (ej: https://...)"
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return

    try {
      setSubmitting(true)
      const payload: UpdateEventRequest = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        location: formData.location.trim(),
        status: formData.status,
        has_price: formData.has_price,
        max_capacity: formData.max_capacity ? Number(formData.max_capacity) : undefined,
        image_url: formData.image_url ? formData.image_url.trim() : undefined,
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

          {/* Ubicación */}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="edit-location">Ubicación *</Label>
            <Input
              id="edit-location"
              value={formData.location}
              onChange={(e) => {
                setFormData({ ...formData, location: e.target.value })
                if (formErrors.location) setFormErrors({ ...formErrors, location: "" })
              }}
              className={formErrors.location ? "border-destructive" : ""}
            />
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

          {/* URL de Imagen */}
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="edit-image-url">URL de Imagen Promocional (opcional)</Label>
            <Input
              id="edit-image-url"
              type="url"
              value={formData.image_url}
              onChange={(e) => {
                setFormData({ ...formData, image_url: e.target.value })
                if (formErrors.image_url) setFormErrors({ ...formErrors, image_url: "" })
              }}
              className={formErrors.image_url ? "border-destructive" : ""}
            />
            {formErrors.image_url && (
              <p className="text-xs text-destructive">{formErrors.image_url}</p>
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
