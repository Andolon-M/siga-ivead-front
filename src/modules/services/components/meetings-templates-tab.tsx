import { useState } from "react"
import { Button } from "@/shared/components/ui/button"
import { Badge } from "@/shared/components/ui/badge"
import { Card, CardContent } from "@/shared/components/ui/card"
import {
  CalendarPlus,
  Clock,
  MapPin,
  Megaphone,
  Pencil,
  Trash2,
  Repeat,
  CalendarDays,
  Users,
} from "lucide-react"
import { SendServiceAnnouncementDialog } from "./send-service-announcement-dialog"
import type { RecurringMeeting, RecurrenceType } from "../types"

const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  DAILY: "Diaria / Varios días",
  WEEKLY: "Semanal",
  BIWEEKLY: "Quincenal",
  MONTHLY: "Mensual",
  CUSTOM: "Único / Individual",
}

const DAY_LABELS: Record<string, string> = {
  DOMINGO: "Domingo",
  LUNES: "Lunes",
  MARTES: "Martes",
  MIERCOLES: "Miércoles",
  JUEVES: "Jueves",
  VIERNES: "Viernes",
  SABADO: "Sábado",
}

interface MeetingsTemplatesTabProps {
  meetings: RecurringMeeting[]
  isLoading: boolean
  onEdit: (meeting: RecurringMeeting) => void
  onDelete: (meeting: RecurringMeeting) => void
  onSchedule: (meeting: RecurringMeeting) => void
  onCreateNew: () => void
}

export function MeetingsTemplatesTab({
  meetings,
  isLoading,
  onEdit,
  onDelete,
  onSchedule,
  onCreateNew,
}: MeetingsTemplatesTabProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [announcingService, setAnnouncingService] = useState<RecurringMeeting | null>(null)

  const filtered = meetings.filter((m) => {
    if (statusFilter === "active") return m.is_active
    if (statusFilter === "inactive") return !m.is_active
    return true
  })

  if (isLoading) {
    return (
      <div className="rounded-lg border p-12 text-center text-muted-foreground">
        Cargando plantillas de cultos...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
          {(
            [
              { key: "all", label: `Todas (${meetings.length})` },
              { key: "active", label: `Activas (${meetings.filter((m) => m.is_active).length})` },
              {
                key: "inactive",
                label: `Inactivas (${meetings.filter((m) => !m.is_active).length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === item.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center text-muted-foreground">
          <p className="text-lg font-medium">No hay plantillas de cultos en este filtro</p>
          <p className="text-sm mt-1">
            Crea un nuevo servicio recurrente o una reunión individual para comenzar.
          </p>
          <Button onClick={onCreateNew} className="mt-4" variant="outline">
            Nuevo Servicio
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((meeting) => {
            const recurrenceLabel = RECURRENCE_LABELS[meeting.recurrence_type] ?? meeting.recurrence_type
            const dayLabel = meeting.day_of_week ? DAY_LABELS[meeting.day_of_week] ?? meeting.day_of_week : null

            return (
              <Card key={meeting.id} className={!meeting.is_active ? "opacity-70" : undefined}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground truncate">{meeting.name}</h3>
                        <Badge variant={meeting.is_active ? "default" : "secondary"}>
                          {meeting.is_active ? "Activo" : "Inactivo"}
                        </Badge>
                      </div>
                      {meeting.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {meeting.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      {meeting.recurrence_type === "CUSTOM" ? (
                        <CalendarDays className="h-4 w-4 shrink-0" />
                      ) : (
                        <Repeat className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {recurrenceLabel}
                        {dayLabel ? ` • ${dayLabel}` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>
                        {meeting.start_time} ({meeting.duration_minutes} min)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="truncate">{meeting.location}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t gap-2">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {meeting.required_roles_count ?? 0} roles
                      </span>
                      <span>•</span>
                      <span>{meeting.sessions_count ?? 0} sesiones</span>
                    </div>

                    <div className="flex items-center gap-1">
                      {meeting.is_active && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setAnnouncingService(meeting)}
                            title="Enviar aviso manual por WhatsApp con el horario y enlace"
                          >
                            <Megaphone className="h-3.5 w-3.5 mr-1.5 text-primary" />
                            Enviar aviso
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onSchedule(meeting)}
                            title="Agendar fechas para este servicio"
                          >
                            <CalendarPlus className="h-3.5 w-3.5 mr-1.5" />
                            Agendar
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEdit(meeting)}
                        title="Editar plantilla"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(meeting)}
                        title="Eliminar plantilla"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <SendServiceAnnouncementDialog
        open={Boolean(announcingService)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setAnnouncingService(null)
        }}
        service={announcingService}
      />
    </div>
  )
}
