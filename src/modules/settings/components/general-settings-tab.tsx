import { useEffect, useMemo, useState } from "react"
import { Bell, Clock, Globe, Info, Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance } from "@/shared/api"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import {
  formatDateTimeInTimeZone,
  getBrowserTimeZone,
} from "@/shared/lib/date-utils"

interface TimezoneOption {
  value: string
  label: string
  region: string
}

interface GeneralSettingsData {
  timezone: string
  default_timezone: string
  current_time_preview: string
  updated_at: string | null
  available_timezones: TimezoneOption[]
}

interface GeneralSettingsTabProps {
  canManage: boolean
}

export function GeneralSettingsTab({ canManage }: GeneralSettingsTabProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedTimezone, setSavedTimezone] = useState("America/Bogota")
  const [selectedTimezone, setSelectedTimezone] = useState("America/Bogota")
  const [options, setOptions] = useState<TimezoneOption[]>([])
  const [now, setNow] = useState(() => new Date())

  const browserTz = useMemo(() => getBrowserTimeZone(), [])

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        setLoading(true)
        const res = await axiosInstance.get(API_ENDPOINTS.SETTINGS.GENERAL)
        if (!active) return
        const data: GeneralSettingsData = res.data?.data ?? res.data
        const tz = data?.timezone || "America/Bogota"
        setSavedTimezone(tz)
        setSelectedTimezone(tz)
        setOptions(Array.isArray(data?.available_timezones) ? data.available_timezones : [])
      } catch (err) {
        console.error("Error al cargar configuración general:", err)
        toast.error("No se pudo cargar la configuración general de zona horaria")
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const isDirty = selectedTimezone !== savedTimezone

  const handleSave = async () => {
    if (!canManage || !selectedTimezone) return
    try {
      setSaving(true)
      const res = await axiosInstance.put(API_ENDPOINTS.SETTINGS.GENERAL, {
        timezone: selectedTimezone,
      })
      const data: GeneralSettingsData = res.data?.data ?? res.data
      const nextTz = data?.timezone || selectedTimezone
      setSavedTimezone(nextTz)
      setSelectedTimezone(nextTz)
      toast.success(`Zona horaria del sistema guardada: ${nextTz}`)
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "No se pudo guardar la zona horaria del sistema"
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Globe className="h-5 w-5 text-primary" />
                Zona Horaria Predeterminada del Sistema
              </CardTitle>
              <CardDescription className="mt-1">
                Define el huso horario oficial usado para los recordatorios de WhatsApp y la generación automática de sesiones.
              </CardDescription>
            </div>
            <Badge variant="outline" className="w-fit font-mono text-xs">
              {savedTimezone}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando configuración de zona horaria...
            </div>
          ) : (
            <>
              <div className="rounded-lg border bg-muted/40 p-3.5 flex items-start gap-3 text-sm">
                <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1 text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Recordatorios y notificaciones (WhatsApp):</strong>{" "}
                    siempre usan esta zona horaria fija configurada para la iglesia.
                  </p>
                  <p>
                    <strong className="text-foreground">Panel administrativo y página web pública:</strong>{" "}
                    se adaptan automáticamente a la ubicación/zona horaria del navegador de cada usuario.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="system-timezone">Zona horaria del sistema</Label>
                  <Select
                    value={selectedTimezone}
                    onValueChange={setSelectedTimezone}
                    disabled={!canManage || saving}
                  >
                    <SelectTrigger id="system-timezone">
                      <SelectValue placeholder="Selecciona una zona horaria" />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Todas las fechas en la base de datos se almacenan en UTC real y se convierten automáticamente.
                  </p>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-lg border p-3 bg-background">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
                      <Bell className="h-3.5 w-3.5 text-primary" />
                      Hora para notificaciones ({selectedTimezone})
                    </div>
                    <p className="text-sm font-semibold capitalize">
                      {formatDateTimeInTimeZone(now, selectedTimezone)}
                    </p>
                  </div>

                  <div className="rounded-lg border p-3 bg-background">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      Tu hora local detectada ({browserTz})
                    </div>
                    <p className="text-sm font-medium capitalize text-muted-foreground">
                      {formatDateTimeInTimeZone(now, browserTz)}
                    </p>
                  </div>
                </div>
              </div>

              {canManage && (
                <div className="flex items-center justify-end pt-2 border-t">
                  <Button
                    onClick={handleSave}
                    disabled={!isDirty || saving}
                    className="gap-2"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Guardar zona horaria
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
