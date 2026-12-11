import { useState, useEffect } from "react"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Loader2 } from "lucide-react"
import type { CreateSessionData, EventSession } from "../types"

export interface SessionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session?: EventSession | null
  defaultLocation?: string
  defaultCapacity?: number | null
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
  defaultCapacity = null,
  onSubmit,
}: SessionFormDialogProps) {
  const isEditing = Boolean(session)

  const [title, setTitle] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [location, setLocation] = useState("")
  const [capacity, setCapacity] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return

    setErrors({})

    if (session) {
      setTitle(session.title || "")
      setStartDate(isoToDateTimeLocal(session.startDate || session.start_date))
      setEndDate(isoToDateTimeLocal(session.endDate || session.end_date))
      setLocation(session.location || "")
      setCapacity(
        session.capacity && session.capacity > 0 ? String(session.capacity) : ""
      )
    } else {
      setTitle("")
      setStartDate("")
      setEndDate("")
      setLocation(defaultLocation || "")
      setCapacity(
        defaultCapacity && defaultCapacity > 0 ? String(defaultCapacity) : ""
      )
    }
  }, [open, session, defaultLocation, defaultCapacity])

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
    }

    if (!endDate) {
      nextErrors.endDate = "La fecha y hora de fin es requerida"
    }

    if (startDate && endDate) {
      const start = new Date(startDate)
      const end = new Date(endDate)
      if (Number.isNaN(start.getTime())) {
        nextErrors.startDate = "La fecha de inicio no es válida"
      }
      if (Number.isNaN(end.getTime())) {
        nextErrors.endDate = "La fecha de fin no es válida"
      }
      if (
        !Number.isNaN(start.getTime()) &&
        !Number.isNaN(end.getTime()) &&
        end <= start
      ) {
        nextErrors.endDate =
          "La fecha y hora de fin debe ser posterior a la de inicio"
      }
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

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    try {
      setSubmitting(true)
      const payload: CreateSessionData = {
        title: title.trim(),
        startDate: dateTimeLocalToIso(startDate),
        endDate: dateTimeLocalToIso(endDate),
        location: location.trim(),
        capacity: capacity.trim() !== "" ? Number(capacity) : 0,
      }

      await onSubmit(payload)
      onOpenChange(false)
    } catch {
      // El error ya es notificado por el hook llamador
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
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
                  clearFieldError("endDate")
                }}
                disabled={submitting}
              />
              {errors.startDate && (
                <p className="text-xs text-destructive">{errors.startDate}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="session-end-date">
                Fecha y hora de fin <span className="text-destructive">*</span>
              </Label>
              <Input
                id="session-end-date"
                type="datetime-local"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  setEndDate(e.target.value)
                  clearFieldError("endDate")
                }}
                disabled={submitting}
              />
              {errors.endDate && (
                <p className="text-xs text-destructive">{errors.endDate}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="session-location">Ubicación</Label>
            <Input
              id="session-location"
              placeholder="Ej: Auditorio Principal"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value)
                clearFieldError("location")
              }}
              disabled={submitting}
            />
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
  )
}
