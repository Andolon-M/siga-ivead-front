import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Calendar, PlayCircle, Radio, CheckCircle, Clock } from "lucide-react"
import type { Event, EventStats as EventStatsType } from "../types"

interface EventsStatsProps {
  events: Event[]
  stats?: EventStatsType | null
}

export function EventsStats({ events, stats }: EventsStatsProps) {
  const totalEvents = stats?.total_events ?? events.length
  const plannedEvents = stats?.planned_events ?? events.filter((e) => e.status === "PLANIFICADO").length
  const activeEvents = stats?.active_events ?? events.filter((e) => e.status === "ACTIVO").length
  const inProgressEvents = stats?.in_progress_events ?? events.filter((e) => e.status === "EN_CURSO").length
  const finishedEvents = stats?.finished_events ?? events.filter((e) => e.status === "FINALIZADO").length

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Eventos</CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalEvents}</div>
          <p className="text-xs text-muted-foreground">Eventos registrados en el sistema</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Planificados</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{plannedEvents}</div>
          <p className="text-xs text-muted-foreground">Creados sin publicar</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Activos</CardTitle>
          <PlayCircle className="h-4 w-4 text-emerald-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{activeEvents}</div>
          <p className="text-xs text-muted-foreground">Publicados y disponibles</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">En Curso</CardTitle>
          <Radio className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{inProgressEvents}</div>
          <p className="text-xs text-muted-foreground">En ejecución actualmente</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Finalizados</CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{finishedEvents}</div>
          <p className="text-xs text-muted-foreground">Concluidos exitosamente</p>
        </CardContent>
      </Card>
    </div>
  )
}
