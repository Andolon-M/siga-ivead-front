import { useState, useCallback } from "react"
import { useSearchParams } from "react-router-dom"
import {
  Building2,
  Eye,
  FlaskConical,
  Globe,
  HandCoins,
  KeyRound,
  Settings,
  Sparkles,
  UserCog,
} from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/components/ui/tabs"
import { usePermission } from "@/shared/hooks/use-permission"
import { VenuesTab } from "../components/venues-tab"
import { SpecialServiceTypesTab } from "../components/special-service-types-tab"
import { MinistryRolesTab } from "../components/ministry-roles-tab"
import { ApiTokensTab } from "../components/api-tokens-tab"
import { TestRecipientsTab } from "../components/test-recipients-tab"
import { GeneralSettingsTab } from "../components/general-settings-tab"
import { DonationsSettingsTab } from "../components/donations-settings-tab"

type SettingsTabKey =
  | "general"
  | "venues"
  | "special-services"
  | "ministry-roles"
  | "test-recipients"
  | "api-tokens"
  | "donations"
const VALID_TABS = new Set<SettingsTabKey>([
  "general",
  "venues",
  "special-services",
  "ministry-roles",
  "test-recipients",
  "api-tokens",
  "donations",
])

export function SettingsPage() {
  const canManage = usePermission("settings", "manage")
  const [searchParams, setSearchParams] = useSearchParams()

  const tabParam = searchParams.get("tab") as SettingsTabKey | null
  const activeTab: SettingsTabKey =
    tabParam && VALID_TABS.has(tabParam) ? tabParam : "venues"

  const [venuesCount, setVenuesCount] = useState<number | null>(null)
  const [specialTypesCount, setSpecialTypesCount] = useState<number | null>(null)
  const [ministryRolesCount, setMinistryRolesCount] = useState<number | null>(null)
  const [testRecipientsCount, setTestRecipientsCount] = useState<number | null>(null)
  const [activeTokensCount, setActiveTokensCount] = useState<number | null>(null)

  const handleTabChange = useCallback(
    (nextTab: string) => {
      if (VALID_TABS.has(nextTab as SettingsTabKey)) {
        setSearchParams({ tab: nextTab }, { replace: true })
      }
    },
    [setSearchParams]
  )

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Settings className="h-8 w-8 text-primary" />
            Configuración del Sistema
          </h1>
          <p className="text-muted-foreground mt-1">
            Administra los espacios, tipos de cultos especiales, roles de ministerios y credenciales de integración.
          </p>
        </div>

        {!canManage && (
          <Badge
            variant="outline"
            className="gap-1.5 px-3 py-1.5 text-xs shrink-0 self-start sm:self-center bg-muted/50"
          >
            <Eye className="h-3.5 w-3.5 text-muted-foreground" />
            Modo solo lectura
          </Badge>
        )}
      </div>

      {/* Pestañas del Centro de Configuración */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid grid-cols-2 lg:grid-cols-7 w-full h-auto p-1 bg-muted rounded-xl gap-1">
          <TabsTrigger value="general" className="py-2.5 gap-2 text-xs sm:text-sm">
            <Globe className="h-4 w-4 shrink-0" />
            <span className="truncate">General</span>
          </TabsTrigger>

          <TabsTrigger value="venues" className="py-2.5 gap-2 text-xs sm:text-sm">
            <Building2 className="h-4 w-4 shrink-0" />
            <span className="truncate">Espacios</span>
            {venuesCount !== null && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                {venuesCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="special-services" className="py-2.5 gap-2 text-xs sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span className="truncate">Cultos Especiales</span>
            {specialTypesCount !== null && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                {specialTypesCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="ministry-roles" className="py-2.5 gap-2 text-xs sm:text-sm">
            <UserCog className="h-4 w-4 shrink-0" />
            <span className="truncate">Roles de Ministerios</span>
            {ministryRolesCount !== null && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                {ministryRolesCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="test-recipients" className="py-2.5 gap-2 text-xs sm:text-sm">
            <FlaskConical className="h-4 w-4 shrink-0" />
            <span className="truncate">Usuarios de prueba</span>
            {testRecipientsCount !== null && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                {testRecipientsCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="api-tokens" className="py-2.5 gap-2 text-xs sm:text-sm">
            <KeyRound className="h-4 w-4 shrink-0" />
            <span className="truncate">Integraciones / SARA</span>
            {canManage && activeTokensCount !== null && (
              <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                {activeTokensCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="donations" className="py-2.5 gap-2 text-xs sm:text-sm">
            <HandCoins className="h-4 w-4 shrink-0" />
            <span className="truncate">Donaciones</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-0">
          <GeneralSettingsTab canManage={canManage} />
        </TabsContent>

        <TabsContent value="venues" className="mt-0">
          <VenuesTab canManage={canManage} onCountChange={setVenuesCount} />
        </TabsContent>

        <TabsContent value="special-services" className="mt-0">
          <SpecialServiceTypesTab
            canManage={canManage}
            onCountChange={setSpecialTypesCount}
          />
        </TabsContent>

        <TabsContent value="ministry-roles" className="mt-0">
          <MinistryRolesTab
            canManage={canManage}
            onCountChange={setMinistryRolesCount}
          />
        </TabsContent>

        <TabsContent value="test-recipients" className="mt-0">
          <TestRecipientsTab
            canManage={canManage}
            onCountChange={setTestRecipientsCount}
          />
        </TabsContent>

        <TabsContent value="api-tokens" className="mt-0">
          <ApiTokensTab
            canManage={canManage}
            onCountChange={setActiveTokensCount}
          />
        </TabsContent>
        <TabsContent value="donations" className="mt-0">
          <DonationsSettingsTab canManage={canManage} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
