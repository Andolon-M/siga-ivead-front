import { useState } from "react"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { Badge } from "@/shared/components/ui/badge"
import { Skeleton } from "@/shared/components/ui/skeleton"
import {
  CalendarDays,
  ChevronDown,
  Clock,
  Edit,
  FileText,
  Globe,
  Loader2,
  Lock,
  MapPin,
  PlayCircle,
  Plus,
  Trash2,
  Users,
  XCircle,
} from "lucide-react"
import type {
  CreateSessionData,
  EventSession,
  EventStatus,
  MemberStatus,
  UpdateSessionData,
} from "../types"
import {
  EVENT_STATUS_LABELS,
  MEMBER_STATUS_LABELS,
  getAvailableStatusTransitions,
} from "../types"
import { SessionFormDialog } from "./session-form-dialog"

const sessionStatusColors: Record<
  EventStatus,
  "secondary" | "default" | "outline" | "destructive"
> = {
  PLANIFICADO: "secondary",
  ACTIVO: "default",
  EN_CURSO: "default",
  FINALIZADO: "outline",
  CANCELADO: "destructive",
}

const sessionStatusExtraClasses: Partial<Record<EventStatus, string>> = {
  EN_CURSO: "bg-blue-600 text-white hover:bg-blue-600/90 border-transparent",
}

export interface EventSessionsTabProps {
  eventId: string | number
  sessions: EventSession[]
  loading: boolean
  defaultVenueId?: string | number | null
  defaultLocation?: string
  defaultCapacity?: number | null
  defaultIsPublic?: boolean
  defaultAllowedStatuses?: MemberStatus[] | null
  canManage?: boolean
  onCreate: (data: CreateSessionData) => Promise<void>
  onUpdate: (
    sessionId: string | number,
    data: UpdateSessionData
  ) => Promise<void>
  onDelete: (sessionId: string | number) => Promise<void>
}

function formatSessionSchedule(startIso: string, endIso: string): {
  dateLabel: string
  timeLabel: string
} {
  const start = new Date(startIso)
  const end = new Date(endIso)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      dateLabel: "Fecha por definir",
      timeLabel: "",
    }
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()

  const timeFormatter = new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })

  if (sameDay) {
    const dateFormatter = new Intl.DateTimeFormat("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    const formattedDate = dateFormatter.format(start)
    return {
      dateLabel: formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1),
      timeLabel: `${timeFormatter.format(start)} - ${timeFormatter.format(end)}`,
    }
  }

  const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })

  return {
    dateLabel: `${dateTimeFormatter.format(start)} — ${dateTimeFormatter.format(end)}`,
    timeLabel: "",
  }
}

