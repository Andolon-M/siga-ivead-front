import { useEffect, useState } from "react"
import {
  AlertTriangle,
  CalendarClock,
  Link2,
  Loader2,
  MapPin,
  ShieldAlert,
} from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"

export interface ConflictItem {
  id: string | number
  title: string
  source_type: string
  start_at: string
  end_at: string
  venue_name?: string | null
  reason?: string
}

export interface ConflictResolutionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conflicts: ConflictItem[]
  warnings?: any[]
  canOverride?: boolean
  submitting?: boolean
  onLinkToEntry?: (entryId: string | number) => Promise<void>
  onOverrideConfirm?: (reason: string) => Promise<void>
}

const SOURCE_TYPE_LABELS: Record<string, string> = {
  CULTO: "Culto",
  EVENTO: "Evento",
  VOLUNTARIADO: "Voluntariado",
  REUNION_INTERNA: "Reunión Interna",
  RESERVA: "Reserva",
}

function formatConflictSchedule(startAt: string, endAt: string): string {
  const start = new Date(startAt)
  const end = new Date(endAt)

  if (Number.isNaN(start.getTime())) {
    return "Horario por confirmar"
  }

  const dateFmt = new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  })

  const timeFmt = new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })

  if (Number.isNaN(end.getTime())) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)}`
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()

  if (sameDay) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} - ${timeFmt.format(end)}`
  }

  return `${dateFmt.format(start)} ${timeFmt.format(start)} - ${dateFmt.format(end)} ${timeFmt.format(end)}`
}

export function ConflictResolutionDialog({
  open,
  onOpenChange,
  conflicts,
  warnings = [],
  canOverride = false,
  submitting = false,
  onLinkToEntry,
  onOverrideConfirm,
}: ConflictResolutionDialogProps) {
  const [overrideEnabled, setOverrideEnabled] = useState(false)
  const [overrideReason, setOverrideReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [linkingEntryId, setLinkingEntryId] = useState<string | number | null>(null)

  useEffect(() => {
    if (!open) {
      setOverrideEnabled(false)
      setOverrideReason("")
      setReasonError(null)
      setLinkingEntryId(null)
    }
  }, [open])

  const linkableConflicts = onLinkToEntry
    ? conflicts.filter((c) => c.id !== undefined && c.id !== null && String(c.id).trim() !== "")
    : []

  const handleLinkClick = async (entryId: string | number) => {
    if (!onLinkToEntry || submitting) return
    try {
      setLinkingEntryId(entryId)
      await onLinkToEntry(entryId)
    } finally {
      setLinkingEntryId(null)
    }
  }

  const handleOverrideSubmit = async () => {
    if (!onOverrideConfirm || submitting) return
    const trimmed = overrideReason.trim()
    if (!trimmed) {
      setReasonError("Debes ingresar el motivo de la excepción para autorizar el cruce.")
      return
    }
    setReasonError(null)
    await onOverrideConfirm(trimmed)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (submitting) return
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-[580px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            Conflicto de horario detectado
          </DialogTitle>
          <DialogDescription>
            El espacio y horario seleccionados se cruzan con{" "}
            {conflicts.length === 1
              ? "la siguiente actividad programada"
              : "las siguientes actividades programadas"}
            . Elige cómo deseas resolverlo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Lista de conflictos */}
          <div className="space-y-2.5">
            {conflicts.map((conflict) => {
              const sourceLabel =
                SOURCE_TYPE_LABELS[conflict.source_type] ?? conflict.source_type
              const scheduleText = formatConflictSchedule(
                conflict.start_at,
                conflict.end_at
              )

              return (
                <div
                  key={`${conflict.source_type}-${conflict.id}`}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-foreground">
                      {conflict.title}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {sourceLabel}
                    </Badge>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>{scheduleText}</span>
                    </div>

                    {conflict.venue_name && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>{conflict.venue_name}</span>
                      </div>
                    )}
                  </div>

                  {conflict.reason && (
                    <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 rounded px-2.5 py-1.5">
                      {conflict.reason}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {/* Advertencias adicionales */}
          {warnings.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Advertencias de capacidad:
              </p>
              {warnings.map((warning, idx) => (
                <p key={warning?.id ?? idx} className="text-xs text-muted-foreground">
                  • {warning?.reason || warning?.title || String(warning)}
                </p>
              ))}
            </div>
          )}

          {/* Acción 2: Vincular dentro de un conflicto existente */}
          {linkableConflicts.length > 0 && (
            <div className="rounded-lg border border-border p-3.5 space-y-2.5 bg-muted/20">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  ¿Esta actividad se realizará dentro de otra ya programada?
                </p>
                <p className="text-xs text-muted-foreground">
                  Puedes vincularla como parte de la actividad existente sin generar bloqueo.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {linkableConflicts.map((conflict) => {
                  const isLinkingThis =
                    submitting && String(linkingEntryId) === String(conflict.id)
                  return (
                    <Button
                      key={`link-${conflict.id}`}
                      type="button"
                      variant="secondary"
                      className="justify-start text-left h-auto py-2.5 px-3"
                      disabled={submitting}
                      onClick={() => handleLinkClick(conflict.id)}
                    >
                      {isLinkingThis ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin shrink-0" />
                      ) : (
                        <Link2 className="mr-2 h-4 w-4 shrink-0 text-primary" />
                      )}
                      <span className="truncate">
                        Realizar dentro de {conflict.title}
                      </span>
                    </Button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Acción 3: Autorizar cruce de horario (si tiene permiso) */}
          {canOverride && onOverrideConfirm && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3">
              <label
                htmlFor="conflict-override-checkbox"
                className="flex items-start gap-2.5 cursor-pointer"
              >
                <Checkbox
                  id="conflict-override-checkbox"
                  checked={overrideEnabled}
                  disabled={submitting}
                  onCheckedChange={(checked) => {
                    setOverrideEnabled(Boolean(checked))
                    if (!checked) {
                      setReasonError(null)
                    }
                  }}
                  className="mt-0.5"
                />
                <div className="space-y-0.5">
                  <span className="text-sm font-medium flex items-center gap-1.5 text-foreground">
                    <ShieldAlert className="h-4 w-4 text-destructive" />
                    Autorizar cruce de horario
                  </span>
                  <p className="text-xs text-muted-foreground">
                    Permite guardar esta sesión a pesar del conflicto registrando una justificación.
                  </p>
                </div>
              </label>

              {overrideEnabled && (
                <div className="space-y-2 pt-1">
                  <Label htmlFor="conflict-override-reason" className="text-xs font-medium">
                    Motivo de la excepción <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="conflict-override-reason"
                    rows={3}
                    placeholder="Explica por qué se autoriza el cruce de horario en este espacio..."
                    value={overrideReason}
                    disabled={submitting}
                    onChange={(e) => {
                      setOverrideReason(e.target.value)
                      if (reasonError && e.target.value.trim()) {
                        setReasonError(null)
                      }
                    }}
                  />
                  {reasonError && (
                    <p className="text-xs text-destructive">{reasonError}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Cambiar horario o espacio
          </Button>

          {canOverride && onOverrideConfirm && overrideEnabled && (
            <Button
              type="button"
              variant="destructive"
              disabled={submitting || !overrideReason.trim()}
              onClick={handleOverrideSubmit}
            >
              {submitting && linkingEntryId === null && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirmar con excepción
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
