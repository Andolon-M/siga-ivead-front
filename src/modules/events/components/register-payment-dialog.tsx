import { useState, useEffect, useRef } from "react"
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
import { Loader2, Upload, X, FileText, DollarSign } from "lucide-react"
import type { Attendee, Event } from "../types"
import type { RegisterPaymentPayload } from "../services/event-attendance.service"

const MAX_RECEIPT_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_RECEIPT_TYPES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"]

export type PaymentDialogType = "COMPLETO" | "PARCIAL" | "EXONERADO"

export interface RegisterPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  event: Event
  attendee: Attendee | null
  defaultType?: PaymentDialogType
  onSubmit: (attendanceId: string | number, data: RegisterPaymentPayload) => Promise<void>
}

export function RegisterPaymentDialog({
  open,
  onOpenChange,
  event,
  attendee,
  defaultType = "COMPLETO",
  onSubmit,
}: RegisterPaymentDialogProps) {
  const eventPrice = Number(event.price ?? 0)
  const currentPaid = Number(attendee?.amountPaid ?? attendee?.amount_paid ?? 0)
  const remaining = Math.max(eventPrice - currentPaid, 0)

  const [paymentType, setPaymentType] = useState<PaymentDialogType>(defaultType)
  const [amount, setAmount] = useState<string>("")
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [notes, setNotes] = useState("")
  const [fileError, setFileError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open && attendee) {
      setPaymentType(defaultType)
      if (defaultType === "COMPLETO") {
        setAmount(remaining > 0 ? String(remaining) : String(eventPrice))
      } else if (defaultType === "EXONERADO") {
        setAmount("0")
      } else {
        setAmount("")
      }
      setReceiptFile(null)
      setNotes("")
      setFileError(null)
      setFormError(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }, [open, attendee, defaultType, remaining, eventPrice])

  const handleTypeChange = (value: PaymentDialogType) => {
    setPaymentType(value)
    setFormError(null)
    if (value === "COMPLETO") {
      setAmount(remaining > 0 ? String(remaining) : String(eventPrice))
    } else if (value === "EXONERADO") {
      setAmount("0")
    } else {
      setAmount("")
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
      setFileError("El archivo supera el límite máximo de 5MB.")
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!attendee) return
    setFormError(null)

    const numericAmount = paymentType === "EXONERADO" ? 0 : Number(amount)

    if (paymentType !== "EXONERADO") {
      if (isNaN(numericAmount) || numericAmount <= 0) {
        setFormError("El monto del pago debe ser mayor a 0.")
        return
      }
    }

    try {
      setSubmitting(true)
      await onSubmit(attendee.id, {
        type: paymentType,
        amount: numericAmount,
        receiptFile,
        notes: notes.trim() || undefined,
      })
      onOpenChange(false)
    } catch {
      // Error ya manejado por interceptor/hook
    } finally {
      setSubmitting(false)
    }
  }

  if (!attendee) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Registrar Pago
          </DialogTitle>
          <DialogDescription>
            Registra un pago, abono o exoneración para{" "}
            <span className="font-medium text-foreground">{attendee.member.name}</span>.
          </DialogDescription>
        </DialogHeader>

        {/* Resumen del saldo */}
        <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-muted/60 border text-center">
          <div>
            <p className="text-xs text-muted-foreground">Costo Evento</p>
            <p className="font-semibold text-sm">${eventPrice.toLocaleString("es-CO")}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Pagado</p>
            <p className="font-semibold text-sm text-primary">
              ${currentPaid.toLocaleString("es-CO")}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Faltante</p>
            <p className="font-semibold text-sm text-destructive">
              ${remaining.toLocaleString("es-CO")}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="payment-type">Tipo de Registro</Label>
            <Select
              value={paymentType}
              onValueChange={(value) => handleTypeChange(value as PaymentDialogType)}
            >
              <SelectTrigger id="payment-type">
                <SelectValue placeholder="Selecciona tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="COMPLETO">Pago Completo</SelectItem>
                <SelectItem value="PARCIAL">Abono / Pago Parcial</SelectItem>
                <SelectItem value="EXONERADO">Exonerado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {paymentType !== "EXONERADO" ? (
            <div className="space-y-2">
              <Label htmlFor="payment-amount">Monto a Registrar</Label>
              <Input
                id="payment-amount"
                type="number"
                min={0.01}
                step="any"
                placeholder={
                  remaining > 0
                    ? `Ej: ${remaining.toLocaleString("es-CO")}`
                    : "Ingresa el monto"
                }
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              {paymentType === "PARCIAL" && remaining > 0 && (
                <p className="text-xs text-muted-foreground">
                  Saldo pendiente actual: ${remaining.toLocaleString("es-CO")}
                </p>
              )}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-muted text-xs text-muted-foreground">
              El asistente será marcado como <strong>EXONERADO</strong> y su inscripción pasará a
              estado <strong>CONFIRMADO</strong> sin requerir pago adicional.
            </div>
          )}

          {/* Comprobante opcional */}
          <div className="space-y-2">
            <Label htmlFor="payment-receipt">Comprobante (Opcional)</Label>
            <div className="flex items-center gap-2">
              <Input
                ref={fileInputRef}
                id="payment-receipt"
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

          {/* Notas */}
          <div className="space-y-2">
            <Label htmlFor="payment-notes">Notas (Opcional)</Label>
            <Textarea
              id="payment-notes"
              placeholder="Ej: Transferencia Nequi, pago en efectivo, motivo de exoneración..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={1000}
            />
          </div>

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
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {paymentType === "EXONERADO" ? "Confirmar Exoneración" : "Guardar Pago"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
