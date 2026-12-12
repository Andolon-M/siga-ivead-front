import { useState, useEffect, useMemo, useCallback } from "react"
import {
  AlertCircle,
  Bell,
  BellOff,
  Church,
  Crown,
  Edit2,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCog,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import { Switch } from "@/shared/components/ui/switch"
import { Badge } from "@/shared/components/ui/badge"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { ministriesService } from "@/modules/ministries/services/ministries.service"
import type { Ministry } from "@/modules/ministries/types"
import { settingsService } from "../services/settings.service"
import type { MinistryRoleItem } from "../types"

interface MinistryRolesTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

interface MinistryRoleFormState {
  ministry_id: string
  name: string
  description: string
  is_leader: boolean
  notify_by_default: boolean
}

const GLOBAL_MINISTRY_VALUE = "__GLOBAL__"

const INITIAL_FORM_STATE: MinistryRoleFormState = {
  ministry_id: GLOBAL_MINISTRY_VALUE,
  name: "",
  description: "",
  is_leader: false,
  notify_by_default: true,
}

export function MinistryRolesTab({ canManage, onCountChange }: MinistryRolesTabProps) {
  const [ministries, setMinistries] = useState<Ministry[]>([])
  const [isLoadingMinistries, setIsLoadingMinistries] = useState(true)
  const [selectedMinistryId, setSelectedMinistryId] = useState<string>("all")

  const [roles, setRoles] = useState<MinistryRoleItem[]>([])
  const [isLoadingRoles, setIsLoadingRoles] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")

  // Modal crear/editar
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<MinistryRoleItem | null>(null)
  const [formState, setFormState] = useState<MinistryRoleFormState>(INITIAL_FORM_STATE)
  const [isSaving, setIsSaving] = useState(false)

  // Confirmación eliminar
  const [roleToDelete, setRoleToDelete] = useState<MinistryRoleItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadMinistries = useCallback(async () => {
    setIsLoadingMinistries(true)
    try {
      const result = await ministriesService.getMinistries({ pageSize: 100 })
      let list: Ministry[] = []
      if (Array.isArray(result)) {
        list = result
      } else if (result && "data" in result && Array.isArray(result.data)) {
        list = result.data
      } else if (result && "id" in result) {
        list = [result]
      }
      setMinistries(list)
    } catch (err) {
      console.error("Error al cargar ministerios:", err)
    } finally {
      setIsLoadingMinistries(false)
    }
  }, [])

  const loadRoles = useCallback(
    async (ministryFilter: string) => {
      setIsLoadingRoles(true)
      setError(null)
      try {
        const data = await settingsService.getMinistryRoles(
          ministryFilter === "all" ? undefined : ministryFilter
        )
        setRoles(data)
        if (ministryFilter === "all") {
          onCountChange?.(data.length)
        }
      } catch (err) {
        console.error("Error al cargar roles de ministerios:", err)
        setError("No se pudieron cargar los roles de ministerios.")
      } finally {
        setIsLoadingRoles(false)
      }
    },
    [onCountChange]
  )

  useEffect(() => {
    loadMinistries()
  }, [loadMinistries])

  useEffect(() => {
    loadRoles(selectedMinistryId)
  }, [selectedMinistryId, loadRoles])

  const filteredRoles = useMemo(() => {
    const baseList =
      selectedMinistryId === "all"
        ? roles
        : roles.filter(
            (role) =>
              role.ministry_id === null ||
              String(role.ministry_id) === selectedMinistryId
          )

    if (!searchTerm.trim()) return baseList
    const term = searchTerm.toLowerCase().trim()
    return baseList.filter(
      (role) =>
        role.name.toLowerCase().includes(term) ||
        (role.description?.toLowerCase().includes(term) ?? false) ||
        (role.ministry?.name.toLowerCase().includes(term) ?? false) ||
        (role.ministry_id === null &&
          ("todos los ministerios".includes(term) || "global".includes(term)))
    )
  }, [roles, searchTerm, selectedMinistryId])

  const selectedMinistryName = useMemo(() => {
    if (selectedMinistryId === "all") return null
    return ministries.find((m) => String(m.id) === selectedMinistryId)?.name ?? null
  }, [ministries, selectedMinistryId])

  const handleOpenCreate = () => {
    setEditingRole(null)
    setFormState({
      ...INITIAL_FORM_STATE,
      ministry_id: GLOBAL_MINISTRY_VALUE,
    })
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (role: MinistryRoleItem) => {
    setEditingRole(role)
    setFormState({
      ministry_id: role.ministry_id ? String(role.ministry_id) : GLOBAL_MINISTRY_VALUE,
      name: role.name,
      description: role.description ?? "",
      is_leader: role.is_leader,
      notify_by_default: role.notify_by_default,
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = formState.name.trim()
    if (!trimmedName) {
      toast.error("El nombre del rol es requerido")
      return
    }

    setIsSaving(true)
    try {
      const resolvedMinistryId =
        !formState.ministry_id || formState.ministry_id === GLOBAL_MINISTRY_VALUE
          ? null
          : formState.ministry_id

      const payload = {
        ministry_id: resolvedMinistryId,
        name: trimmedName,
        description: formState.description.trim() || null,
        is_leader: formState.is_leader,
        notify_by_default: formState.notify_by_default,
      }

      if (editingRole) {
        await settingsService.updateMinistryRole(editingRole.id, payload)
      } else {
        await settingsService.createMinistryRole(payload)
      }

      setIsDialogOpen(false)
      await loadRoles(selectedMinistryId)
    } catch (err) {
      console.error("Error al guardar rol de ministerio:", err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!roleToDelete) return
    setIsDeleting(true)
    try {
      await settingsService.deleteMinistryRole(roleToDelete.id)
      setRoleToDelete(null)
      await loadRoles(selectedMinistryId)
    } catch (err) {
      console.error("Error al eliminar rol de ministerio:", err)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-xl flex items-center gap-2">
                <UserCog className="h-5 w-5 text-primary" />
                Roles de Ministerios
              </CardTitle>
              <CardDescription>
                Configura roles personalizados por ministerio, niveles de liderazgo y preferencias de notificación por defecto.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="icon"
                onClick={() => loadRoles(selectedMinistryId)}
                disabled={isLoadingRoles}
                title="Actualizar roles"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingRoles ? "animate-spin" : ""}`} />
              </Button>
              {canManage && (
                <Button
                  onClick={handleOpenCreate}
                  disabled={isLoadingMinistries}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Nuevo Rol
                </Button>
              )}
            </div>
          </div>

          {/* Selector de Ministerio + Búsqueda */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3">
            <div className="w-full sm:w-72">
              <Select
                value={selectedMinistryId}
                onValueChange={setSelectedMinistryId}
                disabled={isLoadingMinistries}
              >
                <SelectTrigger className="h-9">
                  <div className="flex items-center gap-2 truncate">
                    <Church className="h-4 w-4 text-muted-foreground shrink-0" />
                    <SelectValue placeholder="Filtrar por ministerio..." />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los ministerios</SelectItem>
                  {ministries.map((ministry) => (
                    <SelectItem key={ministry.id} value={String(ministry.id)}>
                      {ministry.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar rol por nombre o descripción..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoadingRoles ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Cargando roles{selectedMinistryName ? ` de ${selectedMinistryName}` : ""}...
              </p>
            </div>
          ) : error ? (
            <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadRoles(selectedMinistryId)}
              >
                Reintentar
              </Button>
            </div>
          ) : filteredRoles.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-xl space-y-3">
              <UserCog className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">No se encontraron roles</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {searchTerm
                    ? `No hay roles que coincidan con "${searchTerm}".`
                    : selectedMinistryName
                      ? `El ministerio "${selectedMinistryName}" aún no tiene roles personalizados registrados.`
                      : "Aún no se han creado roles personalizados para los ministerios."}
                </p>
              </div>
              {canManage && !searchTerm && (
                <Button variant="outline" size="sm" onClick={handleOpenCreate} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Crear primer rol
                </Button>
              )}
            </div>
          ) : (
            <div className="border rounded-xl overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rol</TableHead>
                    <TableHead className="w-[200px]">Ministerio</TableHead>
                    <TableHead className="w-[260px]">Configuración</TableHead>
                    <TableHead className="w-[150px]">Miembros</TableHead>
                    {canManage && <TableHead className="text-right w-[110px]">Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRoles.map((role) => {
                    const assignedCount = role._count?.members ?? 0

                    return (
                      <TableRow key={role.id} className="hover:bg-muted/40">
                        <TableCell>
                          <div className="space-y-0.5 max-w-md">
                            <p className="font-medium leading-tight">{role.name}</p>
                            {role.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {role.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {role.ministry_id === null ? (
                            <Badge
                              variant="secondary"
                              className="gap-1.5 font-medium bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/30"
                            >
                              <Globe className="h-3 w-3" />
                              Todos los ministerios
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1.5 font-normal">
                              <Church className="h-3 w-3 text-muted-foreground" />
                              {role.ministry?.name ?? `Ministerio #${role.ministry_id}`}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {role.is_leader && (
                              <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20">
                                <Crown className="h-3 w-3" />
                                Liderazgo
                              </Badge>
                            )}
                            {role.notify_by_default ? (
                              <Badge
                                variant="outline"
                                className="gap-1 bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30"
                              >
                                <Bell className="h-3 w-3" />
                                Notificar por defecto
                              </Badge>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="gap-1 text-muted-foreground font-normal"
                              >
                                <BellOff className="h-3 w-3" />
                                Sin notif. por defecto
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="gap-1.5 font-normal">
                            <Users className="h-3 w-3" />
                            {assignedCount}{" "}
                            {assignedCount === 1 ? "miembro" : "miembros"}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                onClick={() => handleOpenEdit(role)}
                                title="Editar rol"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setRoleToDelete(role)}
                                title="Eliminar rol"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Diálogo Crear / Editar Rol de Ministerio */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editingRole ? "Editar Rol de Ministerio" : "Nuevo Rol de Ministerio"}
              </DialogTitle>
              <DialogDescription>
                {editingRole
                  ? "Modifica los atributos y comportamiento de notificación para este rol."
                  : "Crea un rol personalizado para asignar a los integrantes de un ministerio."}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="mrole-ministry">
                  Ministerio
                </Label>
                <Select
                  value={formState.ministry_id || GLOBAL_MINISTRY_VALUE}
                  onValueChange={(val) =>
                    setFormState((prev) => ({ ...prev, ministry_id: val }))
                  }
                >
                  <SelectTrigger id="mrole-ministry">
                    <SelectValue placeholder="Selecciona un ministerio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GLOBAL_MINISTRY_VALUE}>
                      Todos los ministerios (Global)
                    </SelectItem>
                    {ministries.map((ministry) => (
                      <SelectItem key={ministry.id} value={String(ministry.id)}>
                        {ministry.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mrole-name">
                  Nombre del rol <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="mrole-name"
                  placeholder="Ej: Director de Alabanza, Sonidista, Coordinador..."
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, name: e.target.value }))
                  }
                  maxLength={100}
                  required
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mrole-description">Descripción (opcional)</Label>
                <Textarea
                  id="mrole-description"
                  placeholder="Responsabilidades principales de este rol dentro del ministerio..."
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                  rows={2}
                  maxLength={255}
                />
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-4">
                    <Label
                      htmlFor="mrole-is-leader"
                      className="text-sm font-medium cursor-pointer flex items-center gap-1.5"
                    >
                      <Crown className="h-3.5 w-3.5 text-amber-500" />
                      Rol de Liderazgo
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Marca este rol como parte del equipo líder del ministerio.
                    </p>
                  </div>
                  <Switch
                    id="mrole-is-leader"
                    checked={formState.is_leader}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, is_leader: checked }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-4">
                    <Label
                      htmlFor="mrole-notify"
                      className="text-sm font-medium cursor-pointer flex items-center gap-1.5"
                    >
                      <Bell className="h-3.5 w-3.5 text-blue-500" />
                      Notificar por defecto
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Incluye a los miembros con este rol en las notificaciones automáticas del ministerio.
                    </p>
                  </div>
                  <Switch
                    id="mrole-notify"
                    checked={formState.notify_by_default}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, notify_by_default: checked }))
                    }
                  />
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !formState.name.trim()}
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {editingRole ? "Guardar Cambios" : "Crear Rol"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Confirmar Eliminación */}
      <AlertDialog
        open={Boolean(roleToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setRoleToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar rol de ministerio?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Estás a punto de eliminar el rol{" "}
                  <span className="font-semibold text-foreground">
                    "{roleToDelete?.name}"
                  </span>
                  {roleToDelete?.ministry_id === null
                    ? " (rol global para todos los ministerios)"
                    : roleToDelete?.ministry?.name
                      ? ` del ministerio "${roleToDelete.ministry.name}"`
                      : ""}
                  .
                </p>
                {(roleToDelete?._count?.members ?? 0) > 0 && (
                  <p className="text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-md p-2.5 text-xs">
                    Atención: este rol tiene{" "}
                    <strong>{roleToDelete?._count?.members}</strong>{" "}
                    {roleToDelete?._count?.members === 1
                      ? "miembro asignado"
                      : "miembros asignados"}
                    . Permanecerán en el ministerio, pero quedarán sin rol asignado.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirmDelete()
              }}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Eliminar Rol
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
