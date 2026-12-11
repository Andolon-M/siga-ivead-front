import { PhoneWhatsAppLink } from "@/shared/components/phone-whatsapp-link"
import { Button } from "@/shared/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { Trash2 } from "lucide-react"
import type { ServiceAssignment } from "../types"

interface AssignmentsTableProps {
  assignments: ServiceAssignment[]
  onDelete?: (assignmentId: string) => void
  isLoading?: boolean
}

const ROLE_LABELS: Record<string, string> = {
  DIACONADO: "Diácono/Ujier",
  UJIER: "Diácono/Ujier",
  DIRECTOR_CULTO: "Director de Culto",
  LIDER_ORACION: "Líder de Oración",
  MULTIMEDIA: "Multimedia",
  MUSICA: "Música",
  SONIDO: "Sonido",
  NINOS: "Niños",
  OTRO: "Otro",
}

export function AssignmentsTable({
  assignments,
  onDelete,
  isLoading,
}: AssignmentsTableProps) {
  if (isLoading) {
    return (
      <div className="rounded-md border">
        <div className="p-8 text-center text-muted-foreground">
          <p>Cargando asignaciones...</p>
        </div>
      </div>
    )
  }

  if (assignments.length === 0) {
    return (
      <div className="rounded-md border border-dashed">
        <div className="p-8 text-center text-muted-foreground">
          <p className="text-sm">No hay asignaciones</p>
          <p className="text-xs mt-1">Asigna miembros a los roles de servicio</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Miembro</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead>Celular</TableHead>
            <TableHead>Notas</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assignments.map((assignment) => {
            const member = assignment.member
            const role = assignment.required_role

            return (
              <TableRow key={assignment.id}>
                <TableCell className="font-medium">
                  {member ? `${member.name} ${member.last_name ?? ""}` : "Sin asignar"}
                </TableCell>
                <TableCell>
                  {role ? ROLE_LABELS[role.role] ?? role.role : "Sin rol"}
                </TableCell>
                <TableCell>
                  <PhoneWhatsAppLink phone={member?.cell ?? null} />
                </TableCell>
                <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                  {assignment.notes || "-"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {onDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(assignment.id)}
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
