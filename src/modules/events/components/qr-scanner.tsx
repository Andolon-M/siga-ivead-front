import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react"
import { AxiosError } from "axios"
import { Html5Qrcode } from "html5-qrcode"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { axiosInstance, type ApiResponse } from "@/shared/api/axios.config"
import { API_ENDPOINTS } from "@/shared/api/enpoints"
import {
  AlertTriangle,
  Camera,
  CheckCircle,
  Keyboard,
  Loader2,
  VideoOff,
  XCircle,
} from "lucide-react"

interface CheckInAttendeeData {
  id?: string | number
  status?: string
  qrCode?: string | null
  qr_code?: string | null
  member?: {
    id?: string | number
    name?: string
    last_name?: string | null
    dni?: string | null
    dni_user?: string | null
    cell?: string | null
  } | null
}

interface CheckInRecordData {
  id?: string | number
  status?: string
  check_in_time?: string | null
  checkInTime?: string | null
}

interface CheckInResponseData {
  attendee?: CheckInAttendeeData | null
  check_in?: CheckInRecordData | null
  check_in_time?: string | null
}

interface ScanFeedback {
  type: "success" | "already_checked_in" | "error"
  message: string
  qrCode: string
  attendee?: CheckInAttendeeData | null
  checkInTime?: string | null
}

export interface QRScannerProps {
  eventId?: string | number
  sessionId?: string | number
  checkInUrl?: string
  onCheckInSuccess?: () => void
}

function formatCheckInTime(value?: string | null): string {
  if (!value) return "N/A"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("es-CO", {
    dateStyle: "short",
    timeStyle: "medium",
  })
}

