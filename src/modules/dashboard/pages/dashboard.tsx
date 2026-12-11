import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { useNotifications } from "@/shared/contexts/notifications-context"
import { formatDateShort } from "@/shared/lib/date-utils"
import { eventsService } from "@/modules/events/services/events.service"
import type { Event, EventStats } from "@/modules/events/types"
import { Users, UserCircle, Calendar, DollarSign, TrendingUp, TrendingDown } from "lucide-react"

export function AdminDashboard() {
  const navigate = useNavigate()
  const { notifications } = useNotifications()
  const recentNotifications = notifications.slice(0, 6)
  const [eventStats, setEventStats] = useState<EventStats | null>(null)
  const [upcomingEvents, setUpcomingEvents] = useState<Event[]>([])

  useEffect(() => {
    let active = true

    const loadEventsDashboard = async () => {
      try {
        const [statsRes, eventsRes] = await Promise.all([
          eventsService.getEventStats(),
          eventsService.getAllEvents({ limit: 5 }),
        ])
        if (!active) return
        setEventStats(statsRes)
        setUpcomingEvents(eventsRes)
      } catch {
        // Manejo silencioso de errores para mantener el dashboard disponible
      }
    }

    loadEventsDashboard()

    return () => {
      active = false
    }
  }, [])

  const stats = [
    {
      title: "Total Usuarios",
      value: "156",
      change: "+12%",
      trend: "up" as const,
      subtitle: null as string | null,
      icon: Users,
    },
    {
      title: "Miembros Activos",
      value: "342",
      change: "+8%",
      trend: "up" as const,
      subtitle: null as string | null,
      icon: UserCircle,
    },
    {
      title: "Eventos Activos",
      value: eventStats ? String(eventStats.active_events) : "0",
      change: eventStats ? `${eventStats.planned_events} planificados` : "0 planificados",
      trend: "up" as const,
      subtitle: eventStats
        ? `${eventStats.planned_events} planificados · ${eventStats.total_events} en total`
        : "Sin eventos registrados",
      icon: Calendar,
    },
    {
      title: "Ingresos Mensuales",
      value: "$12,450",
      change: "-5%",
      trend: "down" as const,
      subtitle: null as string | null,
      icon: DollarSign,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Bienvenido al panel administrativo de IVE</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          const TrendIcon = stat.trend === "up" ? TrendingUp : TrendingDown
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                {stat.subtitle ? (
                  <p className="text-xs text-muted-foreground mt-1">{stat.subtitle}</p>
                ) : (
                  <p
                    className={`text-xs flex items-center gap-1 ${stat.trend === "up" ? "text-green-600" : "text-red-600"}`}
                  >
                    <TrendIcon className="h-3 w-3" />
                    {stat.change} desde el mes pasado
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Recent Activity */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Notificaciones de mensajería</CardTitle>
            <CardDescription>Eventos recientes de campañas masivas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentNotifications.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay notificaciones recientes.</p>
              ) : (
                recentNotifications.map((notification) => (
                  <div key={notification.id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-sm font-medium">{notification.title}</p>
                      <Badge variant="outline">{notification.event}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{notification.message}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {new Date(notification.createdAt).toLocaleString("es-CO")}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Próximos Eventos</CardTitle>
            <CardDescription>Eventos recientes y programados</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay eventos próximos programados.</p>
              ) : (
                upcomingEvents.map((event) => {
                  const displayDate = event.next_session_date
                    ? formatDateShort(event.next_session_date)
                    : event.created_at
                      ? formatDateShort(event.created_at)
                      : "Sin fecha"

                  return (
                    <div
                      key={String(event.id)}
                      onClick={() => navigate(`/admin/events/${event.id}`)}
                      className="flex items-center justify-between gap-3 rounded-md p-2 -mx-2 cursor-pointer hover:bg-muted/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{event.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {displayDate}
                          {event.location ? ` · ${event.location}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {event.status}
                      </Badge>
                    </div>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

