import { useState, useEffect, useMemo, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { Badge } from "@/shared/components/ui/badge"
import {
  Search,
  CheckCircle,
  Users,
  Loader2,
  Upload,
  X,
  FileText,
} from "lucide-react"
import { membersService } from "@/modules/members/services/members.service"
import type { Member as FullMember, PaginatedResponse } from "@/modules/members/types"
import type { Event, PaymentStatus, RegisterAttendeeData } from "../types"

const MAX_RECEIPT_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_RECEIPT_TYPES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"]

export interface RegisterAttendeeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: Event
  existingMemberIds?: Array<string | number>
  onSubmit: (data: RegisterAttendeeData) => Promise<void>
}

export function RegisterAttendeeDialog({
  open,
  onOpenChange,
  event,
  existingMemberIds = [],
  onSubmit,
}: RegisterAttendeeDialogProps) {
  const hasPrice = Boolean(event.hasPrice ?? event.has_price)
  const eventPrice = Number(event.price ?? 0)

  const [searchQuery, setSearchQuery] = useState("")
  const [members, setMembers] = useState<FullMember[]>([])
  const [searching, setSearching] = useState(false)
  const [selectedMember, setSelectedMember] = useState<FullMember | null>(null)

  const [paidStatus, setPaidStatus] = useState<PaymentStatus>("PENDIENTE")
  const [amountPaid, setAmountPaid] = useState<string>("0")
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [notes, setNotes] = useState("")
  const [fileError, setFileError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const existingIdsSet = useMemo(
    () => new Set(existingMemberIds.map((id) => String(id))),
    [existingMemberIds]
  )

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setSearchQuery("")
      setSelectedMember(null)
      setPaidStatus("PENDIENTE")
      setAmountPaid("0")
      setReceiptFile(null)
      setNotes("")
      setFileError(null)
      setFormError(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }, [open])

  // Debounced member search when dialog is open
  useEffect(() => {
    if (!open) return

    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        setSearching(true)
        const result = await membersService.getMembers({
          search: searchQuery.trim() || undefined,
          page: 1,
          pageSize: 20,
        })

        if (cancelled) return

        const list: FullMember[] = Array.isArray((result as PaginatedResponse<FullMember>)?.data)
          ? (result as PaginatedResponse<FullMember>).data
          : result && "id" in result
            ? [result as FullMember]
            : []

        setMembers(list)
      } catch (err) {
        console.error("Error buscando miembros:", err)
        if (!cancelled) {
          setMembers([])
        }
      } finally {
        if (!cancelled) {
          setSearching(false)
        }
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, searchQuery])

  const availableMembers = useMemo(
    () => members.filter((m) => !existingIdsSet.has(String(m.id))),
    [members, existingIdsSet]
  )

  const handlePaidStatusChange = (value: PaymentStatus) => {
    setPaidStatus(value)
    setFormError(null)
    if (value === "COMPLETO") {
      setAmountPaid(eventPrice > 0 ? String(eventPrice) : "0")
    } else if (value === "PENDIENTE" || value === "EXONERADO") {
      setAmountPaid("0")
    } else if (value === "PARCIAL") {
      setAmountPaid("")
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null)
    const file = e.target.files?.[0]
    if (!file) {
      setReceiptFile(null)
      return
    }

    if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
      setFileError("Formato no permitido. Usa JPG, PNG o PDF.")
      setReceiptFile(null)
      e.target.value = ""
      return
    }

    if (file.size > MAX_RECEIPT_SIZE) {
      setFileError("El archivo supera el límite de 5MB.")
      setReceiptFile(null)
      e.target.value = ""
      return
    }

    setReceiptFile(file)
  }

  const handleRemoveFile = () => {
    setReceiptFile(null)
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const getFullName = (member: FullMember) =>
    [member.name, member.last_name].filter(Boolean).join(" ").trim() || "Sin nombre"

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!selectedMember) {
      setFormError("Debes seleccionar un miembro para registrar.")
      return
    }

    const numericAmount = amountPaid.trim() === "" ? 0 : Number(amountPaid)

    if (hasPrice) {
      if (isNaN(numericAmount) || numericAmount < 0) {
        setFormError("Ingresa un monto válido mayor o igual a 0.")
        return
      }
      if (paidStatus === "PARCIAL" && numericAmount <= 0) {
        setFormError("Para un pago parcial, el monto debe ser mayor a 0.")
        return
      }
    }

    const payload: RegisterAttendeeData = {
      memberId: selectedMember.id,
      ...(hasPrice
        ? {
            paidStatus,
            amountPaid:
              paidStatus === "PENDIENTE" || paidStatus === "EXONERADO" ? 0 : numericAmount,
            receiptFile: receiptFile || undefined,
          }
        : {}),
      notes: notes.trim() || undefined,
    }

    try {
      setSubmitting(true)
      await onSubmit(payload)
      onOpenChange(false)
    } catch {
      // Error ya manejado por interceptor/hook
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar Asistente</DialogTitle>
          <DialogDescription>
            Busca y selecciona un miembro para inscribirlo en{" "}
            <span className="font-medium text-foreground">{event.title}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Buscador de miembros */}
          <div className="space-y-2">
            <Label htmlFor="search-member">Buscar Miembro</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="search-member"
                placeholder="Buscar por nombre, apellido o documento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Miembro seleccionado */}
          {selectedMember && (
            <div className="flex items-center justify-between p-3 rounded-lg border bg-primary/5 border-primary/30">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-primary shrink-0" />
                <div>
                  <p className="font-medium text-sm">{getFullName(selectedMember)}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedMember.dni_user || "Sin DNI"}
                    {selectedMember.cell ? ` • ${selectedMember.cell}` : ""}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedMember(null)}
              >
                Cambiar
              </Button>
            </div>
          )}

          {/* Lista de resultados */}
          {!selectedMember && (
            <div className="border rounded-lg max-h-60 overflow-y-auto">
              {searching ? (
                <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">Buscando miembros...</span>
                </div>
              ) : availableMembers.length > 0 ? (
                availableMembers.map((member) => (
                  <div
                    key={member.id}
                    className="p-3 hover:bg-accent cursor-pointer border-b last:border-b-0 transition-colors"
                    onClick={() => {
                      setSelectedMember(member)
                      setFormError(null)
                    }}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div>
                        <p className="font-medium text-sm">{getFullName(member)}</p>
                        <p className="text-xs text-muted-foreground">
                          {member.dni_user || "Sin documento"}
                          {member.cell ? ` • ${member.cell}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {member.status}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-muted-foreground">
                  <Users className="h-10 w-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">
                    {searchQuery.trim()
                      ? "No se encontraron miembros disponibles con esa búsqueda."
                      : "No hay miembros disponibles para inscribir."}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Información de pago si el evento tiene costo */}
          {hasPrice && selectedMember && (
            <div className="space-y-4 border-t pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Información de Pago</h3>
                <Badge variant="secondary">
                  Costo del evento: ${eventPrice.toLocaleString("es-CO")}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="paid-status">Estado de Pago</Label>
                  <Select
                    value={paidStatus}
                    onValueChange={(value) => handlePaidStatusChange(value as PaymentStatus)}
                  >
                    <SelectTrigger id="paid-status">
                      <SelectValue placeholder="Selecciona estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDIENTE">PENDIENTE</SelectItem>
                      <SelectItem value="PARCIAL">PARCIAL (Abono)</SelectItem>
                      <SelectItem value="COMPLETO">COMPLETO</SelectItem>
                      <SelectItem value="EXONERADO">EXONERADO</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amount-paid">Monto Pagado</Label>
                  <Input
                    id="amount-paid"
                    type="number"
                    min={0}
                    step="any"
                    placeholder="0"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    disabled={paidStatus === "PENDIENTE" || paidStatus === "EXONERADO"}
                  />
                </div>
              </div>

              {/* Comprobante opcional */}
              <div className="space-y-2">
                <Label htmlFor="attendee-receipt">Comprobante de Pago (Opcional)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    ref={fileInputRef}
                    id="attendee-receipt"
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                  {receiptFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleRemoveFile}
                      title="Quitar archivo"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                {receiptFile ? (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5" />
                    {receiptFile.name} ({(receiptFile.size / 1024).toFixed(1)} KB)
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Upload className="h-3.5 w-3.5" />
                    JPG, PNG o PDF (máximo 5MB)
                  </p>
                )}
                {fileError && <p className="text-xs text-destructive">{fileError}</p>}
              </div>
            </div>
          )}

          {/* Notas */}
          {selectedMember && (
            <div className="space-y-2">
              <Label htmlFor="attendee-notes">Notas (Opcional)</Label>
              <Textarea
                id="attendee-notes"
                placeholder="Observaciones sobre la inscripción o el pago..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={1000}
              />
            </div>
          )}

          {formError && <p className="text-sm text-destructive">{formError}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!selectedMember || submitting}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Registrar Asistente
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
