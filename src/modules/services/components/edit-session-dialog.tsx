import { useState, useEffect, useRef } from "react"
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
import { axiosInstance } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import {
  ConflictResolutionDialog,
  type ConflictItem,
} from "@/shared/components/conflict-resolution-dialog"
import { extractDateOnly, formatTimeFromISO } from "@/shared/lib/date-utils"
import { buildSessionIsoTimes, getApiErrorMessage } from "../lib/session-time.utils"
import type {
  MeetingSession,
  SessionStatus,
  SpecialServiceTypeRef,
  UpdateSessionRequest,
  VenueRef,
} from "../types"

const NONE_VALUE = "none"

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
  const [specialTypeId, setSpecialTypeId] = useState<string>(NONE_VALUE)
  const [venueId, setVenueId] = useState<string>(NONE_VALUE)
  const [specialTypes, setSpecialTypes] = useState<SpecialServiceTypeRef[]>([])
  const [loadingSpecialTypes, setLoadingSpecialTypes] = useState(false)
  const [venues, setVenues] = useState<VenueRef[]>([])
  const [loadingVenues, setLoadingVenues] = useState(false)
  const [actualAttendance, setActualAttendance] = useState<string>("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pendingPayload, setPendingPayload] = useState<UpdateSessionRequest | null>(null)
  const [conflictState, setConflictState] = useState<{
    conflicts: ConflictItem[]
    warnings: any[]
    canOverride: boolean
  } | null>(null)
  const [conflictSubmitting, setConflictSubmitting] = useState(false)
  const hasSyncedLegacySantaCenaRef = useRef(false)

  useEffect(() => {
    if (!open) return

    let active = true

    const loadCatalogs = async () => {
      setLoadingSpecialTypes(true)
      setLoadingVenues(true)

      const [typesResult, venuesResult] = await Promise.allSettled([
        axiosInstance.get(API_ENDPOINTS.SETTINGS.SPECIAL_SERVICE_TYPES + "?only_active=true"),
        axiosInstance.get(API_ENDPOINTS.SETTINGS.VENUES + "?only_active=true"),
      ])

      if (!active) return

      if (typesResult.status === "fulfilled") {
        const raw = typesResult.value.data?.data ?? typesResult.value.data
        const list = Array.isArray(raw) ? raw : []
        setSpecialTypes(list)
      } else {
        console.error("Error al cargar tipos de cultos especiales:", typesResult.reason)
      }
      setLoadingSpecialTypes(false)

      if (venuesResult.status === "fulfilled") {
        const raw = venuesResult.value.data?.data ?? venuesResult.value.data
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.venues) ? raw.venues : []
        setVenues(list)
      } else {
        console.error("Error al cargar espacios:", venuesResult.reason)
      }
      setLoadingVenues(false)
    }

    loadCatalogs()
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
    if (session && open) {
      setConflictState(null)
      setPendingPayload(null)
      hasSyncedLegacySantaCenaRef.current = false
      setSessionDate(extractDateOnly(session.session_date))
      setStartTime(formatTimeFromISO(session.start_time) || "10:00")

      const startMs = new Date(session.start_time).getTime()
      const endMs = new Date(session.end_time).getTime()
      const diffMins = Math.round((endMs - startMs) / 60_000)
      setDurationMinutes(
        diffMins > 0 ? diffMins : (session.recurring_meetings?.duration_minutes ?? 120)
      )

      setStatus(session.status)

      const existingSpecialTypeId =
        session.special_type_id !== undefined &&
        session.special_type_id !== null &&
        String(session.special_type_id).trim() !== ""
          ? String(session.special_type_id)
          : NONE_VALUE
      setSpecialTypeId(existingSpecialTypeId)
      setIsSantaCena(
        session.special_type?.slug === "santa-cena" || Boolean(session.is_santa_cena)
      )

      const existingVenueId =
        session.venue_id !== undefined &&
        session.venue_id !== null &&
        String(session.venue_id).trim() !== ""
          ? String(session.venue_id)
          : NONE_VALUE
      setVenueId(existingVenueId)

      setActualAttendance(
        session.actual_attendance !== null && session.actual_attendance !== undefined
          ? String(session.actual_attendance)
          : ""
      )
      setNotes(session.notes ?? "")
    }
  }, [session, open])

  // Si la sesión heredada tiene is_santa_cena=true pero sin special_type_id,
  // sincroniza el selector con el tipo configurado con slug === "santa-cena".
  useEffect(() => {
    if (!open || !session || hasSyncedLegacySantaCenaRef.current) return
    if (specialTypes.length === 0) return

    if (
      session.is_santa_cena &&
      (!session.special_type_id || String(session.special_type_id).trim() === "") &&
      specialTypeId === NONE_VALUE
    ) {
      const santaCenaType = specialTypes.find((t) => t.slug === "santa-cena")
      if (santaCenaType) {
        setSpecialTypeId(String(santaCenaType.id))
      }
    }
    hasSyncedLegacySantaCenaRef.current = true
  }, [open, session, specialTypes, specialTypeId])

  const handleSpecialTypeChange = (value: string) => {
    hasSyncedLegacySantaCenaRef.current = true
    setSpecialTypeId(value)
    if (value === NONE_VALUE) {
      setIsSantaCena(false)
      return
    }
    const selected =
      specialTypes.find((t) => String(t.id) === value) ??
      (session?.special_type && String(session.special_type.id) === value
        ? session.special_type
        : undefined)
    setIsSantaCena(selected?.slug === "santa-cena")
  }

  const handleSantaCenaToggle = (checked: boolean) => {
    hasSyncedLegacySantaCenaRef.current = true
    setIsSantaCena(checked)
    const santaCenaType = specialTypes.find((t) => t.slug === "santa-cena")
    if (checked) {
      if (santaCenaType) {
        setSpecialTypeId(String(santaCenaType.id))
      } else if (specialTypeId !== NONE_VALUE) {
        setSpecialTypeId(NONE_VALUE)
      }
    } else {
      const currentType =
        specialTypes.find((t) => String(t.id) === specialTypeId) ??
        (session?.special_type && String(session.special_type.id) === specialTypeId
          ? session.special_type
          : undefined)
      if (currentType?.slug === "santa-cena") {
        setSpecialTypeId(NONE_VALUE)
      }
    }
  }

  const extractConflictState = (error: any) => {
    const statusCode = error?.response?.status
    const conflictData = error?.response?.data?.data
    if (statusCode === 409 && Array.isArray(conflictData?.conflicts)) {
      return {
        conflicts: conflictData.conflicts as ConflictItem[],
        warnings: Array.isArray(conflictData.warnings) ? conflictData.warnings : [],
        canOverride: Boolean(conflictData.can_override),
      }
    }
    return null
  }

  const handleSubmit = async () => {
    if (!session) return
    if (!sessionDate || !startTime) {
      toast.error("La fecha y hora de inicio son requeridas")
      return
    }

    const times = buildSessionIsoTimes(sessionDate, startTime, durationMinutes)
    const parsedAttendance =
      actualAttendance.trim() === "" ? undefined : parseInt(actualAttendance, 10)

    const resolvedSpecialTypeId =
      specialTypeId === NONE_VALUE ? (isSantaCena ? undefined : null) : specialTypeId

    const payload: UpdateSessionRequest = {
      ...times,
      status,
      venue_id: venueId === NONE_VALUE ? null : venueId,
      special_type_id: resolvedSpecialTypeId,
      is_santa_cena: isSantaCena,
      actual_attendance:
        parsedAttendance !== undefined && !Number.isNaN(parsedAttendance)
          ? Math.max(0, parsedAttendance)
          : undefined,
      notes: notes.trim(),
    }

    try {
      setIsSubmitting(true)
      await onSubmit(session.id, payload)

      toast.success("Sesión actualizada exitosamente")
      onOpenChange(false)
    } catch (error) {
      const detected = extractConflictState(error)
      if (detected) {
        setPendingPayload(payload)
        setConflictState(detected)
        return
      }
      toast.error(getApiErrorMessage(error, "Error al actualizar la sesión"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleLinkToEntry = async (entryId: string | number) => {
    if (!session || !pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onSubmit(session.id, {
        ...pendingPayload,
        linked_entry_id: entryId,
      })
      toast.success("Sesión actualizada exitosamente")
      setConflictState(null)
      setPendingPayload(null)
      onOpenChange(false)
    } catch (error) {
      const detected = extractConflictState(error)
      if (detected) {
        setConflictState(detected)
        return
      }
      toast.error(getApiErrorMessage(error, "Error al actualizar la sesión"))
    } finally {
      setConflictSubmitting(false)
    }
  }

  const handleOverrideConfirm = async (reason: string) => {
    if (!session || !pendingPayload) return
    try {
      setConflictSubmitting(true)
      await onSubmit(session.id, {
        ...pendingPayload,
        override_conflict: true,
        conflict_override_reason: reason,
      })
      toast.success("Sesión actualizada exitosamente")
      setConflictState(null)
      setPendingPayload(null)
      onOpenChange(false)
    } catch (error) {
      const detected = extractConflictState(error)
      if (detected) {
        setConflictState(detected)
        return
      }
      toast.error(getApiErrorMessage(error, "Error al actualizar la sesión"))
    } finally {
      setConflictSubmitting(false)
    }
  }

  if (!session) return null

  return (
    <>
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

          <div className="grid gap-2">
            <Label htmlFor="edit_session_venue">Espacio (opcional)</Label>
            <Select
              value={venueId}
              onValueChange={setVenueId}
              disabled={loadingVenues || isSubmitting}
            >
              <SelectTrigger id="edit_session_venue">
                <SelectValue
                  placeholder={loadingVenues ? "Cargando espacios..." : "Sin espacio específico"}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>
                  Sin espacio específico / Ubicación externa
                </SelectItem>
                {session.venue_id &&
                  !venues.some((v) => String(v.id) === String(session.venue_id)) && (
                    <SelectItem value={String(session.venue_id)}>
                      {session.venue?.name || `Espacio #${session.venue_id}`}
                    </SelectItem>
                  )}
                {venues.map((venue) => (
                  <SelectItem key={String(venue.id)} value={String(venue.id)}>
                    {venue.name}
                    {venue.is_virtual ? " (Virtual)" : ""}
                    {venue.capacity ? ` · Cap. ${venue.capacity}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {session.recurring_meetings?.location && (
              <p className="text-xs text-muted-foreground">
                Ubicación habitual del culto:{" "}
                <span className="font-medium text-foreground">
                  {session.recurring_meetings.venue?.name || session.recurring_meetings.location}
                </span>
              </p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit_special_type">Enfoque / Culto Especial</Label>
            <Select
              value={specialTypeId}
              onValueChange={handleSpecialTypeChange}
              disabled={loadingSpecialTypes || isSubmitting}
            >
              <SelectTrigger id="edit_special_type">
                <SelectValue
                  placeholder={
                    loadingSpecialTypes ? "Cargando tipos..." : "Ninguno (Culto regular)"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>Ninguno (Culto regular)</SelectItem>
                {session.special_type_id &&
                  !specialTypes.some((t) => String(t.id) === String(session.special_type_id)) && (
                    <SelectItem value={String(session.special_type_id)}>
                      {session.special_type?.name || `Tipo #${session.special_type_id}`}
                    </SelectItem>
                  )}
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

          <div className="flex items-center space-x-2">
            <Switch
              id="edit_is_santa_cena"
              checked={isSantaCena}
              onCheckedChange={handleSantaCenaToggle}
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
