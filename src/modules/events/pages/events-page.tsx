import { useState, useMemo } from "react"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Plus, Loader2, RefreshCw } from "lucide-react"
import { CreateEventDialog } from "../components/create-event-dialog"
import { EditEventDialog } from "../components/edit-event-dialog"
import { EventsStats } from "../components/events-stats"
import { EventsTable } from "../components/events-table"
import { useEvents } from "../hooks/use-events"
import type { Event, EventStatus, CreateEventRequest, UpdateEventRequest } from "../types"

export function EventsPage() {
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)

  // Filtros pasados al hook para consulta al backend
  const filters = useMemo(() => {
    if (selectedStatus === "ALL") return undefined
    return { status: selectedStatus as EventStatus }
  }, [selectedStatus])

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
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Evento
          </Button>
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
              <TabsList className="grid grid-cols-5 w-full md:w-auto">
                <TabsTrigger value="ALL">Todos</TabsTrigger>
                <TabsTrigger value="PLANIFICADO">Planificados</TabsTrigger>
                <TabsTrigger value="ACTIVO">Activos</TabsTrigger>
                <TabsTrigger value="FINALIZADO">Finalizados</TabsTrigger>
                <TabsTrigger value="CANCELADO">Cancelados</TabsTrigger>
              </TabsList>
            </Tabs>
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
