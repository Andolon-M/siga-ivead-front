import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  MessageSquare,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Textarea } from "@/shared/components/ui/textarea"
import { cn } from "@/shared/lib/utils"
import { QRScanner } from "@/modules/events/components/qr-scanner"
import { calendarService } from "../services/calendar.service"
import {
  ATTENDANCE_STATUS_LABELS,
  type CalendarAttendanceMemberRef,
  type CalendarAttendanceQrResponse,
  type CalendarAttendanceRecord,
  type CalendarAttendanceStatus,
  type CalendarAttendanceSummary,
  type CalendarEntry,
} from "../types"

export interface CalendarAttendancePanelProps {
  entry: CalendarEntry
  canManage?: boolean
  onAttendanceUpdated?: () => void
}

const ATTENDANCE_STATUS_OPTIONS: CalendarAttendanceStatus[] = [
  "ASISTIO",
  "CONFIRMADO",
  "CONVOCADO",
  "AUSENTE",
  "EXCUSADO",
]

const ATTENDANCE_BADGE_CLASSES: Record<CalendarAttendanceStatus, string> = {
  ASISTIO:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  CONFIRMADO:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  CONVOCADO:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  AUSENTE:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  EXCUSADO:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
}

const EMPTY_SUMMARY: CalendarAttendanceSummary = {
  total: 0,
  CONVOCADO: 0,
  CONFIRMADO: 0,
  ASISTIO: 0,
  AUSENTE: 0,
  EXCUSADO: 0,
}

function getMemberDisplayName(record: CalendarAttendanceRecord): string {
  const first = record.member?.name ?? ""
  const last = record.member?.last_name ?? ""
  const full = `${first} ${last}`.trim()
  return full || `Miembro #${record.member_id}`
}

function getMemberDni(record: CalendarAttendanceRecord): string | null {
  return record.member?.dni_user || record.member?.dni || null
}

function formatDateTimeShort(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  })
}

