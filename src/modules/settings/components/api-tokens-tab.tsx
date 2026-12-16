import { useState, useEffect, useCallback } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import { Badge } from "@/shared/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import { settingsService } from "../services/settings.service"
import type { ApiServiceToken, CreatedApiServiceToken } from "../types"
import { GoogleWorkspaceCard } from "./google-workspace-card"

interface ApiTokensTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return "—"
  return format(parsed, "dd MMM yyyy, HH:mm", { locale: es })
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fallback abajo
    }
  }

  try {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const copied = document.execCommand("copy")
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

export function ApiTokensTab({ canManage, onCountChange }: ApiTokensTabProps) {
  const [tokens, setTokens] = useState<ApiServiceToken[]>([])
  const [isLoading, setIsLoading] = useState(canManage)
  const [error, setError] = useState<string | null>(null)

  // Modal crear nuevo token
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [serviceName, setServiceName] = useState("")
  const [description, setDescription] = useState("")
  const [isCreating, setIsCreating] = useState(false)

  // Confirmación revocar / rotar
  const [tokenToRevoke, setTokenToRevoke] = useState<ApiServiceToken | null>(null)
  const [isRevoking, setIsRevoking] = useState(false)

  const [tokenToRotate, setTokenToRotate] = useState<ApiServiceToken | null>(null)
  const [isRotating, setIsRotating] = useState(false)

  // Modal de token generado (plain_token — única visualización)
  const [generatedToken, setGeneratedToken] = useState<{
    record: CreatedApiServiceToken
    mode: "created" | "rotated"
  } | null>(null)
  const [hasCopied, setHasCopied] = useState(false)

  const loadTokens = useCallback(async () => {
    if (!canManage) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)
    try {
      const data = await settingsService.getApiTokens()
      setTokens(data)
      onCountChange?.(data.filter((t) => t.is_active).length)
    } catch (err) {
      console.error("Error al cargar tokens de integración:", err)
      setError("No se pudieron cargar los tokens de integración.")
    } finally {
      setIsLoading(false)
    }
  }, [canManage, onCountChange])

  useEffect(() => {
    loadTokens()
  }, [loadTokens])

  const handleOpenCreate = () => {
    setServiceName("")
    setDescription("")
    setIsCreateOpen(true)
  }

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedService = serviceName.trim()
    if (!trimmedService) {
      toast.error("El nombre del servicio es requerido")
      return
    }

    setIsCreating(true)
    try {
      const created = await settingsService.createApiToken({
        service_name: trimmedService,
        description: description.trim() || null,
      })

      setIsCreateOpen(false)
      setHasCopied(false)
      setGeneratedToken({ record: created, mode: "created" })
      await loadTokens()
    } catch (err) {
      console.error("Error al generar token de integración:", err)
    } finally {
      setIsCreating(false)
    }
  }

  const handleConfirmRevoke = async () => {
    if (!tokenToRevoke) return
    setIsRevoking(true)
    try {
      await settingsService.revokeApiToken(tokenToRevoke.id)
      setTokenToRevoke(null)
      await loadTokens()
    } catch (err) {
      console.error("Error al revocar token:", err)
    } finally {
      setIsRevoking(false)
    }
  }

  const handleConfirmRotate = async () => {
    if (!tokenToRotate) return
    setIsRotating(true)
    try {
      const rotated = await settingsService.rotateApiToken(tokenToRotate.id)
      setTokenToRotate(null)
      setHasCopied(false)
      setGeneratedToken({ record: rotated, mode: "rotated" })
      await loadTokens()
    } catch (err) {
      console.error("Error al rotar token:", err)
    } finally {
      setIsRotating(false)
    }
  }

  const handleCopyPlainToken = async () => {
    if (!generatedToken?.record.plain_token) return
    const ok = await copyTextToClipboard(generatedToken.record.plain_token)
    if (ok) {
      setHasCopied(true)
      toast.success("Token copiado al portapapeles")
      setTimeout(() => setHasCopied(false), 3000)
    } else {
      toast.error("No se pudo copiar automáticamente. Selecciona y copia el token manualmente.")
    }
  }

  if (!canManage) {
    return (
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            Integraciones / SARA
          </CardTitle>
          <CardDescription>
            Gestión de tokens de acceso de servicio para integraciones externas y SARA.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <Lock className="h-4 w-4" />
            <AlertTitle>Permiso de administración requerido</AlertTitle>
            <AlertDescription>
              Por motivos de seguridad, consultar, generar, rotar o revocar tokens de integración requiere el permiso de administración de configuración (<code>settings.manage</code>).
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <GoogleWorkspaceCard canManage={canManage} />

      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Tokens de Integración / SARA
              </CardTitle>
              <CardDescription>
                Administra las credenciales de servicio (<code>siga_svc_...</code>) utilizadas por SARA y otras automatizaciones para autenticarse contra SIGA.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="icon"
                onClick={loadTokens}
                disabled={isLoading}
                title="Actualizar tokens"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              <Button onClick={handleOpenCreate} className="gap-2">
                <Plus className="h-4 w-4" />
                Generar Nuevo Token
              </Button>
            </div>
          </div>

          <Alert className="mt-3 bg-muted/40">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <AlertTitle className="text-xs font-semibold">
              Almacenamiento seguro con hash SHA-256
            </AlertTitle>
            <AlertDescription className="text-xs">
              El valor completo de cada token solo se muestra una única vez al momento de generarlo o rotarlo. Si lo pierdes, rota el token para emitir uno nuevo y revocar automáticamente el anterior.
            </AlertDescription>
          </Alert>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Cargando tokens de integración...
              </p>
            </div>
          ) : error ? (
            <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={loadTokens}>
                Reintentar
              </Button>
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-xl space-y-3">
              <KeyRound className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">No hay tokens generados</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Genera tu primer token de servicio para conectar SARA o integraciones externas de forma segura.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleOpenCreate} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                Generar Nuevo Token
              </Button>
            </div>
          ) : (
            <div className="border rounded-xl overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Servicio</TableHead>
                    <TableHead className="w-[200px]">Prefijo</TableHead>
                    <TableHead className="w-[140px]">Estado</TableHead>
                    <TableHead className="w-[175px]">Último uso</TableHead>
                    <TableHead className="w-[210px]">Creado por</TableHead>
                    <TableHead className="text-right w-[180px]">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tokens.map((token) => (
                    <TableRow
                      key={token.id}
                      className={`hover:bg-muted/40 ${!token.is_active ? "opacity-75" : ""}`}
                    >
                      <TableCell>
                        <div className="space-y-0.5 max-w-xs">
                          <p className="font-medium leading-tight">{token.service_name}</p>
                          {token.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {token.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="inline-flex items-center rounded-md bg-muted px-2 py-1 text-xs font-mono border">
                          {token.token_prefix}
                        </code>
                      </TableCell>
                      <TableCell>
                        {token.is_active ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20">
                            Activo
                          </Badge>
                        ) : (
                          <div className="space-y-0.5">
                            <Badge
                              variant="outline"
                              className="bg-destructive/10 text-destructive border-destructive/30"
                            >
                              Revocado
                            </Badge>
                            {token.revoked_at && (
                              <p className="text-[10px] text-muted-foreground">
                                {formatDateTime(token.revoked_at)}
                              </p>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {token.last_used_at ? (
                          <span>{formatDateTime(token.last_used_at)}</span>
                        ) : (
                          <span className="text-muted-foreground">Nunca usado</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-0.5 text-xs">
                          <p className="font-medium truncate max-w-[190px]">
                            {token.creator?.email ?? "Sistema"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatDateTime(token.created_at)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => setTokenToRotate(token)}
                            title="Rotar token (genera uno nuevo y revoca este)"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Rotar
                          </Button>
                          {token.is_active && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                              onClick={() => setTokenToRevoke(token)}
                              title="Revocar token"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Revocar
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Generar Nuevo Token */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateToken}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Generar Nuevo Token de Integración
              </DialogTitle>
              <DialogDescription>
                Crea un token de servicio para autenticar integraciones externas como SARA.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="token-service-name">
                  Nombre del servicio <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="token-service-name"
                  placeholder="Ej: SARA WhatsApp Bot, n8n Automatizaciones..."
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  maxLength={100}
                  required
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="token-description">Descripción (opcional)</Label>
                <Textarea
                  id="token-description"
                  placeholder="Indica qué sistema o flujo usará esta credencial..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  maxLength={255}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={isCreating}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreating || !serviceName.trim()}>
                {isCreating && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Generar Token
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Token Generado (única visualización de plain_token) */}
      <Dialog
        open={Boolean(generatedToken)}
        onOpenChange={(open) => {
          if (!open) {
            setGeneratedToken(null)
            setHasCopied(false)
          }
        }}
      >
        <DialogContent
          className="sm:max-w-xl"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600" />
              {generatedToken?.mode === "rotated"
                ? "Nuevo Token Generado por Rotación"
                : "Token de Integración Generado"}
            </DialogTitle>
            <DialogDescription>
              Servicio:{" "}
              <span className="font-semibold text-foreground">
                {generatedToken?.record.service_name}
              </span>
              {generatedToken?.mode === "rotated"
                ? " — El token anterior fue revocado inmediatamente."
                : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Alert className="border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle className="font-semibold">
                ¡Guarda este token ahora mismo!
              </AlertTitle>
              <AlertDescription className="text-amber-900/90 dark:text-amber-200/90 text-xs">
                Por seguridad, este token en texto plano <strong>no volverá a mostrarse</strong> una vez cierres este diálogo. Si lo extravías deberás rotarlo para generar uno nuevo.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Token de acceso (Authorization: Bearer &lt;token&gt; / x-api-key)
              </Label>
              <div className="rounded-lg border bg-muted/60 p-3.5 space-y-3">
                <code className="block font-mono text-xs sm:text-sm break-all select-all leading-relaxed text-foreground">
                  {generatedToken?.record.plain_token}
                </code>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant={hasCopied ? "default" : "secondary"}
                    className="gap-1.5"
                    onClick={handleCopyPlainToken}
                  >
                    {hasCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar Token
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setGeneratedToken(null)
                setHasCopied(false)
              }}
            >
              Ya lo guardé, cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Confirmar Rotación */}
      <AlertDialog
        open={Boolean(tokenToRotate)}
        onOpenChange={(open) => {
          if (!open && !isRotating) setTokenToRotate(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-primary" />
              ¿Rotar token de integración?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se generará un nuevo token para{" "}
              <span className="font-semibold text-foreground">
                "{tokenToRotate?.service_name}"
              </span>{" "}
              (prefijo actual{" "}
              <code className="font-mono text-xs">{tokenToRotate?.token_prefix}</code>) y{" "}
              <strong>el token actual será revocado inmediatamente</strong>. Deberás actualizar la credencial en el servicio integrado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRotating}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirmRotate()
              }}
              disabled={isRotating}
            >
              {isRotating && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Sí, Rotar Token
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog Confirmar Revocación */}
      <AlertDialog
        open={Boolean(tokenToRevoke)}
        onOpenChange={(open) => {
          if (!open && !isRevoking) setTokenToRevoke(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              ¿Revocar token de integración?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Estás a punto de revocar el token de{" "}
              <span className="font-semibold text-foreground">
                "{tokenToRevoke?.service_name}"
              </span>{" "}
              (<code className="font-mono text-xs">{tokenToRevoke?.token_prefix}</code>). Esta acción es irreversible y cualquier servicio que use este token perderá acceso inmediatamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRevoking}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirmRevoke()
              }}
              disabled={isRevoking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isRevoking && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Revocar Token
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
