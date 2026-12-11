import { useCallback, useEffect, useState } from "react"
import { AxiosError } from "axios"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Button } from "@/shared/components/ui/button"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { axiosInstance, type ApiResponse } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import { AlertTriangle, Check, Copy, Download, Loader2, QrCode, RefreshCw } from "lucide-react"
import type { Attendee } from "../types"

interface AttendeeQrPayload {
  qr_code: string
  qr_data_url: string
  attendee_id: string | number
  member_name: string
}

export interface AttendeeQrDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eventId: string | number
  attendee: Attendee | null
}

export function AttendeeQrDialog({
  open,
  onOpenChange,
  eventId,
  attendee,
}: AttendeeQrDialogProps) {
  const [qrData, setQrData] = useState<AttendeeQrPayload | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const attendeeId = attendee?.id ?? null

  const fetchQr = useCallback(async () => {
    if (!attendeeId) return

    setIsLoading(true)
    setError(null)
    setQrData(null)

    try {
      const response = await axiosInstance.get<ApiResponse<AttendeeQrPayload>>(
        API_ENDPOINTS.EVENTS.ATTENDEE_QR(eventId, attendeeId)
      )
      setQrData(response.data.data)
    } catch (err) {
      const axiosErr = err as AxiosError<ApiResponse<null>>
      setError(
        axiosErr.response?.data?.message ||
          "No se pudo cargar el código QR del asistente. Intenta nuevamente."
      )
    } finally {
      setIsLoading(false)
    }
  }, [eventId, attendeeId])

  useEffect(() => {
    if (!open || !attendeeId) {
      setQrData(null)
      setError(null)
      setCopied(false)
      return
    }

    let isActive = true

    const load = async () => {
      setIsLoading(true)
      setError(null)
      setQrData(null)

      try {
        const response = await axiosInstance.get<ApiResponse<AttendeeQrPayload>>(
          API_ENDPOINTS.EVENTS.ATTENDEE_QR(eventId, attendeeId)
        )
        if (isActive) {
          setQrData(response.data.data)
        }
      } catch (err) {
        if (isActive) {
          const axiosErr = err as AxiosError<ApiResponse<null>>
          setError(
            axiosErr.response?.data?.message ||
              "No se pudo cargar el código QR del asistente. Intenta nuevamente."
          )
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void load()

    return () => {
      isActive = false
    }
  }, [open, eventId, attendeeId])

  const handleCopyCode = async () => {
    if (!qrData?.qr_code) return
    try {
      await navigator.clipboard.writeText(qrData.qr_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Silenciar si el navegador bloquea el portapapeles
    }
  }

  const displayName = qrData?.member_name || attendee?.member?.name || "Asistente"
  const downloadFileName = qrData?.qr_code ? `qr-${qrData.qr_code}.png` : "asistente-qr.png"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Código QR del Asistente
          </DialogTitle>
          <DialogDescription>
            {displayName}
            {attendee?.member?.dni ? ` · DNI: ${attendee.member.dni}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center justify-center py-4 space-y-4">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-12 space-y-3">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Generando código QR...</p>
            </div>
          )}

          {!isLoading && error && (
            <div className="w-full space-y-3">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
              <Button variant="outline" onClick={() => void fetchQr()} className="w-full">
                <RefreshCw className="h-4 w-4 mr-2" />
                Reintentar
              </Button>
            </div>
          )}

          {!isLoading && !error && qrData && (
            <>
              <div className="rounded-xl border bg-white p-4 shadow-sm">
                <img
                  src={qrData.qr_data_url}
                  alt={`Código QR de ${displayName}`}
                  className="h-64 w-64 object-contain"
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
                  onClick={() => void handleCopyCode()}
                  title="Copiar código QR"
                  className="shrink-0 h-8 w-8"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <p className="text-xs text-center text-muted-foreground">
                Presenta este código QR en el ingreso de cada sesión del evento para registrar la
                asistencia.
              </p>
            </>
          )}
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {qrData && (
            <Button asChild>
              <a href={qrData.qr_data_url} download={downloadFileName}>
                <Download className="h-4 w-4 mr-2" />
                Descargar QR
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
