import { useState, useEffect, useMemo, useCallback } from "react"
import {
  Building2,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  Video,
  AlertCircle,
  RefreshCw,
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
import { settingsService } from "../services/settings.service"
import type { Venue } from "../types"

interface VenuesTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

type StatusFilter = "all" | "active" | "inactive"

interface VenueFormState {
  name: string
  description: string
  capacity: string
  is_virtual: boolean
  is_active: boolean
}

const INITIAL_FORM_STATE: VenueFormState = {
  name: "",
  description: "",
  capacity: "",
  is_virtual: false,
  is_active: true,
}

export function VenuesTab({ canManage, onCountChange }: VenuesTabProps) {
  const [venues, setVenues] = useState<Venue[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")

  // Modal crear/editar
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null)
  const [formState, setFormState] = useState<VenueFormState>(INITIAL_FORM_STATE)
  const [isSaving, setIsSaving] = useState(false)

  // Confirmación eliminar
  const [venueToDelete, setVenueToDelete] = useState<Venue | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadVenues = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await settingsService.getVenues()
      setVenues(data)
      onCountChange?.(data.length)
    } catch (err) {
      console.error("Error al cargar espacios:", err)
      setError("No se pudieron cargar los espacios registrados.")
    } finally {
      setIsLoading(false)
    }
  }, [onCountChange])

  useEffect(() => {
    loadVenues()
  }, [loadVenues])

  const filteredVenues = useMemo(() => {
    return venues.filter((venue) => {
      if (statusFilter === "active" && !venue.is_active) return false
      if (statusFilter === "inactive" && venue.is_active) return false

      if (!searchTerm.trim()) return true
      const term = searchTerm.toLowerCase().trim()
      return (
        venue.name.toLowerCase().includes(term) ||
        (venue.description?.toLowerCase().includes(term) ?? false)
      )
    })
  }, [venues, searchTerm, statusFilter])

  const activeCount = useMemo(
    () => venues.filter((v) => v.is_active).length,
    [venues]
  )
  const virtualCount = useMemo(
    () => venues.filter((v) => v.is_virtual).length,
    [venues]
  )

  const handleOpenCreate = () => {
    setEditingVenue(null)
    setFormState(INITIAL_FORM_STATE)
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (venue: Venue) => {
    setEditingVenue(venue)
    setFormState({
      name: venue.name,
      description: venue.description ?? "",
      capacity: venue.capacity !== null && venue.capacity !== undefined ? String(venue.capacity) : "",
      is_virtual: venue.is_virtual,
      is_active: venue.is_active,
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = formState.name.trim()
    if (!trimmedName) {
      toast.error("El nombre del espacio es requerido")
      return
    }

    let parsedCapacity: number | null = null
    if (formState.capacity.trim() !== "") {
      const num = Number(formState.capacity.trim())
      if (!Number.isInteger(num) || num < 1) {
        toast.error("La capacidad debe ser un número entero mayor o igual a 1")
        return
      }
      parsedCapacity = num
    }

    setIsSaving(true)
    try {
      const payload = {
        name: trimmedName,
        description: formState.description.trim() || null,
        capacity: parsedCapacity,
        is_virtual: formState.is_virtual,
        is_active: formState.is_active,
      }

      if (editingVenue) {
        await settingsService.updateVenue(editingVenue.id, payload)
      } else {
        await settingsService.createVenue(payload)
      }

      setIsDialogOpen(false)
      await loadVenues()
    } catch (err) {
      console.error("Error al guardar espacio:", err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!venueToDelete) return
    setIsDeleting(true)
    try {
      await settingsService.deleteVenue(venueToDelete.id)
      setVenueToDelete(null)
      await loadVenues()
    } catch (err) {
      console.error("Error al eliminar espacio:", err)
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
                <Building2 className="h-5 w-5 text-primary" />
                Espacios y Salones
              </CardTitle>
              <CardDescription>
                Administra los espacios físicos y salas virtuales disponibles para cultos, eventos y reuniones.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="icon"
                onClick={loadVenues}
                disabled={isLoading}
                title="Actualizar listado"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
              {canManage && (
                <Button onClick={handleOpenCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Nuevo Espacio
                </Button>
              )}
            </div>
          </div>

          {/* Resumen rápido y filtros */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 max-w-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre o descripción..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={(val) => setStatusFilter(val as StatusFilter)}
              >
                <SelectTrigger className="w-full sm:w-40 h-9">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos ({venues.length})</SelectItem>
                  <SelectItem value="active">Activos ({activeCount})</SelectItem>
                  <SelectItem value="inactive">
                    Inactivos ({venues.length - activeCount})
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
              <Badge variant="secondary" className="gap-1 font-normal">
                <MapPin className="h-3 w-3" />
                {venues.length - virtualCount} físicos
              </Badge>
              <Badge variant="secondary" className="gap-1 font-normal">
                <Video className="h-3 w-3" />
                {virtualCount} virtuales
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Cargando espacios...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-destructive/10 text-destructive rounded-lg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={loadVenues}>
                Reintentar
              </Button>
            </div>
          ) : filteredVenues.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-xl space-y-3">
              <Building2 className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">No se encontraron espacios</h4>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {searchTerm || statusFilter !== "all"
                    ? "Intenta ajustar los filtros de búsqueda para ver otros resultados."
                    : "Aún no se han registrado espacios físicos o virtuales en el sistema."}
                </p>
              </div>
              {canManage && !searchTerm && statusFilter === "all" && (
                <Button variant="outline" size="sm" onClick={handleOpenCreate} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Crear primer espacio
                </Button>
              )}
            </div>
          ) : (
            <div className="border rounded-xl overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead className="w-[150px]">Tipo</TableHead>
                    <TableHead className="w-[160px]">Capacidad</TableHead>
                    <TableHead className="w-[130px]">Estado</TableHead>
                    {canManage && <TableHead className="text-right w-[110px]">Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVenues.map((venue) => (
                    <TableRow key={venue.id} className="hover:bg-muted/40">
                      <TableCell>
                        <div className="space-y-0.5 max-w-md">
                          <p className="font-medium leading-tight">{venue.name}</p>
                          {venue.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {venue.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {venue.is_virtual ? (
                          <Badge
                            variant="outline"
                            className="gap-1.5 bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30"
                          >
                            <Video className="h-3 w-3" />
                            Virtual
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                          >
                            <MapPin className="h-3 w-3" />
                            Físico
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {venue.capacity !== null && venue.capacity !== undefined ? (
                          <span className="inline-flex items-center gap-1.5 text-sm">
                            <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            {venue.capacity.toLocaleString("es-CO")} personas
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sin definir</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {venue.is_active ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20">
                            Activo
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-muted-foreground">
                            Inactivo
                          </Badge>
                        )}
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => handleOpenEdit(venue)}
                              title="Editar espacio"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setVenueToDelete(venue)}
                              title="Eliminar espacio"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Diálogo Crear / Editar Espacio */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editingVenue ? "Editar Espacio" : "Nuevo Espacio"}
              </DialogTitle>
              <DialogDescription>
                {editingVenue
                  ? "Actualiza la información y disponibilidad de este espacio."
                  : "Registra un nuevo espacio físico o sala virtual para cultos y eventos."}
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="venue-name">
                  Nombre del espacio <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="venue-name"
                  placeholder="Ej: Templo Principal, Salón Jóvenes, Zoom Institucional..."
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, name: e.target.value }))
                  }
                  maxLength={150}
                  required
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="venue-description">Descripción</Label>
                <Textarea
                  id="venue-description"
                  placeholder="Ubicación, equipamiento disponible o indicaciones de acceso..."
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                  rows={3}
                  maxLength={5000}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="venue-capacity">Capacidad máxima (opcional)</Label>
                <Input
                  id="venue-capacity"
                  type="number"
                  min={1}
                  step={1}
                  placeholder="Ej: 300 (dejar vacío si no tiene límite)"
                  value={formState.capacity}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, capacity: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="venue-is-virtual" className="text-sm font-medium cursor-pointer">
                      Espacio Virtual
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Activa esta opción si corresponde a una transmisión en línea o sala virtual.
                    </p>
                  </div>
                  <Switch
                    id="venue-is-virtual"
                    checked={formState.is_virtual}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, is_virtual: checked }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5 pr-4">
                    <Label htmlFor="venue-is-active" className="text-sm font-medium cursor-pointer">
                      Espacio Activo
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Los espacios inactivos no aparecen como opción en nuevos cultos o eventos.
                    </p>
                  </div>
                  <Switch
                    id="venue-is-active"
                    checked={formState.is_active}
                    onCheckedChange={(checked) =>
                      setFormState((prev) => ({ ...prev, is_active: checked }))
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
              <Button type="submit" disabled={isSaving || !formState.name.trim()}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                {editingVenue ? "Guardar Cambios" : "Crear Espacio"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* AlertDialog Confirmar Eliminación */}
      <AlertDialog
        open={Boolean(venueToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setVenueToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar espacio?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás a punto de eliminar el espacio{" "}
              <span className="font-semibold text-foreground">
                "{venueToDelete?.name}"
              </span>
              . Ya no estará disponible para nuevos cultos ni eventos, aunque los registros históricos se mantendrán intactos.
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
              Eliminar Espacio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
