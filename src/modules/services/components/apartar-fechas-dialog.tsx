import { useState, useEffect } from "react"
import { toast } from "sonner"
import { format } from "date-fns"
import { Button } from "@/shared/components/ui/button"
import { Label } from "@/shared/components/ui/label"
import { Input } from "@/shared/components/ui/input"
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
import {
  ConflictResolutionDialog,
  type ConflictItem,
} from "@/shared/components/conflict-resolution-dialog"
import { buildSessionIsoTimes, getApiErrorMessage } from "../lib/session-time.utils"
import type {
  RecurringMeeting,
  GenerateSessionsRequest,
  CreateSessionRequest,
} from "../types"

interface ApartarFechasDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  meetings: RecurringMeeting[]
  defaultMeetingId?: string
  defaultDate?: Date | null
  onGenerateSessions: (data: GenerateSessionsRequest) => Promise<{ generated: number; skipped: number }>
  onCreateSession: (data: CreateSessionRequest) => Promise<unknown>
}

const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
]

type ScheduleMode = "monthly" | "single"

export function ApartarFechasDialog({
  open,
  onOpenChange,
  meetings,
  defaultMeetingId,
  defaultDate,
  onGenerateSessions,
  onCreateSession,
}: ApartarFechasDialogProps) {
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1

  const [recurringMeetingId, setRecurringMeetingId] = useState<string>(defaultMeetingId ?? "")
  const [mode, setMode] = useState<ScheduleMode>("monthly")

  // Modo generación mensual
  const [year, setYear] = useState(currentYear)
  const [month, setMonth] = useState(currentMonth)

  // Modo fecha individual (manual)
  const [sessionDate, setSessionDate] = useState(
    defaultDate ? format(defaultDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd")
  )
  const [startTime, setStartTime] = useState("10:00")
  const [durationMinutes, setDurationMinutes] = useState(120)
  const [isSantaCena, setIsSantaCena] = useState(false)
  const [notes, setNotes] = useState("")

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [conflictState, setConflictState] = useState<{
    conflicts: ConflictItem[]
    warnings: ConflictItem[]
    canOverride: boolean
  } | null>(null)
  const [pendingPayload, setPendingPayload] = useState<CreateSessionRequest | null>(null)
  const [conflictSubmitting, setConflictSubmitting] = useState(false)

  const activeMeetings = meetings.filter((m) => m.is_active)
  const selectedMeeting = activeMeetings.find((m) => m.id === recurringMeetingId)
  const isCustomMeeting = selectedMeeting?.recurrence_type === "CUSTOM"

  // Sincronizar meeting por defecto cuando se abre el modal
  useEffect(() => {
    if (!open) {
      setConflictState(null)
      setPendingPayload(null)
      return
    }
    if (defaultMeetingId) {
      setRecurringMeetingId(defaultMeetingId)
    }
    if (defaultDate) {
      setSessionDate(format(defaultDate, "yyyy-MM-dd"))
    }
  }, [open, defaultMeetingId, defaultDate])

  // Al seleccionar una reunión, prellenar hora/duración y ajustar modo si es CUSTOM
  useEffect(() => {
    if (!selectedMeeting) return
    setStartTime(selectedMeeting.start_time || "10:00")
    setDurationMinutes(selectedMeeting.duration_minutes || 120)
    if (selectedMeeting.recurrence_type === "CUSTOM") {
      setMode("single")
    }
  }, [selectedMeeting])

  const effectiveMode: ScheduleMode = isCustomMeeting ? "single" : mode

  const extractConflictState = (error: unknown) => {
    const err = error as {
      response?: {
        status?: number
        data?: {
          data?: {
            conflicts?: ConflictItem[]
            warnings?: ConflictItem[]
            can_override?: boolean
          }
        }
      }
    }
    const statusCode = err?.response?.status
    const conflictData = err?.response?.data?.data
    if (statusCode === 409 && Array.isArray(conflictData?.conflicts)) {
      return {
        conflicts: conflictData.conflicts,
        warnings: Array.isArray(conflictData.warnings) ? conflictData.warnings : [],
        canOverride: Boolean(conflictData.can_override),
      }
    }
    return null
  }

  const resetAndClose = () => {
    setConflictState(null)
    setPendingPayload(null)
    onOpenChange(false)
    setRecurringMeetingId("")
    setNotes("")
    setIsSantaCena(false)
  }

  const handleSubmit = async () => {
    if (!recurringMeetingId) return

    let singlePayload: CreateSessionRequest | null = null

    try {
      setIsSubmitting(true)
      if (effectiveMode === "single") {
        if (!sessionDate || !startTime) {
          toast.error("Selecciona la fecha y hora de inicio")
          return
        }
        const times = buildSessionIsoTimes(sessionDate, startTime, durationMinutes)
        singlePayload = {
          recurring_meeting_id: recurringMeetingId,
          ...times,
          is_santa_cena: isSantaCena,
          notes: notes.trim() || undefined,
        }
        await onCreateSession(singlePayload)
        toast.success(`Sesión agendada para ${selectedMeeting?.name ?? "el servicio"}`)
      } else {
        const result = await onGenerateSessions({
          recurring_meeting_id: recurringMeetingId,
          year,
          month,
        })
        if (result.generated > 0) {
          toast.success(
            `${result.generated} sesión(es) generada(s)${
              result.skipped > 0 ? ` (${result.skipped} ya existían)` : ""
            }`
          )
        } else {
          toast.info("Todas las sesiones de este mes ya estaban creadas")
        }
      }

      resetAndClose()
    } catch (error) {
      if (effectiveMode === "single" && singlePayload) {
        const detected = extractConflictState(error)
        if (detected) {
          setPendingPayload(singlePayload)
          setConflictState(detected)
          return
        }
      }
      toast.error(
        getApiErrorMessage(
          error,
          effectiveMode === "single"
            ? "Error al agendar la sesión"
            : "Error al generar las sesiones"
        )
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLinkToEntry = async (entryId: string | number) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onCreateSession({
        ...pendingPayload,
        linked_entry_id: entryId,
      })
      toast.success(`Sesión agendada y vinculada para ${selectedMeeting?.name ?? "el servicio"}`)
      resetAndClose()
    } catch (error) {
      const detected = extractConflictState(error)
      if (detected) {
        setConflictState(detected)
        return
      }
      toast.error(getApiErrorMessage(error, "Error al agendar la sesión"))
    } finally {
      setConflictSubmitting(false)
    }
  }

  const handleOverrideConfirm = async (reason: string) => {
    if (!pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onCreateSession({
        ...pendingPayload,
        override_conflict: true,
        conflict_override_reason: reason,
      })
      toast.success(`Sesión agendada para ${selectedMeeting?.name ?? "el servicio"}`)
      resetAndClose()
    } catch (error) {
      const detected = extractConflictState(error)
      if (detected) {
        setConflictState(detected)
        return
      }
      toast.error(getApiErrorMessage(error, "Error al agendar la sesión"))
    } finally {
      setConflictSubmitting(false)
    }
  }

  const monthLabel = MONTHS.find((m) => m.value === month)?.label ?? ""

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Apartar fechas</DialogTitle>
          <DialogDescription>
            Genera automáticamente las fechas del mes para servicios recurrentes o agenda una fecha individual manualmente.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label>Servicio</Label>
            <Select
              value={recurringMeetingId}
              onValueChange={setRecurringMeetingId}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona un servicio" />
              </SelectTrigger>
              <SelectContent>
                {activeMeetings.map((meeting) => (
                  <SelectItem key={meeting.id} value={meeting.id}>
                    {meeting.name}
                    {meeting.recurrence_type === "CUSTOM" ? (
                      <span className="text-muted-foreground ml-1">(Individual)</span>
                    ) : (
                      meeting.day_of_week && (
                        <span className="text-muted-foreground ml-1">
                          ({meeting.day_of_week})
                        </span>
                      )
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {activeMeetings.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No hay servicios activos. Crea uno primero.
              </p>
            )}
          </div>

          {selectedMeeting && !isCustomMeeting && (
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => setMode("monthly")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  effectiveMode === "monthly"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Generar mes completo
              </button>
              <button
                type="button"
                onClick={() => setMode("single")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  effectiveMode === "single"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Fecha individual
              </button>
            </div>
          )}

          {effectiveMode === "monthly" ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Mes</Label>
                  <Select
                    value={String(month)}
                    onValueChange={(v) => setMonth(parseInt(v))}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((m) => (
                        <SelectItem key={m.value} value={String(m.value)}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Año</Label>
                  <Input
                    type="number"
                    min={currentYear - 1}
                    max={currentYear + 2}
                    value={year}
                    onChange={(e) => setYear(parseInt(e.target.value) || currentYear)}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
              {selectedMeeting && (
                <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                  Se generarán las sesiones de{" "}
                  <strong className="text-foreground">{selectedMeeting.name}</strong> para{" "}
                  <strong className="text-foreground">
                    {monthLabel} {year}
                  </strong>
                  . Patrón:{" "}
                  {selectedMeeting.recurrence_type === "WEEKLY" &&
                    selectedMeeting.day_of_week &&
                    `cada ${selectedMeeting.day_of_week.toLowerCase()}`}
                  {selectedMeeting.recurrence_type === "BIWEEKLY" &&
                    selectedMeeting.day_of_week &&
                    `quincenal (${selectedMeeting.day_of_week.toLowerCase()})`}
                  {selectedMeeting.recurrence_type === "MONTHLY" && "una vez al mes (día 1)"}
                  .
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {isCustomMeeting && (
                <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2 text-xs text-muted-foreground">
                  Este servicio es de tipo <strong className="text-foreground">Único / Individual</strong>. Selecciona la fecha y horario exacto para agendar la sesión.
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="manual_session_date">Fecha *</Label>
                <Input
                  id="manual_session_date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="manual_start_time">Hora de inicio *</Label>
                  <Input
                    id="manual_start_time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="manual_duration">Duración (minutos)</Label>
                  <Input
                    id="manual_duration"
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
              <div className="flex items-center space-x-2">
                <Switch
                  id="manual_santa_cena"
                  checked={isSantaCena}
                  onCheckedChange={setIsSantaCena}
                  disabled={isSubmitting}
                />
                <Label htmlFor="manual_santa_cena">Es culto de Santa Cena</Label>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="manual_notes">Notas (opcional)</Label>
                <Textarea
                  id="manual_notes"
                  rows={2}
                  placeholder="Detalles adicionales de esta fecha..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            </div>
          )}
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
              !recurringMeetingId ||
              activeMeetings.length === 0 ||
              (effectiveMode === "single" && (!sessionDate || !startTime))
            }
          >
            {isSubmitting
              ? effectiveMode === "single"
                ? "Agendando..."
                : "Generando..."
              : effectiveMode === "single"
                ? "Agendar fecha"
                : "Generar sesiones"}
          </Button>
        </DialogFooter>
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
