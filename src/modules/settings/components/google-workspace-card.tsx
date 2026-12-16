import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Unplug,
  Video,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { API_ENDPOINTS, axiosInstance, type ApiResponse } from "@/shared/api"
import { Alert, AlertDescription } from "@/shared/components/ui/alert"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"

interface GoogleWorkspaceStatus {
  configured: boolean
  connected: boolean
  callback_url: string
  account_email: string | null
  default_cohost_emails: string[]
  default_access_type: "TRUSTED" | "OPEN"
  updated_at: string | null
}

interface GoogleWorkspaceCardProps {
  canManage: boolean
}

export function GoogleWorkspaceCard({ canManage }: GoogleWorkspaceCardProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [status, setStatus] = useState<GoogleWorkspaceStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

  const [cohostEmails, setCohostEmails] = useState<string[]>([])
  const [newEmail, setNewEmail] = useState("")
  const [accessType, setAccessType] = useState<"TRUSTED" | "OPEN">("TRUSTED")

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axiosInstance.get<ApiResponse<GoogleWorkspaceStatus>>(
        API_ENDPOINTS.SETTINGS.GOOGLE_STATUS
      )
      const data = res.data?.data
      if (data) {
        setStatus(data)
        setCohostEmails(data.default_cohost_emails ?? [])
        setAccessType(data.default_access_type === "OPEN" ? "OPEN" : "TRUSTED")
      }
    } catch (err) {
      console.error("Error al consultar estado de Google Workspace:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    const connected = searchParams.get("google_connected")
    const err = searchParams.get("google_error")
    if (connected === "1") {
      toast.success("Cuenta de Google Workspace conectada correctamente")
      const next = new URLSearchParams(searchParams)
      next.delete("google_connected")
      setSearchParams(next, { replace: true })
      void loadStatus()
    } else if (err) {
      toast.error(`Error al conectar Google Workspace: ${err}`)
      const next = new URLSearchParams(searchParams)
      next.delete("google_error")
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams, loadStatus])

  const handleConnect = async () => {
    try {
      setConnecting(true)
      const res = await axiosInstance.get<ApiResponse<{ auth_url: string }>>(
        API_ENDPOINTS.SETTINGS.GOOGLE_AUTH_URL
      )
      const authUrl = res.data?.data?.auth_url
      if (authUrl) {
        window.location.href = authUrl
      } else {
        toast.error("No se pudo obtener la URL de autorización de Google")
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudo iniciar la conexión con Google"
      )
    } finally {
      setConnecting(false)
    }
  }

  const handleAddCohost = () => {
    const clean = newEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      toast.error("Ingresa un correo electrónico válido")
      return
    }
    if (!cohostEmails.includes(clean)) {
      setCohostEmails((prev) => [...prev, clean])
    }
    setNewEmail("")
  }

  const handleSavePreferences = async () => {
    try {
      setSaving(true)
      const res = await axiosInstance.put<ApiResponse<GoogleWorkspaceStatus>>(
        API_ENDPOINTS.SETTINGS.GOOGLE_PREFERENCES,
        {
          default_cohost_emails: cohostEmails,
          default_access_type: accessType,
        }
      )
      if (res.data?.data) {
        setStatus(res.data.data)
      }
      toast.success("Preferencias de Google Meet guardadas")
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudieron guardar las preferencias"
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDisconnect = async () => {
    try {
      setDisconnecting(true)
      const res = await axiosInstance.delete<ApiResponse<GoogleWorkspaceStatus>>(
        API_ENDPOINTS.SETTINGS.GOOGLE_DISCONNECT
      )
      if (res.data?.data) {
        setStatus(res.data.data)
      }
      toast.success("Integración con Google Workspace desconectada")
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "No se pudo desconectar Google Workspace"
      )
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-xl flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              Google Workspace y Google Meet
            </CardTitle>
            <CardDescription>
              Conecta la cuenta institucional para generar enlaces de Google Meet automáticamente en reuniones y cultos virtuales.
            </CardDescription>
          </div>
          {status?.connected ? (
            <Badge
              variant="outline"
              className="gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 self-start sm:self-center"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Conectado ({status.account_email})
            </Badge>
          ) : (
            <Badge variant="secondary" className="self-start sm:self-center">
              Sin conectar
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Consultando estado de Google Workspace...
          </div>
        ) : !status?.configured ? (
          <Alert>
            <AlertDescription className="text-xs">
              Faltan las variables <code>GOOGLE_CLIENT_ID</code> y{" "}
              <code>GOOGLE_CLIENT_SECRET</code> en el backend para habilitar la integración.
            </AlertDescription>
          </Alert>
        ) : !status.connected ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border bg-muted/20 p-4">
            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="text-sm font-medium text-foreground">
                Conectar cuenta institucional de Google Workspace
              </p>
              <p>
                Asegúrate de tener registrada la URI de callback en Google Cloud:{" "}
                <code className="bg-muted px-1.5 py-0.5 rounded">{status.callback_url}</code>
              </p>
            </div>
            {canManage && (
              <Button
                type="button"
                onClick={() => void handleConnect()}
                disabled={connecting}
                className="shrink-0 gap-2"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                Conectar con Google
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium">
                  Correos co-anfitriones por defecto (ej. pastor, líderes)
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="pastor@ivead.org"
                    disabled={!canManage || saving}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleAddCohost()
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={!canManage || saving || !newEmail.trim()}
                    onClick={handleAddCohost}
                    title="Agregar correo co-anfitrión"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {cohostEmails.length === 0 ? (
                    <span className="text-[11px] text-muted-foreground">
                      Sin correos adicionales configurados.
                    </span>
                  ) : (
                    cohostEmails.map((email) => (
                      <Badge key={email} variant="secondary" className="gap-1 text-xs font-normal">
                        {email}
                        {canManage && (
                          <button
                            type="button"
                            onClick={() =>
                              setCohostEmails((prev) => prev.filter((e) => e !== email))
                            }
                            className="hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium">
                  Tipo de acceso predeterminado para salas Meet
                </Label>
                <Select
                  value={accessType}
                  onValueChange={(v) => setAccessType(v as "TRUSTED" | "OPEN")}
                  disabled={!canManage || saving}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TRUSTED">
                      De confianza (organización entra directo, externos piden acceso)
                    </SelectItem>
                    <SelectItem value="OPEN">
                      Abierto (cualquier persona con el enlace entra directo)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive gap-1.5"
                  disabled={disconnecting || saving}
                  onClick={() => void handleDisconnect()}
                >
                  {disconnecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Unplug className="h-3.5 w-3.5" />
                  )}
                  Desconectar cuenta
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={() => void handleSavePreferences()}
                  className="gap-1.5"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Guardar preferencias
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
