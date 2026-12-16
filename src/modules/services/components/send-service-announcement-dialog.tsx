import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  Loader2,
  Megaphone,
  Search,
  Send,
  User,
  Users,
  Video,
} from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance, type ApiResponse } from "@/shared/api"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Checkbox } from "@/shared/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { WhatsAppTemplatePicker } from "@/modules/meta-templates/components/whatsapp-template-picker"
import type { TemplateContextVariable } from "@/modules/meta-templates/types"
import { calendarService } from "@/modules/calendar/services/calendar.service"
import type { CalendarAttendanceMemberRef } from "@/modules/calendar/types"
import {
  testRecipientsService,
  type TestRecipientItem,
} from "@/modules/settings/services/test-recipients.service"
import type { RecurringMeeting } from "../types"

interface SendServiceAnnouncementDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  service: RecurringMeeting | null
}

const DAY_LABELS: Record<string, string> = {
  LUNES: "Lunes",
  MARTES: "Martes",
  MIERCOLES: "Miércoles",
  JUEVES: "Jueves",
  VIERNES: "Viernes",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
}

export function SendServiceAnnouncementDialog({
  open,
  onOpenChange,
  service,
}: SendServiceAnnouncementDialogProps) {
  const [templateKey, setTemplateKey] = useState("anuncio_culto_especial")
  const [audienceMode, setAudienceMode] = useState<"test_group" | "member" | "all_active">(
    "test_group"
  )
  const [testGroup, setTestGroup] = useState<TestRecipientItem[]>([])
  const [loadingGroup, setLoadingGroup] = useState(false)
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([])

  const [searchQuery, setSearchQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<CalendarAttendanceMemberRef[]>([])
  const [selectedMember, setSelectedMember] = useState<CalendarAttendanceMemberRef | null>(null)

  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open || !service) return
    setTemplateKey(service.weekly_reminder_template_key || "anuncio_culto_especial")
    setAudienceMode("test_group")
    setSearchQuery("")
    setSearchResults([])
    setSelectedMember(null)

    let active = true
    const loadGroup = async () => {
      try {
        setLoadingGroup(true)
        const list = await testRecipientsService.list(true)
        if (!active) return
        setTestGroup(list)
        setSelectedTestIds(list.filter((i) => i.member.has_valid_phone).map((i) => i.id))
      } catch {
        if (active) setTestGroup([])
      } finally {
        if (active) setLoadingGroup(false)
      }
    }

    void loadGroup()
    return () => {
      active = false
    }
  }, [open, service])

  useEffect(() => {
    if (!open || audienceMode !== "member") return
    const q = searchQuery.trim()
    if (q.length < 2) {
      setSearchResults([])
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        setSearching(true)
        const list = await calendarService.lookupMembers({ search: q })
        if (active) setSearchResults(list)
      } catch {
        if (active) setSearchResults([])
      } finally {
        if (active) setSearching(false)
      }
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, audienceMode, searchQuery])

  const { contextVariables, previewData } = useMemo(() => {
    if (!service) return { contextVariables: [] as TemplateContextVariable[], previewData: {} }

    let scheduleText = service.start_time
    if (service.recurrence_type === "DAILY" && service.days_of_week?.length) {
      const isWeekdays =
        service.days_of_week.length === 5 &&
        ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"].every((d) =>
          service.days_of_week!.includes(d as any)
        )
      const daysStr = isWeekdays
        ? "Lunes a Viernes"
        : service.days_of_week.length === 7
          ? "Todos los días"
          : service.days_of_week.map((d) => DAY_LABELS[d] ?? d).join(", ")
      scheduleText = `${daysStr} a las ${service.start_time}`
    } else if (service.day_of_week) {
      scheduleText = `Todos los ${DAY_LABELS[service.day_of_week] ?? service.day_of_week} a las ${service.start_time}`
    }

    const locationStr = service.meet_link || service.venue?.name || service.location || "Sala Virtual"
    const meetStr = service.meet_link || locationStr

    const vars: TemplateContextVariable[] = [
      { name: "user_name", label: "Nombre del miembro", sample: "Juan", positionalIndex: 1 },
      { name: "title", label: "Nombre del servicio", sample: service.name, positionalIndex: 2 },
      { name: "date_time", label: "Horario", sample: scheduleText, positionalIndex: 3 },
      { name: "location", label: "Lugar / Enlace", sample: locationStr, positionalIndex: 4 },
      { name: "meet_link", label: "Enlace Google Meet", sample: meetStr },
    ]

    const data: Record<string, string> = {
      "1": "Juan",
      "2": service.name,
      "3": scheduleText,
      "4": locationStr,
      user_name: "Juan",
      first_name: "Juan",
      title: service.name,
      date_time: scheduleText,
      location: locationStr,
      meet_link: meetStr,
      enlace_meet: meetStr,
    }

    return { contextVariables: vars, previewData: data }
  }, [service])

  const canSend =
    Boolean(service) &&
    Boolean(templateKey.trim()) &&
    !sending &&
    (audienceMode === "all_active" ||
      (audienceMode === "test_group" && selectedTestIds.length > 0) ||
      (audienceMode === "member" && Boolean(selectedMember)))

  const handleSend = async () => {
    if (!service || !canSend) return
    try {
      setSending(true)
      const res = await axiosInstance.post<ApiResponse<{ sent: number }>>(
        API_ENDPOINTS.MEETINGS.RECURRING.SEND_ANNOUNCEMENT(service.id),
        {
          notification_key: templateKey.trim(),
          audience_mode: audienceMode,
          ...(audienceMode === "test_group" ? { test_recipient_ids: selectedTestIds } : {}),
          ...(audienceMode === "member" && selectedMember
            ? { member_id: String(selectedMember.id) }
            : {}),
        }
      )
      toast.success(res.data?.message || "Aviso enviado por WhatsApp")
      onOpenChange(false)
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudo enviar el aviso por WhatsApp"
      )
    } finally {
      setSending(false)
    }
  }

  if (!service) return null

  return (
    <Dialog open={open} onOpenChange={(v) => !sending && onOpenChange(v)}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            Enviar aviso manual: {service.name}
          </DialogTitle>
          <DialogDescription>
            Envía el horario y enlace de conexión por WhatsApp cuando lo necesites, sin saturar a la iglesia con envíos diarios.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {service.meet_link && (
            <div className="rounded-lg border bg-muted/30 px-3 py-2 flex items-center gap-2 text-xs">
              <Video className="h-4 w-4 text-primary shrink-0" />
              <span className="text-muted-foreground shrink-0">Enlace Meet:</span>
              <span className="font-mono text-primary truncate">{service.meet_link}</span>
            </div>
          )}

          <WhatsAppTemplatePicker
            value={templateKey}
            onChange={setTemplateKey}
            contextVariables={contextVariables}
            previewData={previewData}
            defaultNewTemplateName={`aviso_${service.name}`}
            contextLabel={`Servicio: ${service.name}`}
            label="Plantilla de WhatsApp"
            disabled={sending}
          />

          <div className="space-y-2">
            <Label className="text-xs font-medium">Destinatarios del envío</Label>
            <Tabs
              value={audienceMode}
              onValueChange={(v) => setAudienceMode(v as any)}
              className="space-y-3"
            >
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="test_group" className="text-xs gap-1">
                  <Users className="h-3.5 w-3.5" />
                  Prueba ({selectedTestIds.length})
                </TabsTrigger>
                <TabsTrigger value="member" className="text-xs gap-1">
                  <User className="h-3.5 w-3.5" />
                  Un miembro
                </TabsTrigger>
                <TabsTrigger value="all_active" className="text-xs gap-1">
                  <Megaphone className="h-3.5 w-3.5" />
                  Iglesia activa
                </TabsTrigger>
              </TabsList>

              <TabsContent value="test_group" className="mt-0 space-y-2">
                {loadingGroup ? (
                  <div className="text-xs text-muted-foreground py-4 flex items-center gap-2 justify-center">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cargando usuarios de prueba...
                  </div>
                ) : testGroup.length === 0 ? (
                  <Alert>
                    <AlertDescription className="text-xs">
                      No hay usuarios de prueba activos en Configuración → Usuarios de prueba.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="rounded-lg border divide-y max-h-40 overflow-y-auto">
                    {testGroup.map((item) => (
                      <label
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Checkbox
                            checked={selectedTestIds.includes(item.id)}
                            disabled={!item.member.has_valid_phone || sending}
                            onCheckedChange={() =>
                              setSelectedTestIds((prev) =>
                                prev.includes(item.id)
                                  ? prev.filter((id) => id !== item.id)
                                  : [...prev, item.id]
                              )
                            }
                          />
                          <span className="font-medium truncate">{item.member.full_name}</span>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {item.member.cell}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="member" className="mt-0 space-y-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
                  <Input
                    value={
                      selectedMember
                        ? `${selectedMember.name ?? ""} ${selectedMember.last_name ?? ""}`.trim()
                        : searchQuery
                    }
                    onChange={(e) => {
                      setSelectedMember(null)
                      setSearchQuery(e.target.value)
                    }}
                    placeholder="Buscar miembro por nombre o DNI..."
                    className="pl-9"
                    disabled={sending}
                  />
                </div>
                {!selectedMember && searchQuery.trim().length >= 2 && (
                  <div className="rounded-lg border divide-y max-h-40 overflow-y-auto">
                    {searching ? (
                      <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Buscando...
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="p-3 text-xs text-muted-foreground">Sin resultados.</div>
                    ) : (
                      searchResults.map((m) => (
                        <button
                          key={String(m.id)}
                          type="button"
                          onClick={() => {
                            setSelectedMember(m)
                            setSearchResults([])
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-muted/50 flex justify-between gap-2"
                        >
                          <span className="font-medium truncate">
                            {`${m.name ?? ""} ${m.last_name ?? ""}`.trim()}
                          </span>
                          <span className="font-mono text-muted-foreground">
                            {m.cell || "Sin teléfono"}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="all_active" className="mt-0">
                <Alert className="border-amber-500/40 bg-amber-500/10">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-xs">
                    Se enviará esta plantilla por WhatsApp a todos los miembros en estado{" "}
                    <strong>Activo</strong> y <strong>Asistente</strong> con WhatsApp registrado.
                  </AlertDescription>
                </Alert>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancelar
          </Button>
          <Button type="button" disabled={!canSend} onClick={() => void handleSend()}>
            {sending ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-1.5" />
            )}
            {audienceMode === "all_active" ? "Enviar a la iglesia" : "Enviar aviso"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