export function CalendarAttendancePanel({
  entry,
  canManage = false,
  onAttendanceUpdated,
}: CalendarAttendancePanelProps) {
  const [activeTab, setActiveTab] = useState<"manual" | "scanner">("manual")
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<CalendarAttendanceSummary>(EMPTY_SUMMARY)
  const [records, setRecords] = useState<CalendarAttendanceRecord[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null)

  // Agregar miembro extra manualmente
  const [showAddMember, setShowAddMember] = useState(false)
  const [memberSearch, setMemberSearch] = useState("")
  const [memberResults, setMemberResults] = useState<CalendarAttendanceMemberRef[]>([])
  const [searchingMembers, setSearchingMembers] = useState(false)
  const [addingMemberId, setAddingMemberId] = useState<string | null>(null)

  // Editor de nota
  const [noteRecord, setNoteRecord] = useState<CalendarAttendanceRecord | null>(null)
  const [noteDraft, setNoteDraft] = useState("")
  const [savingNote, setSavingNote] = useState(false)

  // Modal de QR individual
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [qrTargetRecord, setQrTargetRecord] = useState<CalendarAttendanceRecord | null>(
    null
  )
  const [qrData, setQrData] = useState<CalendarAttendanceQrResponse | null>(null)
  const [loadingQr, setLoadingQr] = useState(false)
  const [qrError, setQrError] = useState<string | null>(null)
  const [copiedQr, setCopiedQr] = useState(false)

  const refreshAttendance = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await calendarService.getAttendance(entry.id)
      setSummary(data.summary)
      setRecords(data.records)
    } catch (err) {
      console.error("Error al cargar asistencia de la reunión:", err)
      setError("No se pudo cargar la lista de asistencia.")
    } finally {
      setLoading(false)
    }
  }, [entry.id])

  useEffect(() => {
    void refreshAttendance()
  }, [refreshAttendance])

  // Búsqueda con debounce para agregar miembro extra manualmente
  useEffect(() => {
    if (!showAddMember) return
    const q = memberSearch.trim()
    if (q.length < 2) {
      setMemberResults([])
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      try {
        setSearchingMembers(true)
        const list = await calendarService.lookupMembers({ search: q })
        if (!active) return
        setMemberResults(list)
      } catch (err) {
        console.error("Error al buscar miembros:", err)
        if (active) setMemberResults([])
      } finally {
        if (active) setSearchingMembers(false)
      }
    }, 300)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [showAddMember, memberSearch])

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return records
    return records.filter((rec) => {
      const name = getMemberDisplayName(rec).toLowerCase()
      const dni = (getMemberDni(rec) ?? "").toLowerCase()
      const qr = (rec.qr_code ?? "").toLowerCase()
      return name.includes(q) || dni.includes(q) || qr.includes(q)
    })
  }, [records, searchQuery])

  const existingMemberIds = useMemo(
    () => new Set(records.map((r) => String(r.member_id))),
    [records]
  )

  const handleSyncConvocados = async () => {
    if (!canManage || syncing) return
    try {
      setSyncing(true)
      const data = await calendarService.syncConvocados(entry.id)
      setSummary(data.summary)
      setRecords(data.records)
      onAttendanceUpdated?.()
    } catch (err) {
      console.error("Error al sincronizar convocados:", err)
    } finally {
      setSyncing(false)
    }
  }

  const handleStatusChange = async (
    record: CalendarAttendanceRecord,
    nextStatus: CalendarAttendanceStatus
  ) => {
    if (!canManage || record.status === nextStatus) return
    try {
      setUpdatingMemberId(record.member_id)
      await calendarService.updateAttendance(entry.id, record.member_id, {
        status: nextStatus,
        notes: record.notes,
      })
      await refreshAttendance()
      onAttendanceUpdated?.()
    } catch (err) {
      console.error("Error al actualizar estado de asistencia:", err)
    } finally {
      setUpdatingMemberId(null)
    }
  }

  const handleAddManualMember = async (member: CalendarAttendanceMemberRef) => {
    if (!canManage) return
    const memberId = String(member.id)
    try {
      setAddingMemberId(memberId)
      await calendarService.updateAttendance(entry.id, memberId, {
        status: "CONVOCADO",
      })
      await refreshAttendance()
      onAttendanceUpdated?.()
      setMemberSearch("")
      setMemberResults([])
    } catch (err) {
      console.error("Error al agregar miembro manualmente:", err)
    } finally {
      setAddingMemberId(null)
    }
  }

  const handleOpenNoteDialog = (record: CalendarAttendanceRecord) => {
    setNoteRecord(record)
    setNoteDraft(record.notes ?? "")
  }

  const handleSaveNote = async () => {
    if (!noteRecord || !canManage) return
    try {
      setSavingNote(true)
      await calendarService.updateAttendance(entry.id, noteRecord.member_id, {
        status: noteRecord.status,
        notes: noteDraft.trim() || null,
      })
      setNoteRecord(null)
      await refreshAttendance()
    } catch (err) {
      console.error("Error al guardar nota de asistencia:", err)
    } finally {
      setSavingNote(false)
    }
  }

  const handleOpenQrModal = async (record: CalendarAttendanceRecord) => {
    setQrTargetRecord(record)
    setQrModalOpen(true)
    setQrData(null)
    setQrError(null)
    setCopiedQr(false)

    try {
      setLoadingQr(true)
      const data = await calendarService.getAttendanceQr(entry.id, record.member_id)
      setQrData(data)
    } catch (err) {
      console.error("Error al obtener QR de asistencia:", err)
      setQrError("No se pudo cargar el código QR de este participante.")
    } finally {
      setLoadingQr(false)
    }
  }

  const handleCopyQr = async () => {
    if (!qrData?.qr_code) return
    try {
      await navigator.clipboard.writeText(qrData.qr_code)
      setCopiedQr(true)
      setTimeout(() => setCopiedQr(false), 2000)
    } catch {
      // Silenciar si el portapapeles no está disponible
    }
  }

  const handleScannerSuccess = useCallback(() => {
    void refreshAttendance()
    onAttendanceUpdated?.()
  }, [refreshAttendance, onAttendanceUpdated])

  return (
    <div className="space-y-4">
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "manual" | "scanner")}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="manual">Lista y Control Manual</TabsTrigger>
          <TabsTrigger value="scanner">Escáner QR</TabsTrigger>
        </TabsList>

        {/* ==================== PESTAÑA 1: LISTA Y CONTROL MANUAL ==================== */}
        <TabsContent value="manual" className="space-y-4 pt-2">
          {/* Resumen de contadores */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 py-1">
              <Users className="h-3.5 w-3.5" />
              Total: <span className="font-semibold">{summary.total}</span>
            </Badge>
            <Badge variant="outline" className={cn("py-1", ATTENDANCE_BADGE_CLASSES.ASISTIO)}>
              Asistió: <span className="font-semibold ml-1">{summary.ASISTIO}</span>
            </Badge>
            <Badge
              variant="outline"
              className={cn("py-1", ATTENDANCE_BADGE_CLASSES.CONFIRMADO)}
            >
              Confirmado: <span className="font-semibold ml-1">{summary.CONFIRMADO}</span>
            </Badge>
            <Badge
              variant="outline"
              className={cn("py-1", ATTENDANCE_BADGE_CLASSES.CONVOCADO)}
            >
              Convocado: <span className="font-semibold ml-1">{summary.CONVOCADO}</span>
            </Badge>
            <Badge variant="outline" className={cn("py-1", ATTENDANCE_BADGE_CLASSES.AUSENTE)}>
              Ausente: <span className="font-semibold ml-1">{summary.AUSENTE}</span>
            </Badge>
            <Badge
              variant="outline"
              className={cn("py-1", ATTENDANCE_BADGE_CLASSES.EXCUSADO)}
            >
              Excusado: <span className="font-semibold ml-1">{summary.EXCUSADO}</span>
            </Badge>
          </div>

          {/* Barra de acciones y búsqueda */}
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                placeholder="Buscar por nombre o cédula..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddMember((prev) => !prev)}
                  >
                    <UserPlus className="h-4 w-4 mr-1.5" />
                    Agregar miembro
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSyncConvocados()}
                    disabled={syncing || loading}
                  >
                    {syncing ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-1.5" />
                    )}
                    Sincronizar convocados
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Panel rápido para agregar un miembro extra manualmente */}
          {canManage && showAddMember && (
            <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
              <Label htmlFor="attendance-add-member" className="text-xs font-medium">
                Agregar miembro extra manualmente
              </Label>
              <div className="relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  id="attendance-add-member"
                  placeholder="Busca por nombre o número de documento (mín. 2 caracteres)..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="pl-8 bg-background"
                />
              </div>

              {memberSearch.trim().length >= 2 && (
                <div className="rounded-md border bg-background max-h-44 overflow-y-auto divide-y">
                  {searchingMembers ? (
                    <div className="flex items-center justify-center py-4 text-xs text-muted-foreground gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Buscando miembros...
                    </div>
                  ) : memberResults.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">
                      No se encontraron miembros.
                    </p>
                  ) : (
                    memberResults.map((member) => {
                      const mId = String(member.id)
                      const alreadyInList = existingMemberIds.has(mId)
                      const isAdding = addingMemberId === mId
                      return (
                        <div
                          key={mId}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {member.name} {member.last_name}
                            </p>
                            <p className="text-muted-foreground">
                              {member.dni_user ? `DNI: ${member.dni_user}` : "Sin DNI"} ·{" "}
                              {member.status}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={alreadyInList ? "ghost" : "secondary"}
                            disabled={alreadyInList || isAdding}
                            onClick={() => void handleAddManualMember(member)}
                            className="h-7 text-xs shrink-0"
                          >
                            {isAdding && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                            {alreadyInList ? "Ya convocado" : "Convocar"}
                          </Button>
                        </div>
                      )
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Lista / Tabla de asistencia */}
          {error ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="flex items-center justify-between gap-2">
                <span>{error}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void refreshAttendance()}
                >
                  Reintentar
                </Button>
              </AlertDescription>
            </Alert>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-xs">Cargando lista de convocados...</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 px-4 text-center space-y-2">
              <Users className="h-9 w-9 text-muted-foreground/50 mx-auto" />
              <p className="text-sm font-medium">
                {records.length === 0
                  ? "No hay convocados registrados aún"
                  : "No hay coincidencias con la búsqueda"}
              </p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                {records.length === 0
                  ? canManage
                    ? 'Usa "Sincronizar convocados" para generar la lista desde las reglas de audiencia o agrega un miembro manualmente.'
                    : "Aún no se han sincronizado participantes para esta reunión."
                  : "Prueba buscando con otro nombre o documento."}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border divide-y max-h-[360px] overflow-y-auto">
              {filteredRecords.map((record) => {
                const displayName = getMemberDisplayName(record)
                const dni = getMemberDni(record)
                const checkInText = formatDateTimeShort(record.check_in_time)
                const isUpdating = updatingMemberId === record.member_id

                return (
                  <div
                    key={record.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card hover:bg-muted/20 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm truncate">
                          {displayName}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[11px] px-1.5 py-0",
                            ATTENDANCE_BADGE_CLASSES[record.status]
                          )}
                        >
                          {ATTENDANCE_STATUS_LABELS[record.status]}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        {dni && <span>DNI: {dni}</span>}
                        {checkInText && <span>Ingreso: {checkInText}</span>}
                        {record.notes && (
                          <span className="italic truncate max-w-xs">
                            Nota: {record.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {canManage && (
                        <>
                          <Select
                            value={record.status}
                            disabled={isUpdating}
                            onValueChange={(val) =>
                              void handleStatusChange(
                                record,
                                val as CalendarAttendanceStatus
                              )
                            }
                          >
                            <SelectTrigger className="h-8 w-[140px] text-xs">
                              {isUpdating ? (
                                <span className="flex items-center gap-1.5">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Guardando...
                                </span>
                              ) : (
                                <SelectValue />
                              )}
                            </SelectTrigger>
                            <SelectContent>
                              {ATTENDANCE_STATUS_OPTIONS.map((st) => (
                                <SelectItem key={st} value={st} className="text-xs">
                                  {ATTENDANCE_STATUS_LABELS[st]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleOpenNoteDialog(record)}
                            title={record.notes ? "Editar nota" : "Agregar nota"}
                          >
                            <MessageSquare
                              className={cn(
                                "h-4 w-4",
                                record.notes && "text-primary"
                              )}
                            />
                          </Button>
                        </>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => void handleOpenQrModal(record)}
                      >
                        <QrCode className="h-3.5 w-3.5 mr-1.5" />
                        Ver QR
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* ==================== PESTAÑA 2: ESCÁNER QR ==================== */}
        <TabsContent value="scanner" className="pt-2">
          {!canManage ? (
            <Alert>
              <ShieldAlert className="h-4 w-4" />
              <AlertTitle>Sin permisos de registro</AlertTitle>
              <AlertDescription>
                No cuentas con permisos para escanear códigos QR o registrar asistencia en
                esta reunión interna.
              </AlertDescription>
            </Alert>
          ) : (
            <QRScanner
              checkInUrl={API_ENDPOINTS.CALENDAR.CHECK_IN(entry.id)}
              onCheckInSuccess={handleScannerSuccess}
            />
          )}
        </TabsContent>
      </Tabs>

      {/* Modal de nota */}
      <Dialog
        open={Boolean(noteRecord)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !savingNote) {
            setNoteRecord(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nota de asistencia</DialogTitle>
            <DialogDescription>
              {noteRecord ? getMemberDisplayName(noteRecord) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="attendance-note-input">Observación o excusa (opcional)</Label>
            <Textarea
              id="attendance-note-input"
              rows={3}
              placeholder="Ej: Avisó que llega 15 minutos tarde / Excusado por viaje..."
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              disabled={savingNote}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNoteRecord(null)}
              disabled={savingNote}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveNote()}
              disabled={savingNote}
            >
              {savingNote && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de QR del convocado */}
      <Dialog open={qrModalOpen} onOpenChange={setQrModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              Código QR de Asistencia
            </DialogTitle>
            <DialogDescription>
              {qrTargetRecord ? getMemberDisplayName(qrTargetRecord) : "Participante"}
              {qrTargetRecord && getMemberDni(qrTargetRecord)
                ? ` · DNI: ${getMemberDni(qrTargetRecord)}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center justify-center py-4 space-y-4">
            {loadingQr && (
              <div className="flex flex-col items-center justify-center py-10 space-y-3">
                <Loader2 className="h-9 w-9 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Generando código QR...</p>
              </div>
            )}

            {!loadingQr && qrError && (
              <Alert variant="destructive" className="w-full">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{qrError}</AlertDescription>
              </Alert>
            )}

            {!loadingQr && !qrError && qrData && (
              <>
                <div className="rounded-xl border bg-white p-4 shadow-sm">
                  <img
                    src={qrData.qr_data_url}
                    alt={`Código QR de ${
                      qrTargetRecord ? getMemberDisplayName(qrTargetRecord) : "asistente"
                    }`}
                    className="h-60 w-60 object-contain"
                  />
                </div>

                <div className="w-full flex items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2">
                  <code className="text-sm font-mono font-medium break-all select-all">
                    {qrData.qr_code}
                  </code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleCopyQr()}
                    title="Copiar código QR"
                    className="shrink-0 h-8 w-8"
                  >
                    {copiedQr ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setQrModalOpen(false)}
            >
              Cerrar
            </Button>
            {qrData?.qr_data_url && (
              <Button asChild>
                <a
                  href={qrData.qr_data_url}
                  download={
                    qrData.qr_code ? `qr-${qrData.qr_code}.png` : "reunion-qr.png"
                  }
                >
                  <Download className="h-4 w-4 mr-2" />
                  Descargar PNG
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
