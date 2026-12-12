import { useEffect, useState } from "react"
import axios from "axios"
import { Calendar, Clock, MapPin, Sparkles, Tag } from "lucide-react"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { Badge } from "@/shared/components/ui/badge"
import { Card, CardContent } from "@/shared/components/ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/shared/components/ui/carousel"

interface PublicFeaturedItem {
  id: string | number
  source_type: "EVENTO" | "CULTO" | string
  source_id?: string | number | null
  source_sub_type?: string | null
  event_id?: string | number | null
  title: string
  description?: string | null
  image_url?: string | null
  badge_label?: string | null
  badge_color?: string | null
  start_at: string
  end_at: string
  venue_id?: string | number | null
  venue_name?: string | null
  venue?: {
    id: string | number
    name: string
    capacity?: number | null
    is_virtual?: boolean
  } | null
  external_location?: string | null
  location?: string | null
  has_price?: boolean
  price?: number | null
}

function formatHighlightSchedule(startAt: string, endAt: string) {
  const start = new Date(startAt)
  const end = new Date(endAt)

  if (Number.isNaN(start.getTime())) {
    return { dateLabel: "Fecha por confirmar", timeLabel: "" }
  }

  const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

  const timeFormatter = new Intl.DateTimeFormat("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })

  const rawDate = dateFormatter.format(start)
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1)

  const startTime = timeFormatter.format(start)
  if (!Number.isNaN(end.getTime())) {
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate()

    if (sameDay) {
      return {
        dateLabel,
        timeLabel: `${startTime} - ${timeFormatter.format(end)}`,
      }
    }

    const endRawDate = dateFormatter.format(end)
    const endDateLabel = endRawDate.charAt(0).toUpperCase() + endRawDate.slice(1)
    return {
      dateLabel: `${dateLabel} al ${endDateLabel}`,
      timeLabel: `${startTime} - ${timeFormatter.format(end)}`,
    }
  }

  return { dateLabel, timeLabel: startTime }
}

function formatCostLabel(hasPrice?: boolean, price?: number | null): string {
  if (!hasPrice) return "Gratuito"
  const numericPrice = Number(price ?? 0)
  if (Number.isNaN(numericPrice) || numericPrice <= 0) return "Gratuito"
  return `$${numericPrice.toLocaleString("es-CO")}`
}

