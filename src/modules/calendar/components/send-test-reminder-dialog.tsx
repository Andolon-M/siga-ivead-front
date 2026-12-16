import { useEffect, useState } from "react"
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  Phone,
  Search,
  Send,
  User,
  Users,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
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
import { calendarService } from "@/modules/calendar/services/calendar.service"
import type { CalendarAttendanceMemberRef } from "@/modules/calendar/types"
import {
  testRecipientsService,
  type SendTestReminderPayload,
  type SendTestReminderResult,
  type TestRecipientItem,
} from "@/modules/settings/services/test-recipients.service"

export interface SendTestReminderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  templateKey: string
  reminderLabel?: string
  mediaUrl?: string | null
  sessionId?: string | null
  onSendTest: (
    payload: SendTestReminderPayload
  ) => Promise<{ message: string; data: SendTestReminderResult | null }>
}

export function SendTestReminderDialog({
  open,
  onOpenChange,
  templateKey,
  reminderLabel,
  mediaUrl,
  sessionId,
  onSendTest,
}: SendTestReminderDialogProps) {
  const [mode, setMode] = useState<"test_group" | "member">("test_group")
  const [loadingGroup, setLoadingGroup] = useState(false)
  const [testGroup, setTestGroup] = useState<TestRecipientItem[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // Búsqueda miembro específico
  const [searchQuery, setSearchQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<CalendarAttendanceMemberRef[]>([])
  const [selectedMember, setSelectedMember] = useState<CalendarAttendanceMemberRef | null>(null)

  // Envío y resultado
  const [sending, setSending] = useState(false)
  const [lastResult, setLastResult] = useState<SendTestReminderResult | null>(null)
  const [lastError, setLastError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMode("test_group")
    setLastResult(null)
    setLastError(null)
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
        setSelectedIds(list.filter((i) => i.member.has_valid_phone).map((i) => i.id))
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
  }, [open])

  useEffect(() => {
    if (!open || mode !== "member") return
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
  }, [open, mode, searchQuery])

  const toggleRecipient = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const validGroupIds = testGroup
    .filter((i) => i.member.has_valid_phone)
    .map((i) => i.id)
  const allSelected =
    validGroupIds.length > 0 && validGroupIds.every((id) => selectedIds.includes(id))

  const canSend =
    !sending &&
    Boolean(templateKey.trim()) &&
    (mode === "test_group" ? selectedIds.length > 0 : Boolean(selectedMember))

  const handleSend = async () => {
    if (!canSend) return
    setLastResult(null)
    setLastError(null)
    try {
      setSending(true)
      const payload: SendTestReminderPayload = {
        notification_key: templateKey,
        media_url: mediaUrl ?? null,
        session_id: sessionId ?? null,
        mode,
        ...(mode === "test_group"
          ? { test_recipient_ids: selectedIds }
          : { member_id: String(selectedMember!.id) }),
      }

      const res = await onSendTest(payload)
      setLastResult(res.data)
      if (res.data && res.data.sent > 0 && res.data.failed === 0) {
        toast.success(res.message || "Prueba enviada exitosamente")
      } else if (res.data && res.data.failed > 0) {
        toast.warning(res.message || "La prueba finalizó con algunos errores")
      } else {
        toast.success(res.message || "Prueba procesada")
      }
    } catch (err: any) {
      const errData = err?.response?.data
      const msg =
        errData?.message ||
        errData?.error ||
        err?.message ||
        "No se pudo enviar el recordatorio de prueba"
      setLastError(msg)
      if (errData?.data?.results) {
        setLastResult(errData.data)
      }
      toast.error(msg)
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !sending && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" />
            Probar envío de recordatorio
          </DialogTitle>
          <DialogDescription>
            Envía un mensaje de prueba real por WhatsApp sin alterar el estado del recordatorio ni registrar envíos oficiales.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resumen del recordatorio */}
          <div className="rounded-lg border bg-muted/30 px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Plantilla:</span>
            <Badge variant="secondary" className="font-mono text-[11px]">
              {templateKey}
            </Badge>
            {reminderLabel ? (
              <span className="text-muted-foreground">· {reminderLabel}</span>
            ) : null}
          </div>

          <Tabs
            value={mode}
            onValueChange={(v) => setMode(v as "test_group" | "member")}
            className="space-y-3"
          >
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="test_group" className="gap-1.5 text-xs">
                <Users className="h-3.5 w-3.5" />
                Grupo de prueba ({validGroupIds.length})
              </TabsTrigger>
              <TabsTrigger value="member" className="gap-1.5 text-xs">
                <User className="h-3.5 w-3.5" />
                Miembro específico
              </TabsTrigger>
            </TabsList>

            <TabsContent value="test_group" className="space-y-2.5 mt-0">
              {loadingGroup ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-6 justify-center">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando usuarios de prueba...
                </div>
              ) : testGroup.length === 0 ? (
                <Alert>
                  <AlertDescription className="text-xs">
                    No tienes usuarios de prueba activos. Agrégalos en{" "}
                    <strong>Configuración → Usuarios de prueba</strong> o usa la pestaña{" "}
                    <strong>Miembro específico</strong>.
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {selectedIds.length} de {validGroupIds.length} seleccionados
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() =>
                        setSelectedIds(allSelected ? [] : validGroupIds)
                      }
                    >
                      {allSelected ? "Desmarcar todos" : "Seleccionar todos"}
                    </Button>
                  </div>

                  <div className="rounded-lg border divide-y max-h-52 overflow-y-auto">
                    {testGroup.map((item) => {
                      const checked = selectedIds.includes(item.id)
                      const disabled = !item.member.has_valid_phone
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-muted/40 ${
                            disabled ? "opacity-50 cursor-not-allowed" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Checkbox
                              checked={checked}
                              disabled={disabled || sending}
                              onCheckedChange={() => toggleRecipient(item.id)}
                            />
                            <div className="min-w-0">
                              <p className="font-medium truncate">
                                {item.member.full_name}
                              </p>
                              <p className="text-muted-foreground font-mono text-[11px] truncate">
                                {item.member.cell || "Sin teléfono"}
                              </p>
                            </div>
                          </div>
                          {item.label ? (
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              {item.label}
                            </Badge>
                          ) : null}
                        </label>
                      )
                    })}
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="member" className="space-y-2.5 mt-0">
              <div className="space-y-1.5">
                <Label className="text-xs">Buscar miembro por nombre o documento</Label>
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
                    placeholder="Escribe al menos 2 letras..."
                    className="pl-9"
                    disabled={sending}
                  />
                </div>
              </div>

              {selectedMember ? (
                <div className="rounded-lg border bg-primary/5 border-primary/25 px-3 py-2 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium">
                      {`${selectedMember.name ?? ""} ${selectedMember.last_name ?? ""}`.trim()}
                    </p>
                    <p className="text-muted-foreground font-mono inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {selectedMember.cell || "Sin teléfono"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setSelectedMember(null)
                      setSearchQuery("")
                    }}
                  >
                    Cambiar
                  </Button>
                </div>
              ) : searchQuery.trim().length >= 2 ? (
                <div className="rounded-lg border divide-y max-h-48 overflow-y-auto">
                  {searching ? (
                    <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Buscando...
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-muted-foreground">
                      No se encontraron miembros.
                    </div>
                  ) : (
                    searchResults.map((m) => {
                      const hasPhone = Boolean(
                        m.cell && m.cell.replace(/[^\d]/g, "").length >= 10
                      )
                      return (
                        <button
                          key={String(m.id)}
                          type="button"
                          disabled={!hasPhone}
                          onClick={() => {
                            setSelectedMember(m)
                            setSearchResults([])
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-muted/50 disabled:opacity-50 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {`${m.name ?? ""} ${m.last_name ?? ""}`.trim()}
                            </p>
                            <p className="text-muted-foreground text-[11px] truncate">
                              {m.cell || "Sin WhatsApp"}
                            </p>
                          </div>
                          {!hasPhone ? (
                            <Badge variant="outline" className="text-[10px] text-amber-600">
                              Sin WhatsApp
                            </Badge>
                          ) : null}
                        </button>
                      )
                    })
                  )}
                </div>
              ) : null}
            </TabsContent>
          </Tabs>

          {lastError && !lastResult && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">{lastError}</AlertDescription>
            </Alert>
          )}

          {lastResult && (
            <div className="rounded-lg border p-3 space-y-2 bg-muted/20">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Resultado de la prueba</span>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[11px]"
                  >
                    {lastResult.sent} enviados
                  </Badge>
                  {lastResult.failed > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30 text-[11px]"
                    >
                      {lastResult.failed} fallidos
                    </Badge>
                  )}
                </div>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {lastResult.results.map((r, idx) => (
                  <div
                    key={`${r.member_id}-${idx}`}
                    className="flex items-start justify-between gap-2 text-xs rounded bg-background border px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{r.name}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {r.phone}
                      </p>
                      {r.error ? (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5 break-words">
                          {r.error}
                        </p>
                      ) : null}
                    </div>
                    {r.status === "SENT" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cerrar
          </Button>
          <Button
            type="button"
            disabled={!canSend}
            onClick={() => void handleSend()}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-1.5" />
            )}
            Enviar prueba
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
