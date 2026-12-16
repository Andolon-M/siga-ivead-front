import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table"
import { Badge } from "@/shared/components/ui/badge"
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
import {
  Search,
  Calendar,
  MapPin,
  Edit,
  Trash2,
  DollarSign,
  ChevronDown,
  PlayCircle,
  XCircle,
  Loader2,
} from "lucide-react"
import { formatLocalDateShort, formatLocalTimeShort } from "@/shared/lib/date-utils"
import type { Event, EventStatus } from "../types"
import { EVENT_STATUS_LABELS, getAvailableStatusTransitions } from "../types"

interface EventsTableProps {
  events: Event[]
  searchQuery: string
  onSearchChange: (query: string) => void
  onEdit: (event: Event) => void
  onDelete: (eventId: string | number) => void
  onStatusChange?: (eventId: string | number, status: EventStatus) => Promise<void> | void
  canEdit?: boolean
  canDelete?: boolean
}

const statusColors: Record<EventStatus, "secondary" | "default" | "outline" | "destructive"> = {
  PLANIFICADO: "secondary",
  ACTIVO: "default",
  EN_CURSO: "default",
  FINALIZADO: "outline",
  CANCELADO: "destructive",
}

const statusExtraClasses: Partial<Record<EventStatus, string>> = {
  EN_CURSO: "bg-blue-600 text-white hover:bg-blue-600/90 border-transparent",
}

export function EventsTable({
  events,
  searchQuery,
  onSearchChange,
  onEdit,
  onDelete,
  onStatusChange,
  canEdit = true,
  canDelete = true,
}: EventsTableProps) {
  const navigate = useNavigate()
  const [eventToDelete, setEventToDelete] = useState<Event | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)
  const showActions = canEdit || canDelete

  const handleStatusSelect = async (eventId: string | number, nextStatus: EventStatus) => {
    if (!onStatusChange) return
    try {
      setUpdatingStatusId(String(eventId))
      await onStatusChange(eventId, nextStatus)
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const filteredEvents = events.filter((event) => {
    const query = searchQuery.toLowerCase()
    const titleMatch = (event.title || "").toLowerCase().includes(query)
    const locationMatch = (event.location || "").toLowerCase().includes(query)
    const ministryMatch = (event.ministry_name || event.ministry || "").toLowerCase().includes(query)
    const responsibleMatch = (event.responsible_email || event.responsible || "").toLowerCase().includes(query)
    return titleMatch || locationMatch || ministryMatch || responsibleMatch
  })

  const confirmDelete = () => {
    if (eventToDelete) {
      onDelete(eventToDelete.id)
      setEventToDelete(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar evento por título, ubicación, ministerio o responsable..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evento</TableHead>
              <TableHead>Fecha / Próxima Sesión</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead>Capacidad / Asistentes</TableHead>
              <TableHead>Tipo / Costo</TableHead>
              <TableHead>Estado</TableHead>
              {showActions && <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={showActions ? 7 : 6} className="h-24 text-center text-muted-foreground">
                  No se encontraron eventos.
                </TableCell>
              </TableRow>
            ) : (
              filteredEvents.map((event) => {
                const attendees = Number(event.current_attendees ?? event.registered ?? 0)
                const capacity = event.max_capacity ?? event.capacity
                const hasCapacity = capacity !== null && capacity !== undefined && capacity > 0

                return (
                  <TableRow
                    key={String(event.id)}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/admin/events/${event.id}`)}
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">{event.title}</span>
                        {(event.ministry_name || event.ministry) && (
                          <span className="text-xs text-muted-foreground">
                            {event.ministry_name || event.ministry}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex flex-col">
                          {event.next_session_date ? (
                            <>
                              <span className="text-sm font-medium">
                                {formatLocalDateShort(event.next_session_date)}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {[
                                  formatLocalTimeShort(event.next_session_date),
                                  event.sessions_count
                                    ? `${event.sessions_count} ${event.sessions_count === 1 ? "sesión" : "sesiones"}`
                                    : "Próxima sesión",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </>
                          ) : event.created_at ? (
                            <>
                              <span className="text-sm">
                                {formatLocalDateShort(event.created_at)}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                Sin sesiones
                              </span>
                            </>
                          ) : (
                            <span className="text-sm text-muted-foreground">Sin sesiones</span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="text-sm truncate max-w-[180px]">{event.location}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">
                          {attendees} / {hasCapacity ? capacity : "Sin límite"}
                        </span>
                        {hasCapacity && (
                          <span className="text-xs text-muted-foreground">
                            {Math.round((attendees / (capacity as number)) * 100)}% ocupado
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {event.has_price || event.hasPrice ? (
                        <div className="flex items-center gap-1 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                          <DollarSign className="h-3.5 w-3.5" />
                          <span>${Number(event.price || 0).toLocaleString()}</span>
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-xs font-normal">
                          Gratuito
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {(() => {
                        const availableTransitions = getAvailableStatusTransitions(event.status)
                        const canChangeStatus =
                          canEdit && Boolean(onStatusChange) && availableTransitions.length > 0
                        const isUpdating = updatingStatusId === String(event.id)

                        if (!canChangeStatus) {
                          return (
                            <Badge
                              variant={statusColors[event.status] || "default"}
                              className={statusExtraClasses[event.status]}
                            >
                              {EVENT_STATUS_LABELS[event.status] || event.status}
                            </Badge>
                          )
                        }

                        return (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild disabled={isUpdating}>
                              <button
                                type="button"
                                className="inline-flex items-center focus:outline-none"
                                title="Cambiar estado del evento"
                              >
                                <Badge
                                  variant={statusColors[event.status] || "default"}
                                  className={`cursor-pointer hover:opacity-85 transition-opacity inline-flex items-center gap-1 pr-1.5 ${statusExtraClasses[event.status] || ""}`}
                                >
                                  {isUpdating ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : null}
                                  <span>{EVENT_STATUS_LABELS[event.status] || event.status}</span>
                                  <ChevronDown className="h-3 w-3 opacity-70" />
                                </Badge>
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                              {availableTransitions.map((nextStatus) => {
                                const config =
                                  nextStatus === "ACTIVO"
                                    ? {
                                        label: "Publicar Evento",
                                        icon: PlayCircle,
                                        className:
                                          "text-emerald-600 focus:text-emerald-600 dark:text-emerald-400",
                                      }
                                    : {
                                        label: "Cancelar Evento",
                                        icon: XCircle,
                                        className:
                                          "text-amber-600 focus:text-amber-600 dark:text-amber-500",
                                      }
                                const Icon = config.icon
                                return (
                                  <DropdownMenuItem
                                    key={nextStatus}
                                    onClick={() => handleStatusSelect(event.id, nextStatus)}
                                    className={config.className}
                                  >
                                    <Icon className="h-4 w-4 mr-2" />
                                    {config.label}
                                  </DropdownMenuItem>
                                )
                              })}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )
                      })()}
                    </TableCell>
                    {showActions && (
                      <TableCell className="text-right">
                        <div
                          className="flex justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Editar evento"
                              onClick={() => onEdit(event)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Eliminar evento"
                              onClick={() => setEventToDelete(event)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={!!eventToDelete} onOpenChange={(open) => !open && setEventToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este evento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará el evento "{eventToDelete?.title}". Podrás restaurarlo o gestionarlo si cuentas con los permisos adecuados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