export function EventSessionsTab({
  eventId: _eventId,
  sessions,
  loading,
  defaultVenueId = null,
  defaultLocation = "",
  defaultCapacity = null,
  defaultIsPublic = true,
  defaultAllowedStatuses = null,
  canManage = true,
  onCreate,
  onUpdate,
  onDelete,
}: EventSessionsTabProps) {
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<EventSession | null>(null)
  const [sessionToDelete, setSessionToDelete] = useState<EventSession | null>(
    null
  )
  const [deleting, setDeleting] = useState(false)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)

  const handleStatusSelect = async (
    sessionId: string | number,
    nextStatus: EventStatus
  ) => {
    try {
      setUpdatingStatusId(String(sessionId))
      await onUpdate(sessionId, { status: nextStatus })
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const handleOpenCreate = () => {
    setEditingSession(null)
    setIsFormOpen(true)
  }

  const handleOpenEdit = (session: EventSession) => {
    setEditingSession(session)
    setIsFormOpen(true)
  }

  const handleFormSubmit = async (data: CreateSessionData) => {
    if (editingSession) {
      await onUpdate(editingSession.id, data)
    } else {
      await onCreate(data)
    }
  }

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return

    try {
      setDeleting(true)
      await onDelete(sessionToDelete.id)
      setSessionToDelete(null)
    } catch {
      // El error es manejado por el hook
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Sesiones del Evento
                {!loading && (
                  <Badge variant="secondary">{sessions.length}</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Administra las sesiones, horarios y control de asistencia del evento
              </CardDescription>
            </div>
            {canManage && (
              <Button onClick={handleOpenCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Agregar Sesión
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((item) => (
                <Card key={item}>
                  <CardContent className="p-5 space-y-3">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-2/5" />
                    <Skeleton className="h-2 w-full max-w-xs" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 px-4 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <CalendarDays className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="text-base font-semibold">
                No hay sesiones programadas
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Agrega al menos una sesión para definir los horarios, ubicaciones
                y llevar el registro de asistencia del evento.
              </p>
              {canManage && (
                <Button className="mt-4" onClick={handleOpenCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Crear Primera Sesión
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {sessions.map((session, index) => {
                const { dateLabel, timeLabel } = formatSessionSchedule(
                  session.startDate,
                  session.endDate
                )
                const hasCapacity = session.capacity > 0
                const attendancePercentage = hasCapacity
                  ? Math.min(
                      100,
                      Math.round((session.registered / session.capacity) * 100)
                    )
                  : 0

                const sessionStatus: EventStatus = session.status || "PLANIFICADO"
                const availableTransitions = getAvailableStatusTransitions(sessionStatus)
                const canChangeStatus = canManage && availableTransitions.length > 0
                const isUpdatingStatus = updatingStatusId === String(session.id)

                return (
                  <Card key={session.id}>
                    <CardContent className="p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-2.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-semibold">
                              {session.title || `Sesión #${index + 1}`}
                            </h4>
                            {canChangeStatus ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild disabled={isUpdatingStatus}>
                                  <button
                                    type="button"
                                    className="inline-flex items-center focus:outline-none"
                                    title="Cambiar estado de la sesión"
                                  >
                                    <Badge
                                      variant={sessionStatusColors[sessionStatus] || "default"}
                                      className={`cursor-pointer hover:opacity-85 transition-opacity inline-flex items-center gap-1 pr-1.5 ${sessionStatusExtraClasses[sessionStatus] || ""}`}
                                    >
                                      {isUpdatingStatus ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : null}
                                      <span>
                                        {EVENT_STATUS_LABELS[sessionStatus] || sessionStatus}
                                      </span>
                                      <ChevronDown className="h-3 w-3 opacity-70" />
                                    </Badge>
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-48">
                                  {availableTransitions.map((nextStatus) => {
                                    const config =
                                      nextStatus === "ACTIVO"
                                        ? {
                                            label: "Publicar Sesión",
                                            icon: PlayCircle,
                                            className:
                                              "text-emerald-600 focus:text-emerald-600 dark:text-emerald-400",
                                          }
                                        : {
                                            label: "Cancelar Sesión",
                                            icon: XCircle,
                                            className:
                                              "text-amber-600 focus:text-amber-600 dark:text-amber-500",
                                          }
                                    const Icon = config.icon
                                    return (
                                      <DropdownMenuItem
                                        key={nextStatus}
                                        onClick={() =>
                                          handleStatusSelect(session.id, nextStatus)
                                        }
                                        className={config.className}
                                      >
                                        <Icon className="h-4 w-4 mr-2" />
                                        {config.label}
                                      </DropdownMenuItem>
                                    )
                                  })}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : (
                              <Badge
                                variant={sessionStatusColors[sessionStatus] || "default"}
                                className={sessionStatusExtraClasses[sessionStatus]}
                              >
                                {EVENT_STATUS_LABELS[sessionStatus] || sessionStatus}
                              </Badge>
                            )}
                            {hasCapacity && (
                              <Badge
                                variant={
                                  attendancePercentage >= 100
                                    ? "destructive"
                                    : "outline"
                                }
                              >
                                {attendancePercentage}% ocupado
                              </Badge>
                            )}
                            {session.is_public !== false ? (
                              <Badge
                                variant="outline"
                                className="inline-flex items-center gap-1 text-xs font-normal"
                              >
                                <Globe className="h-3 w-3" />
                                Público general
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="inline-flex items-center gap-1 text-xs font-normal border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                              >
                                <Lock className="h-3 w-3" />
                                Solo:{" "}
                                {session.allowed_member_statuses &&
                                session.allowed_member_statuses.length > 0
                                  ? session.allowed_member_statuses
                                      .map((st) => MEMBER_STATUS_LABELS[st] || st)
                                      .join(", ")
                                  : "Miembros seleccionados"}
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                              <CalendarDays className="h-4 w-4 shrink-0" />
                              <span>{dateLabel}</span>
                            </div>
                            {timeLabel && (
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-4 w-4 shrink-0" />
                                <span>{timeLabel}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-sm">
                            <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span>
                              {session.location || "Ubicación por definir"}
                            </span>
                          </div>

                          {session.observations && (
                            <div className="flex items-start gap-1.5 rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                              <FileText className="h-4 w-4 shrink-0 mt-0.5" />
                              <p className="whitespace-pre-line">{session.observations}</p>
                            </div>
                          )}

                          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:gap-4">
                            <div className="flex items-center gap-1.5 text-sm">
                              <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <span>
                                {hasCapacity
                                  ? `${session.registered} / ${session.capacity} asistentes`
                                  : `${session.registered} asistentes (sin límite)`}
                              </span>
                            </div>

                            {hasCapacity && (
                              <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full bg-primary transition-all"
                                  style={{ width: `${attendancePercentage}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-2 self-end sm:self-start">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenEdit(session)}
                              title="Editar sesión"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSessionToDelete(session)}
                              title="Eliminar sesión"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <SessionFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open)
          if (!open) setEditingSession(null)
        }}
        session={editingSession}
        defaultVenueId={defaultVenueId}
        defaultLocation={defaultLocation}
        defaultCapacity={defaultCapacity}
        defaultIsPublic={defaultIsPublic}
        defaultAllowedStatuses={defaultAllowedStatuses}
        onSubmit={handleFormSubmit}
      />

      <AlertDialog
        open={Boolean(sessionToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setSessionToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar sesión?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará la sesión{" "}
              <span className="font-semibold text-foreground">
                "{sessionToDelete?.title || "sin título"}"
              </span>{" "}
              del evento. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirmDelete()
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