function HighlightCard({ item }: { item: PublicFeaturedItem }) {
  const isEvent = item.source_type === "EVENTO"
  const badgeText = isEvent
    ? item.badge_label || "Evento Especial"
    : item.badge_label || "Culto Especial"
  const badgeStyle =
    !isEvent && item.badge_color
      ? {
          backgroundColor: item.badge_color,
          color: "#ffffff",
          borderColor: "transparent",
        }
      : undefined

  const place =
    item.venue_name ||
    item.venue?.name ||
    item.external_location ||
    item.location ||
    null

  const { dateLabel, timeLabel } = formatHighlightSchedule(item.start_at, item.end_at)
  const costLabel = formatCostLabel(item.has_price, item.price)

  return (
    <Card className="group h-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col">
      {/* Cabecera visual */}
      <div className="relative h-48 w-full overflow-hidden shrink-0">
        {item.image_url ? (
          <>
            <img
              src={item.image_url}
              alt={item.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/60 via-black/15 to-transparent" />
          </>
        ) : (
          <div className="relative flex h-full w-full items-center justify-center bg-linear-to-br from-emerald-950 via-teal-900 to-emerald-800">
            <div className="absolute -right-6 -bottom-6 h-32 w-32 opacity-10 pointer-events-none">
              <img src="/images/hoja-ive.svg" alt="" className="h-full w-full object-contain" />
            </div>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 text-white">
              <Sparkles className="h-7 w-7" />
            </div>
          </div>
        )}

        {/* Badge superior izquierdo */}
        <div className="absolute top-3 left-3 z-10">
          <Badge
            style={badgeStyle}
            className={
              isEvent || !item.badge_color
                ? "bg-primary text-primary-foreground border-transparent shadow-md"
                : "shadow-md"
            }
          >
            {badgeText}
          </Badge>
        </div>

        {/* Chip de costo superior derecho */}
        <div className="absolute top-3 right-3 z-10">
          <Badge
            variant="secondary"
            className="bg-background/90 text-foreground backdrop-blur-sm border border-border/60 shadow-sm font-semibold gap-1"
          >
            <Tag className="h-3 w-3 text-primary" />
            {costLabel}
          </Badge>
        </div>
      </div>

      {/* Contenido */}
      <CardContent className="flex flex-1 flex-col p-6">
        <h3 className="text-xl font-bold text-foreground line-clamp-2 mb-2 group-hover:text-primary transition-colors">
          {item.title}
        </h3>

        {item.description && (
          <p className="text-sm text-muted-foreground line-clamp-3 mb-4">
            {item.description}
          </p>
        )}

        <div className="mt-auto pt-4 border-t border-border/60 space-y-2 text-sm text-muted-foreground">
          <div className="flex items-start gap-2">
            <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <span className="font-medium text-foreground/90">{dateLabel}</span>
          </div>

          {timeLabel && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary shrink-0" />
              <span>{timeLabel}</span>
            </div>
          )}

          {place && (
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span className="line-clamp-1">{place}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function UpcomingHighlightsSection() {
  const [items, setItems] = useState<PublicFeaturedItem[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true

    const fetchFeatured = async () => {
      try {
        const response = await axios.get(API_ENDPOINTS.CALENDAR.PUBLIC_FEATURED, {
          baseURL: import.meta.env.VITE_API_BASE_URL,
          headers: { "X-Skip-Toast": "true" },
          timeout: 15000,
        })
        if (!active) return
        const raw = response.data?.data ?? response.data
        const list = Array.isArray(raw) ? raw : []
        setItems(list)
      } catch {
        if (active) {
          setItems([])
        }
      } finally {
        if (active) {
          setLoaded(true)
        }
      }
    }

    fetchFeatured()
    return () => {
      active = false
    }
  }, [])

  if (!loaded || items.length === 0) {
    return null
  }

  return (
    <section id="destacados" className="py-24 bg-background relative overflow-hidden">
      {/* Decorative leaf elements */}
      <div className="absolute top-12 right-12 w-72 h-72 opacity-5 pointer-events-none rotate-45">
        <img src="/images/hoja-ive.svg" alt="" className="w-full h-full object-contain" />
      </div>
      <div className="absolute bottom-12 left-12 w-80 h-80 opacity-5 pointer-events-none -rotate-45">
        <img src="/images/hoja-ive.svg" alt="" className="w-full h-full object-contain" />
      </div>

      <div className="container mx-auto px-4 lg:px-8 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14 space-y-3">
            <h2 className="text-4xl md:text-5xl font-bold">
              Próximos <span className="text-primary">Eventos y Cultos Especiales</span>
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Acompáñanos en nuestras actividades destacadas de los próximos 30 días
            </p>
          </div>

          {items.length <= 3 ? (
            <div
              className={
                items.length === 1
                  ? "grid grid-cols-1 max-w-md mx-auto gap-6"
                  : items.length === 2
                    ? "grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-6"
                    : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              }
            >
              {items.map((item) => (
                <HighlightCard key={`${item.source_type}-${item.id}`} item={item} />
              ))}
            </div>
          ) : (
            <div className="px-2 sm:px-10">
              <Carousel opts={{ align: "start", loop: false }} className="w-full">
                <CarouselContent className="-ml-4 items-stretch">
                  {items.map((item) => (
                    <CarouselItem
                      key={`${item.source_type}-${item.id}`}
                      className="pl-4 md:basis-1/2 lg:basis-1/3"
                    >
                      <HighlightCard item={item} />
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious className="-left-3 sm:-left-10" />
                <CarouselNext className="-right-3 sm:-right-10" />
              </Carousel>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
