import { createContext, useContext, useEffect } from "react"
import type { AppHeaderProps } from "@/shared/components/layout/app-header"

export type LayoutHeaderOverrides = Pick<
  AppHeaderProps,
  "showSearch" | "searchPlaceholder" | "customActions"
>

interface LayoutHeaderContextValue {
  setOverrides: (overrides: LayoutHeaderOverrides | null) => void
}

export const LayoutHeaderContext = createContext<LayoutHeaderContextValue | null>(null)

/**
 * Permite a cualquier vista hija personalizar el AppHeader del layout activo
 * (por ejemplo, ocultar la barra de búsqueda global en vistas de formulario/edición).
 * Restaura automáticamente los valores por defecto al desmontar la vista.
 */
export function useLayoutHeader(overrides: LayoutHeaderOverrides) {
  const ctx = useContext(LayoutHeaderContext)
  const { showSearch, searchPlaceholder, customActions } = overrides

  useEffect(() => {
    if (!ctx) return
    ctx.setOverrides({ showSearch, searchPlaceholder, customActions })
    return () => {
      ctx.setOverrides(null)
    }
  }, [ctx, showSearch, searchPlaceholder, customActions])
}