export function QRScanner({
  eventId,
  sessionId,
  checkInUrl,
  onCheckInSuccess,
}: QRScannerProps) {
  const rawId = useId()
  const readerElementId = `qr-reader-${rawId.replace(/:/g, "")}`
  const targetCheckInUrl =
    checkInUrl ||
    (eventId !== undefined && sessionId !== undefined
      ? API_ENDPOINTS.EVENTS.SESSION_CHECK_IN(eventId, sessionId)
      : "")

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const isProcessingRef = useRef(false)

  const [isScanning, setIsScanning] = useState(false)
  const [isStartingCamera, setIsStartingCamera] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manualCode, setManualCode] = useState("")
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null)

  const stopAndClearScanner = useCallback(async () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    if (!scanner) return

    try {
      if (scanner.isScanning) {
        await scanner.stop()
      }
    } catch {
      // Ignorar errores al detener si ya estaba detenido
    }

    try {
      scanner.clear()
    } catch {
      // Ignorar errores al limpiar el contenedor DOM
    }
  }, [])

  const submitCheckIn = useCallback(
    async (rawCode: string) => {
      const qrCode = rawCode.trim()
      if (!qrCode || !targetCheckInUrl || isProcessingRef.current) return

      isProcessingRef.current = true
      setIsValidating(true)
      setCameraError(null)

      await stopAndClearScanner()
      setIsScanning(false)

      try {
        const response = await axiosInstance.post<ApiResponse<CheckInResponseData>>(
          targetCheckInUrl,
          { qr_code: qrCode }
        )

        const payload = response.data?.data
        const checkInTime =
          payload?.check_in?.check_in_time ??
          payload?.check_in?.checkInTime ??
          payload?.check_in_time ??
          new Date().toISOString()

        setFeedback({
          type: "success",
          message: response.data?.message || "Asistencia registrada exitosamente",
          qrCode,
          attendee: payload?.attendee ?? null,
          checkInTime,
        })
        setManualCode("")
        onCheckInSuccess?.()
      } catch (err) {
        const axiosErr = err as AxiosError<ApiResponse<CheckInResponseData | null>>
        const status = axiosErr.response?.status
        const backendMessage = axiosErr.response?.data?.message
        const payload = axiosErr.response?.data?.data

        if (status === 409) {
          const previousTime =
            payload?.check_in?.check_in_time ??
            payload?.check_in?.checkInTime ??
            payload?.check_in_time ??
            null

          setFeedback({
            type: "already_checked_in",
            message:
              backendMessage ||
              (checkInUrl
                ? "El asistente ya registró asistencia en esta actividad"
                : "El asistente ya registró asistencia en esta sesión"),
            qrCode,
            attendee: payload?.attendee ?? null,
            checkInTime: previousTime,
          })
        } else {
          setFeedback({
            type: "error",
            message:
              backendMessage ||
              (checkInUrl
                ? "Código QR inválido o no se pudo registrar la asistencia en esta actividad"
                : "Código QR inválido o no se pudo registrar la asistencia en esta sesión"),
            qrCode,
          })
        }
      } finally {
        setIsValidating(false)
        isProcessingRef.current = false
      }
    },
    [targetCheckInUrl, checkInUrl, onCheckInSuccess, stopAndClearScanner]
  )

  // Reiniciar estado si cambia el evento, la sesión o el endpoint de check-in
  useEffect(() => {
    void stopAndClearScanner()
    setIsScanning(false)
    setFeedback(null)
    setCameraError(null)
    setManualCode("")
    isProcessingRef.current = false
  }, [eventId, sessionId, checkInUrl, stopAndClearScanner])

  // Ciclo de vida de la cámara real con Html5Qrcode
  useEffect(() => {
    if (!isScanning) return

    let cancelled = false
    const scanner = new Html5Qrcode(readerElementId)
    scannerRef.current = scanner

    const startCamera = async () => {
      setIsStartingCamera(true)
      setCameraError(null)

      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            if (cancelled || isProcessingRef.current) return
            void submitCheckIn(decodedText)
          },
          () => {
            // Errores de lectura frame-a-frame son esperados mientras se enfoca un QR
          }
        )

        if (cancelled) {
          await stopAndClearScanner()
        }
      } catch (err) {
        if (!cancelled) {
          const errMessage =
            err instanceof Error
              ? err.message
              : "No se pudo acceder a la cámara del dispositivo."
          setCameraError(
            `No fue posible iniciar la cámara (${errMessage}). Puedes usar el ingreso manual de código QR.`
          )
          await stopAndClearScanner()
          setIsScanning(false)
        }
      } finally {
        if (!cancelled) {
          setIsStartingCamera(false)
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      void (async () => {
        try {
          if (scanner.isScanning) {
            await scanner.stop()
          }
        } catch {
          // Ignorar si ya fue detenido
        }
        try {
          scanner.clear()
        } catch {
          // Ignorar si ya fue limpiado
        }
        if (scannerRef.current === scanner) {
          scannerRef.current = null
        }
      })()
    }
  }, [isScanning, readerElementId, submitCheckIn, stopAndClearScanner])

  const handleStartScan = () => {
    setFeedback(null)
    setCameraError(null)
    setIsScanning(true)
  }

  const handleStopScan = async () => {
    await stopAndClearScanner()
    setIsScanning(false)
  }

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!manualCode.trim() || isValidating) return
    void submitCheckIn(manualCode)
  }

  const handleScanNext = () => {
    setFeedback(null)
    setCameraError(null)
    setManualCode("")
    setIsScanning(true)
  }

  const handleResetWithoutCamera = () => {
    setFeedback(null)
    setCameraError(null)
    setManualCode("")
    setIsScanning(false)
  }

  return (
    <div className="space-y-6">
      {cameraError && (
        <Alert variant="destructive">
          <VideoOff className="h-4 w-4" />
          <AlertDescription>{cameraError}</AlertDescription>
        </Alert>
      )}

      {isValidating && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 space-y-3">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium">Validando código QR y registrando asistencia...</p>
          </CardContent>
        </Card>
      )}

      {!isValidating && !isScanning && !feedback && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 px-4 space-y-4">
          <Camera className="h-14 w-14 text-muted-foreground" />
          <div className="text-center space-y-1">
            <h3 className="font-semibold">Escanear Código QR</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Activa la cámara trasera para escanear el código QR del asistente o ingrésalo
              manualmente debajo.
            </p>
          </div>
          <Button onClick={handleStartScan} size="lg">
            <Camera className="h-4 w-4 mr-2" />
            Activar Cámara
          </Button>
        </div>
      )}

      {!isValidating && isScanning && (
        <div className="space-y-4">
          <div className="relative rounded-lg border bg-black/95 overflow-hidden min-h-[280px] flex items-center justify-center">
            <div id={readerElementId} className="w-full" />
            {isStartingCamera && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 text-white gap-2">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="text-sm">Iniciando cámara...</p>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleStopScan()}
            className="w-full"
          >
            Detener Cámara
          </Button>
        </div>
      )}

      {!isValidating && feedback && (
        <div className="space-y-4">
          <Card
            className={
              feedback.type === "success"
                ? "border-green-500 bg-green-50/50 dark:bg-green-950/20"
                : feedback.type === "already_checked_in"
                  ? "border-amber-500 bg-amber-50/50 dark:bg-amber-950/20"
                  : "border-red-500 bg-red-50/50 dark:bg-red-950/20"
            }
          >
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                {feedback.type === "success" && (
                  <CheckCircle className="h-11 w-11 text-green-600 shrink-0" />
                )}
                {feedback.type === "already_checked_in" && (
                  <AlertTriangle className="h-11 w-11 text-amber-500 shrink-0" />
                )}
                {feedback.type === "error" && (
                  <XCircle className="h-11 w-11 text-red-600 shrink-0" />
                )}

                <div className="flex-1 space-y-2 min-w-0">
                  <h3 className="font-semibold text-lg">
                    {feedback.type === "success"
                      ? "Asistencia Registrada"
                      : feedback.type === "already_checked_in"
                        ? "Ya registrado anteriormente"
                        : "Error de Validación"}
                  </h3>

                  <p className="text-sm text-muted-foreground">{feedback.message}</p>

                  <div className="space-y-1 text-sm pt-1">
                    {feedback.attendee?.member?.name && (
                      <p>
                        <span className="text-muted-foreground">Nombre:</span>{" "}
                        <span className="font-medium">
                          {feedback.attendee.member.name}
                          {feedback.attendee.member.last_name
                            ? ` ${feedback.attendee.member.last_name}`
                            : ""}
                        </span>
                      </p>
                    )}
                    {(feedback.attendee?.member?.dni || feedback.attendee?.member?.dni_user) && (
                      <p>
                        <span className="text-muted-foreground">DNI:</span>{" "}
                        {feedback.attendee.member.dni || feedback.attendee.member.dni_user}
                      </p>
                    )}
                    <p>
                      <span className="text-muted-foreground">Código QR:</span>{" "}
                      <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">
                        {feedback.attendee?.qrCode || feedback.attendee?.qr_code || feedback.qrCode}
                      </code>
                    </p>
                    {feedback.checkInTime && (
                      <p>
                        <span className="text-muted-foreground">
                          {feedback.type === "already_checked_in"
                            ? "Hora de ingreso previa:"
                            : "Hora de ingreso:"}
                        </span>{" "}
                        {formatCheckInTime(feedback.checkInTime)}
                      </p>
                    )}
                    {feedback.attendee?.status && (
                      <p className="flex items-center gap-2">
                        <span className="text-muted-foreground">Estado:</span>
                        <Badge
                          variant={feedback.type === "success" ? "default" : "secondary"}
                        >
                          {feedback.attendee.status}
                        </Badge>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={handleScanNext} className="flex-1">
              <Camera className="h-4 w-4 mr-2" />
              Escanear Siguiente
            </Button>
            <Button variant="outline" onClick={handleResetWithoutCamera} className="sm:w-auto">
              Ingreso Manual
            </Button>
          </div>
        </div>
      )}

      {/* Formulario de respaldo para ingreso manual de código QR */}
      <form
        onSubmit={handleManualSubmit}
        className="rounded-lg border bg-muted/30 p-4 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-muted-foreground" />
          <Label htmlFor={`${readerElementId}-manual`} className="font-medium">
            Ingreso manual de código QR
          </Label>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            id={`${readerElementId}-manual`}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={checkInUrl ? "Ej: CAL-1-25-A1B2C3D4" : "Ej: EVT-1-25-A1B2C3D4"}
            disabled={isValidating}
            autoComplete="off"
            className="font-mono"
          />
          <Button
            type="submit"
            disabled={isValidating || !manualCode.trim()}
            className="sm:w-auto shrink-0"
          >
            {isValidating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Validando...
              </>
            ) : (
              "Validar"
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Usa esta opción si el dispositivo no tiene cámara disponible o prefieres digitar el código
          del asistente.
        </p>
      </form>
    </div>
  )
}
