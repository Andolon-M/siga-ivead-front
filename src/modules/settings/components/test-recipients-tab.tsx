import { useCallback, useEffect, useState } from "react"
import {
  AlertTriangle,
  FlaskConical,
  Loader2,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Switch } from "@/shared/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { calendarService } from "@/modules/calendar/services/calendar.service"
import type { CalendarAttendanceMemberRef } from "@/modules/calendar/types"
import {
  testRecipientsService,
  type TestRecipientItem,
} from "../services/test-recipients.service"

interface TestRecipientsTabProps {
  canManage: boolean
  onCountChange?: (count: number) => void
}

export function TestRecipientsTab({ canManage, onCountChange }: TestRecipientsTabProps) {
  const [items, setItems] = useState<TestRecipientItem[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)

  // Búsqueda para agregar miembro
  const [searchQuery, setSearchQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<CalendarAttendanceMemberRef[]>([])
  const [selectedMember, setSelectedMember] = useState<CalendarAttendanceMemberRef | null>(null)
  const [label, setLabel] = useState("")
  const [adding, setAdding] = useState(false)

  const loadItems = useCallback(async () => {
    try {
      setLoading(true)
      const list = await testRecipientsService.list(false)
      setItems(list)
      onCountChange?.(list.filter((i) => i.is_active).length)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudieron cargar los usuarios de prueba")
    } finally {
      setLoading(false)
    }
  }, [onCountChange])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  useEffect(() => {
    const q = searchQuery.trim()
    if (!canManage || q.length < 2) {
      setSearchResults([])
      return
    }

    let active = true
    const timer = setTimeout(async () => {
      try {
        setSearching(true)
        const list = await calendarService.lookupMembers({ search: q })
        if (!active) return
        setSearchResults(list)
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
  }, [searchQuery, canManage])

  const existingMemberIds = new Set(items.map((i) => i.member_id))

  const handleAdd = async () => {
    if (!selectedMember) return
    try {
      setAdding(true)
      await testRecipientsService.create({
        member_id: String(selectedMember.id),
        label: label.trim() || null,
        is_active: true,
      })
      toast.success("Usuario agregado al grupo de prueba")
      setSelectedMember(null)
      setSearchQuery("")
      setSearchResults([])
      setLabel("")
      await loadItems()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo agregar el usuario de prueba")
    } finally {
      setAdding(false)
    }
  }

  const handleToggleActive = async (item: TestRecipientItem, checked: boolean) => {
    try {
      setSavingId(item.id)
      await testRecipientsService.update(item.id, { is_active: checked })
      setItems((prev) => {
        const next = prev.map((row) =>
          row.id === item.id ? { ...row, is_active: checked } : row
        )
        onCountChange?.(next.filter((i) => i.is_active).length)
        return next
      })
      toast.success(checked ? "Usuario de prueba activado" : "Usuario de prueba desactivado")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo actualizar el estado")
    } finally {
      setSavingId(null)
    }
  }

  const handleRemove = async (item: TestRecipientItem) => {
    try {
      setSavingId(item.id)
      await testRecipientsService.remove(item.id)
      toast.success("Usuario eliminado del grupo de prueba")
      await loadItems()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "No se pudo eliminar el usuario de prueba")
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FlaskConical className="h-5 w-5 text-primary" />
            Grupo de usuarios de prueba
          </CardTitle>
          <CardDescription>
            Vincula miembros con WhatsApp registrado para probar los recordatorios de cultos, eventos y reuniones sin afectar a la audiencia real.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {canManage && (
            <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <UserPlus className="h-4 w-4 text-primary" />
                Agregar miembro al grupo de prueba
              </p>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-6 space-y-1.5 relative">
                  <Label className="text-xs">Buscar miembro (nombre o documento)</Label>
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
                      placeholder="Escribe al menos 2 letras para buscar..."
                      className="pl-9"
                      disabled={adding}
                    />
                  </div>

                  {!selectedMember && searchQuery.trim().length >= 2 && (
                    <div className="rounded-md border bg-background shadow-sm divide-y max-h-52 overflow-y-auto">
                      {searching ? (
                        <div className="p-3 text-xs text-muted-foreground flex items-center gap-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Buscando miembros...
                        </div>
                      ) : searchResults.length === 0 ? (
                        <div className="p-3 text-xs text-muted-foreground">
                          No se encontraron miembros.
                        </div>
                      ) : (
                        searchResults.map((m) => {
                          const alreadyAdded = existingMemberIds.has(String(m.id))
                          const fullName = `${m.name ?? ""} ${m.last_name ?? ""}`.trim()
                          const hasPhone = Boolean(
                            m.cell && m.cell.replace(/[^\d]/g, "").length >= 10
                          )
                          return (
                            <button
                              key={String(m.id)}
                              type="button"
                              disabled={alreadyAdded || !hasPhone}
                              onClick={() => {
                                setSelectedMember(m)
                                setSearchResults([])
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-muted/60 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-medium truncate">{fullName}</p>
                                <p className="text-muted-foreground truncate">
                                  {m.cell || "Sin teléfono registrado"}
                                  {m.dni_user ? ` · DNI: ${m.dni_user}` : ""}
                                </p>
                              </div>
                              {alreadyAdded ? (
                                <Badge variant="secondary" className="text-[10px] shrink-0">
                                  Ya agregado
                                </Badge>
                              ) : !hasPhone ? (
                                <Badge variant="outline" className="text-[10px] text-amber-600 shrink-0">
                                  Sin WhatsApp
                                </Badge>
                              ) : null}
                            </button>
                          )
                        })
                      )}
                    </div>
                  )}
                </div>

                <div className="md:col-span-4 space-y-1.5">
                  <Label className="text-xs">Etiqueta o rol de prueba (opcional)</Label>
                  <Input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Ej: Multimedia, Pastor, QA..."
                    disabled={adding}
                    maxLength={120}
                  />
                </div>

                <div className="md:col-span-2">
                  <Button
                    type="button"
                    className="w-full"
                    disabled={!selectedMember || adding}
                    onClick={() => void handleAdd()}
                  >
                    {adding ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4 mr-1.5" />
                    )}
                    Agregar
                  </Button>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando usuarios de prueba...
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Aún no hay miembros en el grupo de prueba. Agrega al menos un miembro arriba para poder probar envíos de recordatorios.
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Miembro</TableHead>
                    <TableHead>WhatsApp</TableHead>
                    <TableHead>Etiqueta</TableHead>
                    <TableHead className="w-[120px] text-center">Activo</TableHead>
                    {canManage && <TableHead className="w-[90px] text-right">Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium text-sm">{item.member.full_name}</div>
                        {item.member.dni_user ? (
                          <div className="text-xs text-muted-foreground">
                            DNI: {item.member.dni_user}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {item.member.has_valid_phone ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-mono">
                            <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                            {item.member.cell}
                          </span>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-xs text-amber-600 border-amber-500/30 gap-1"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Sin WhatsApp válido
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.label ? (
                          <Badge variant="secondary" className="text-xs font-normal">
                            {item.label}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={item.is_active}
                          disabled={!canManage || savingId === item.id}
                          onCheckedChange={(checked) => void handleToggleActive(item, checked)}
                        />
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            disabled={savingId === item.id}
                            onClick={() => void handleRemove(item)}
                            title="Quitar del grupo de prueba"
                          >
                            {savingId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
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
    </div>
  )
}
