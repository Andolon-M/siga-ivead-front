import { useState, useMemo, useEffect } from "react"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select"
import { Plus, Loader2, RefreshCw } from "lucide-react"
import { usePermission } from "@/shared/hooks/use-permission"
import { ministriesService } from "@/modules/ministries/services/ministries.service"
import type { Ministry } from "@/modules/ministries/types"
import { CreateEventDialog } from "../components/create-event-dialog"
import { EditEventDialog } from "../components/edit-event-dialog"
import { EventsStats } from "../components/events-stats"
import { EventsTable } from "../components/events-table"
import { useEvents } from "../hooks/use-events"
import type { Event, EventFilters, EventStatus, CreateEventRequest, UpdateEventRequest } from "../types"

export function EventsPage() {
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL")
  const [selectedMinistry, setSelectedMinistry] = useState<string>("ALL")
  const [selectedPriceType, setSelectedPriceType] = useState<"ALL" | "FREE" | "PAID">("ALL")
  const [ministries, setMinistries] = useState<Ministry[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)

  const canCreate = usePermission("events", "create")
  const canEdit = usePermission("events", "update")
  const canDelete = usePermission("events", "delete")

  useEffect(() => {
    let active = true
    const loadMinistries = async () => {
      try {
        const res = await ministriesService.getMinistries({ pageSize: 100 })
        if (!active) return
        if ("data" in res && Array.isArray(res.data)) {
          setMinistries(res.data)
        } else if (Array.isArray(res)) {
          setMinistries(res)
        }
      } catch (err) {
        console.error("Error al cargar ministerios:", err)
      }
    }
    loadMinistries()
    return () => {
      active = false
    }
  }, [])

  // Filtros pasados al hook para consulta al backend
  const filters = useMemo<EventFilters | undefined>(() => {
    const nextFilters: EventFilters = {}
    if (selectedStatus !== "ALL") {
      nextFilters.status = selectedStatus as EventStatus
    }
    if (selectedMinistry !== "ALL") {
      nextFilters.ministry_id = selectedMinistry
    }
    if (selectedPriceType === "FREE") {
      nextFilters.has_price = false
    } else if (selectedPriceType === "PAID") {
      nextFilters.has_price = true
    }
    return Object.keys(nextFilters).length > 0 ? nextFilters : undefined
  }, [selectedStatus, selectedMinistry, selectedPriceType])

  const {
    events,
    stats,
    loading,
    error,
    refetch,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useEvents(filters)

  const handleCreateEvent = async (data: CreateEventRequest) => {
    await createEvent(data)
  }

  const handleEditEvent = (event: Event) => {
    setSelectedEvent(event)
    setIsEditModalOpen(true)
  }

  const handleUpdateEvent = async (data: UpdateEventRequest) => {
    if (!selectedEvent) return
    await updateEvent(selectedEvent.id, data)
    setIsEditModalOpen(false)
    setSelectedEvent(null)
  }

  const handleDeleteEvent = async (eventId: string | number) => {
    await deleteEvent(eventId)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Eventos</h1>
          <p className="text-muted-foreground">
            Planifica, gestiona y monitorea los eventos de la congregación y sus ministerios
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            title="Recargar eventos"
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {canCreate && (
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Evento
            </Button>
          )}
        </div>
      </div>

      {/* Estadísticas de Eventos */}
      <EventsStats events={events} stats={stats} />

      {/* Contenido Principal */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <CardTitle>Lista de Eventos</CardTitle>
              <CardDescription>
                Eventos registrados y programados en el sistema
              </CardDescription>
            </div>

            {/* Selector de Estado */}
            <Tabs
              value={selectedStatus}
              onValueChange={setSelectedStatus}
              className="w-full md:w-auto"
            >
              <TabsList className="grid grid-cols-6 w-full md:w-auto">
                <TabsTrigger value="ALL">Todos</TabsTrigger>
                <TabsTrigger value="PLANIFICADO">Planificados</TabsTrigger>
                <TabsTrigger value="ACTIVO">Activos</TabsTrigger>
                <TabsTrigger value="EN_CURSO">En curso</TabsTrigger>
                <TabsTrigger value="FINALIZADO">Finalizados</TabsTrigger>
                <TabsTrigger value="CANCELADO">Cancelados</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Filtros adicionales */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={selectedMinistry} onValueChange={setSelectedMinistry}>
              <SelectTrigger className="w-full sm:w-[220px]">
                <SelectValue placeholder="Filtrar por ministerio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los ministerios</SelectItem>
                {ministries.map((m) => (
                  <SelectItem key={String(m.id)} value={String(m.id)}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedPriceType}
              onValueChange={(value) => setSelectedPriceType(value as "ALL" | "FREE" | "PAID")}
            >
              <SelectTrigger className="w-full sm:w-[190px]">
                <SelectValue placeholder="Tipo de costo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los costos</SelectItem>
                <SelectItem value="FREE">Gratuitos</SelectItem>
                <SelectItem value="PAID">Con costo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading && events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm">Cargando eventos...</p>
            </div>
          ) : error && events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-destructive">
              <p className="text-sm font-medium">{error.message}</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Intentar nuevamente
              </Button>
            </div>
          ) : (
            <EventsTable
              events={events}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onEdit={handleEditEvent}
              onDelete={handleDeleteEvent}
              onStatusChange={async (eventId, status) => {
                await updateEvent(eventId, { status })
              }}
              canEdit={canEdit}
              canDelete={canDelete}
            />
          )}
        </CardContent>
      </Card>

      {/* Diálogo de Creación */}
      <CreateEventDialog
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSubmit={handleCreateEvent}
      />

      {/* Diálogo de Edición */}
      <EditEventDialog
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        event={selectedEvent}
        onSubmit={handleUpdateEvent}
      />
    </div>
  )
}
