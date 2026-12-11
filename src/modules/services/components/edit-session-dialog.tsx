import { useState, useEffect } from "react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import { Switch } from "@/shared/components/ui/switch"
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
import { extractDateOnly, formatTimeFromISO } from "@/shared/lib/date-utils"
import { buildSessionIsoTimes, getApiErrorMessage } from "../lib/session-time.utils"
import type { MeetingSession, SessionStatus, UpdateSessionRequest } from "../types"

const STATUS_OPTIONS: { value: SessionStatus; label: string }[] = [
  { value: "PLANIFICADO", label: "Planificado" },
  { value: "ACTIVO", label: "Activo" },
  { value: "FINALIZADO", label: "Finalizado" },
  { value: "CANCELADO", label: "Cancelado" },
]

interface EditSessionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: MeetingSession | null
  onSubmit: (id: string, data: UpdateSessionRequest) => Promise<void>
}

export function EditSessionDialog({
  open,
  onOpenChange,
  session,
  onSubmit,
}: EditSessionDialogProps) {
  const [sessionDate, setSessionDate] = useState("")
  const [startTime, setStartTime] = useState("10:00")
  const [durationMinutes, setDurationMinutes] = useState(120)
  const [status, setStatus] = useState<SessionStatus>("PLANIFICADO")
  const [isSantaCena, setIsSantaCena] = useState(false)
  const [actualAttendance, setActualAttendance] = useState<string>("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (session && open) {
      setSessionDate(extractDateOnly(session.session_date))
      setStartTime(formatTimeFromISO(session.start_time) || "10:00")

      const startMs = new Date(session.start_time).getTime()
      const endMs = new Date(session.end_time).getTime()
      const diffMins = Math.round((endMs - startMs) / 60_000)
      setDurationMinutes(
        diffMins > 0 ? diffMins : (session.recurring_meetings?.duration_minutes ?? 120)
      )

      setStatus(session.status)
      setIsSantaCena(Boolean(session.is_santa_cena))
      setActualAttendance(
        session.actual_attendance !== null && session.actual_attendance !== undefined
          ? String(session.actual_attendance)
          : ""
      )
      setNotes(session.notes ?? "")
    }
  }, [session, open])

  const handleSubmit = async () => {
    if (!session) return
    if (!sessionDate || !startTime) {
      toast.error("La fecha y hora de inicio son requeridas")
      return
    }

    try {
      setIsSubmitting(true)
      const times = buildSessionIsoTimes(sessionDate, startTime, durationMinutes)
      const parsedAttendance =
        actualAttendance.trim() === "" ? undefined : parseInt(actualAttendance, 10)

      await onSubmit(session.id, {
        ...times,
        status,
        is_santa_cena: isSantaCena,
        actual_attendance:
          parsedAttendance !== undefined && !Number.isNaN(parsedAttendance)
            ? Math.max(0, parsedAttendance)
            : undefined,
        notes: notes.trim(),
      })

      toast.success("Sesión actualizada exitosamente")
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Error al actualizar la sesión"))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!session) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Sesión</DialogTitle>
          <DialogDescription>
            Actualiza la fecha, horario, estado, asistencia o notas de{" "}
            <strong>{session.recurring_meetings?.name ?? "esta sesión"}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="edit_session_date">Fecha *</Label>
              <Input
                id="edit_session_date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
            <div className="grid gap-2">
              <Label>Estado</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as SessionStatus)}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="edit_start_time">Hora de inicio *</Label>
              <Input
                id="edit_start_time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit_duration">Duración (minutos)</Label>
              <Input
                id="edit_duration"
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) =>
                  setDurationMinutes(Math.max(1, Math.min(1440, parseInt(e.target.value) || 120)))
                }
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit_attendance">Asistencia real</Label>
            <Input
              id="edit_attendance"
              type="number"
              min={0}
              placeholder="Ej: 150"
              value={actualAttendance}
              onChange={(e) => setActualAttendance(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="edit_is_santa_cena"
              checked={isSantaCena}
              onCheckedChange={setIsSantaCena}
              disabled={isSubmitting}
            />
            <Label htmlFor="edit_is_santa_cena">Es culto de Santa Cena</Label>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit_notes">Notas</Label>
            <Textarea
              id="edit_notes"
              rows={3}
              placeholder="Observaciones del culto..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
            />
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
          <Button onClick={handleSubmit} disabled={isSubmitting || !sessionDate || !startTime}>
            {isSubmitting ? "Guardando..." : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
