import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Label } from "@/shared/components/ui/label"
import { Badge } from "@/shared/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert"
import { Calendar, Clock, MapPin, QrCode, ShieldAlert, Users } from "lucide-react"
import { QRScanner } from "./qr-scanner"
import type { EventSession } from "../types"

type SessionWithCount = EventSession & {
  checked_in_count?: number
}

export interface EventScannerTabProps {
  eventId: string | number
  sessions: EventSession[]
  canManage?: boolean
  onCheckInSuccess?: () => void
}

function getSessionStart(session: EventSession): string {
  return session.startDate || session.start_date || ""
}

function getSessionEnd(session: EventSession): string {
  return session.endDate || session.end_date || ""
}

function getSessionOccupancy(session: SessionWithCount): number {
  return session.checked_in_count ?? session.attendance_count ?? session.registered ?? 0
}

function formatSessionDateRange(startRaw: string, endRaw: string): string {
  if (!startRaw) return "Fecha por definir"
  const start = new Date(startRaw)
  if (Number.isNaN(start.getTime())) return startRaw

  const datePart = start.toLocaleDateString("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  const startTime = start.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  })

  if (!endRaw) return `${datePart} · ${startTime}`
  const end = new Date(endRaw)
  if (Number.isNaN(end.getTime())) return `${datePart} · ${startTime}`

  const endTime = end.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  })

  return `${datePart} · ${startTime} - ${endTime}`
}

export function EventScannerTab({
  eventId,
  sessions,
  canManage = true,
  onCheckInSuccess,
}: EventScannerTabProps) {
  const [selectedSessionId, setSelectedSessionId] = useState<string>(() =>
    sessions.length === 1 ? String(sessions[0].id) : ""
  )

  useEffect(() => {
    if (sessions.length === 0) {
      setSelectedSessionId("")
      return
    }

    const stillExists = sessions.some((s) => String(s.id) === selectedSessionId)
    if (!stillExists) {
      setSelectedSessionId(sessions.length === 1 ? String(sessions[0].id) : "")
    }
  }, [sessions, selectedSessionId])

  const selectedSession = useMemo(
    () => sessions.find((s) => String(s.id) === selectedSessionId) ?? null,
    [sessions, selectedSessionId]
  )

  if (!canManage) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Control de Asistencia por QR
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Sin permisos de registro</AlertTitle>
            <AlertDescription>
              No cuentas con permisos para escanear códigos QR ni registrar asistencias en este
              evento.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  if (sessions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Control de Asistencia por QR
          </CardTitle>
          <CardDescription>
            Escanea el código QR de cada asistente para registrar su ingreso a una sesión
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <Calendar className="h-4 w-4" />
            <AlertTitle>No hay sesiones creadas aún</AlertTitle>
            <AlertDescription>
              Para usar el escáner de asistencia primero debes crear al menos una sesión en la
              pestaña de <strong>Sesiones</strong> del evento.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const selectedOccupancy = selectedSession ? getSessionOccupancy(selectedSession) : 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5" />
          Control de Asistencia por QR
        </CardTitle>
        <CardDescription>
          Selecciona la sesión activa y escanea el código QR de los asistentes o ingrésalo
          manualmente.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="scanner-session-select">Sesión del evento</Label>
          <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
            <SelectTrigger id="scanner-session-select">
              <SelectValue placeholder="Selecciona una sesión para registrar asistencia..." />
            </SelectTrigger>
            <SelectContent>
              {sessions.map((session) => {
                const occupancy = getSessionOccupancy(session)
                const capacityLabel = session.capacity
                  ? `${occupancy}/${session.capacity}`
                  : `${occupancy} asist.`
                return (
                  <SelectItem key={String(session.id)} value={String(session.id)}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{session.title || "Sesión sin título"}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatSessionDateRange(getSessionStart(session), getSessionEnd(session))} ·{" "}
                        {capacityLabel}
                      </span>
                    </div>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>

        {selectedSession ? (
          <>
            <div className="rounded-lg border bg-muted/40 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold text-sm">
                  {selectedSession.title || "Sesión sin título"}
                </h4>
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {selectedSession.capacity
                    ? `${selectedOccupancy} / ${selectedSession.capacity} asistentes`
                    : `${selectedOccupancy} asistentes`}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {formatSessionDateRange(
                    getSessionStart(selectedSession),
                    getSessionEnd(selectedSession)
                  )}
                </span>
                {selectedSession.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {selectedSession.location}
                  </span>
                )}
              </div>
            </div>

            <QRScanner
              eventId={eventId}
              sessionId={selectedSession.id}
              onCheckInSuccess={onCheckInSuccess}
            />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 px-4 text-center space-y-2">
            <QrCode className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm font-medium">Selecciona una sesión para comenzar</p>
            <p className="text-xs text-muted-foreground max-w-sm">
              Elige la sesión correspondiente en el selector superior para activar la cámara o el
              ingreso manual de códigos QR.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
