import type {
  CreateMetaTemplateData,
  MetaParameterFormat,
  MetaTemplate,
  MetaTemplateButtonInput,
  MetaTemplateComponentInput,
  UpdateMetaTemplateData,
} from "../types"

export interface MetaTemplateFormState {
  name: string
  language: string
  category: string
  parameterFormat: MetaParameterFormat
  components: MetaTemplateComponentInput[]
}

export interface ExtractedVariables {
  positional: number[]
  named: string[]
  invalid: string[]
}

export function extractTemplateVariables(text?: string): ExtractedVariables {
  if (!text) return { positional: [], named: [], invalid: [] }
  const positional = new Set<number>()
  const named = new Set<string>()
  const invalid: string[] = []

  for (const match of text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) {
    const token = match[1].trim()
    if (/^\d+$/.test(token)) {
      const index = Number(token)
      if (Number.isFinite(index) && index > 0) positional.add(index)
      else invalid.push(token)
    } else if (/^[a-z][a-z0-9_]*$/.test(token)) {
      named.add(token)
    } else {
      invalid.push(token)
    }
  }

  return {
    positional: Array.from(positional).sort((a, b) => a - b),
    named: Array.from(named),
    invalid,
  }
}

export function sanitizeTemplateName(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

export function createEmptyTemplateFormState(): MetaTemplateFormState {
  return {
    name: "",
    language: "es_CO",
    category: "UTILITY",
    parameterFormat: "NAMED",
    components: [
      {
        type: "BODY",
        text: "",
      },
    ],
  }
}

export function createTemplateFormStateFromTemplate(template: MetaTemplate): MetaTemplateFormState {
  const mappedComponents: MetaTemplateComponentInput[] = template.components
    .filter((item) => ["HEADER", "BODY", "FOOTER", "BUTTONS"].includes(item.type))
    .map((item) => ({
      type: item.type as "HEADER" | "BODY" | "FOOTER" | "BUTTONS",
      format: item.format,
      text: item.text,
      example: item.example as MetaTemplateComponentInput["example"] | undefined,
      buttons: item.buttons?.map((button) => ({
        type: button.type,
        text: button.text,
        url: button.url,
        example: (button as MetaTemplateButtonInput).example,
        phone_number: button.phone_number,
      })),
    }))

  const hasNamed = mappedComponents.some((c) => {
    const vars = extractTemplateVariables(c.text)
    return (
      vars.named.length > 0 ||
      Boolean(c.example?.body_text_named_params?.length) ||
      Boolean(c.example?.header_text_named_params?.length)
    )
  })

  const detectedFormat: MetaParameterFormat =
    template.parameter_format === "NAMED" || template.parameter_format === "POSITIONAL"
      ? template.parameter_format
      : hasNamed
        ? "NAMED"
        : "POSITIONAL"

  return {
    name: template.name,
    language: template.language,
    category: template.category,
    parameterFormat: detectedFormat,
    components: mappedComponents,
  }
}

function hasBody(components: MetaTemplateComponentInput[]): boolean {
  const body = components.find((component) => component.type === "BODY")
  return Boolean(body?.text?.trim())
}

function isButtonValid(button: MetaTemplateButtonInput): boolean {
  if (!button.text?.trim()) return false
  if (button.type === "URL") {
    if (!button.url?.trim()) return false
    if (/\{\{1\}\}/.test(button.url) && !button.example?.[0]?.trim()) return false
  }
  if (button.type === "PHONE_NUMBER" && !button.phone_number?.trim()) return false
  return true
}

function startsOrEndsWithVariable(text?: string): boolean {
  if (!text) return false
  const trimmed = text.trim()
  return /^\{\{[^{}]+\}\}/.test(trimmed) || /\{\{[^{}]+\}\}[.!?,;:]*$/.test(trimmed)
}

export function validateTemplateFormState(form: MetaTemplateFormState, isEdit = false): string | null {
  if (!isEdit) {
    const trimmedName = form.name.trim()
    if (!trimmedName) return "El nombre de la plantilla es obligatorio"
    if (!/^[a-z0-9_]+$/.test(trimmedName)) {
      return "El nombre solo puede tener letras minúsculas, números y guiones bajos (ej: recordatorio_reunion)"
    }
    if (!form.language.trim()) return "El idioma es obligatorio"
  }
  if (!form.category.trim()) return "La categoría es obligatoria"
  if (!hasBody(form.components)) return "El componente BODY es obligatorio y debe tener texto"

  let usesPositional = false
  let usesNamed = false

  const header = form.components.find((component) => component.type === "HEADER")
  if (header) {
    if (header.format === "TEXT" && header.text?.trim()) {
      const vars = extractTemplateVariables(header.text)
      if (vars.invalid.length > 0) {
        return `Variable inválida en HEADER: {{${vars.invalid[0]}}}`
      }
      if (vars.positional.length > 0) usesPositional = true
      if (vars.named.length > 0) usesNamed = true
      if (vars.positional.length + vars.named.length > 1) {
        return "Meta permite máximo 1 variable en el HEADER"
      }
      if (vars.positional.length === 1) {
        if (vars.positional[0] !== 1) return "La variable del HEADER posicional debe ser {{1}}"
        if (!header.example?.header_text?.[0]?.trim()) {
          return "Ingresa un valor de ejemplo para la variable del HEADER"
        }
      }
      if (vars.named.length === 1) {
        const paramName = vars.named[0]
        const found = header.example?.header_text_named_params?.find(
          (p) => p.param_name === paramName && p.example?.trim()
        )
        if (!found) {
          return `Ingresa un valor de ejemplo para la variable {{${paramName}}} del HEADER`
        }
      }
    }
  }

  const body = form.components.find((component) => component.type === "BODY")
  if (body?.text) {
    const vars = extractTemplateVariables(body.text)
    if (vars.invalid.length > 0) {
      return `Variable inválida en BODY: {{${vars.invalid[0]}}}. Usa minúsculas y guion bajo (ej: {{user_name}}) o números ({{1}})`
    }
    if (vars.positional.length > 0) usesPositional = true
    if (vars.named.length > 0) usesNamed = true

    if (usesPositional && usesNamed) {
      return "No mezcles variables numéricas ({{1}}) con variables con nombre ({{user_name}}) en la misma plantilla"
    }

    if ((vars.positional.length > 0 || vars.named.length > 0) && startsOrEndsWithVariable(body.text)) {
      return "Meta no permite que el mensaje empiece o termine directamente con una variable. Agrega texto antes y después."
    }

    if (vars.positional.length > 0) {
      for (let i = 0; i < vars.positional.length; i++) {
        if (vars.positional[i] !== i + 1) {
          return `Las variables en BODY deben ser secuenciales desde {{1}} (falta {{${i + 1}}})`
        }
      }
      const row = body.example?.body_text?.[0] ?? []
      const missing = vars.positional.find((idx) => !row[idx - 1]?.trim())
      if (missing) {
        return `Ingresa un valor de ejemplo para {{${missing}}} en BODY`
      }
    }

    if (vars.named.length > 0) {
      const namedParams = body.example?.body_text_named_params ?? []
      const missing = vars.named.find(
        (name) => !namedParams.some((p) => p.param_name === name && p.example?.trim())
      )
      if (missing) {
        return `Ingresa un valor de ejemplo para {{${missing}}} en BODY`
      }
    }
  }

  const buttons = form.components.find((component) => component.type === "BUTTONS")
  if (buttons?.buttons?.length) {
    const invalid = buttons.buttons.some((button) => !isButtonValid(button))
    if (invalid) return "Cada botón debe tener texto, URL/teléfono válido y ejemplo si usa {{1}}"
  }

  return null
}

function normalizeComponentsForMeta(components: MetaTemplateComponentInput[]): {
  normalized: MetaTemplateComponentInput[]
  inferredFormat?: MetaParameterFormat
} {
  let hasNamed = false
  let hasPositional = false

  const effectiveComponents = components.filter((component) => {
    if (component.type === "HEADER") {
      if (component.format === "TEXT") return Boolean(component.text?.trim())
      if (["IMAGE", "VIDEO", "DOCUMENT"].includes(component.format || "")) {
        return Boolean(component.example?.header_handle?.[0]?.trim())
      }
      return false
    }
    if (component.type === "FOOTER") {
      return Boolean(component.text?.trim())
    }
    return true
  })

  const normalized = effectiveComponents.map((component) => {
    const vars = extractTemplateVariables(component.text)
    if (vars.named.length > 0) hasNamed = true
    if (vars.positional.length > 0) hasPositional = true

    if (component.type === "HEADER" && ["IMAGE", "VIDEO", "DOCUMENT"].includes(component.format || "")) {
      return {
        type: "HEADER" as const,
        format: component.format,
        example: component.example?.header_handle?.[0]
          ? { header_handle: [component.example.header_handle[0].trim()] }
          : undefined,
      }
    }

    const normalizedComponent: MetaTemplateComponentInput = {
      type: component.type,
      ...(component.format ? { format: component.format } : {}),
      ...(component.text?.trim() ? { text: component.text.trim() } : {}),
      ...(component.buttons
        ? {
            buttons: component.buttons.map((button) => {
              const cleanBtn: MetaTemplateButtonInput = {
                type: button.type,
                text: button.text?.trim() || undefined,
              }
              if (button.type === "URL") {
                cleanBtn.url = button.url?.trim() || undefined
                if (cleanBtn.url && /\{\{1\}\}/.test(cleanBtn.url) && button.example?.[0]?.trim()) {
                  cleanBtn.example = [button.example[0].trim()]
                }
              } else if (button.type === "PHONE_NUMBER") {
                cleanBtn.phone_number = button.phone_number?.trim() || undefined
              }
              return cleanBtn
            }),
          }
        : {}),
    }

    if (component.type === "HEADER" && component.format === "TEXT") {
      if (vars.named.length > 0) {
        const existing = component.example?.header_text_named_params ?? []
        normalizedComponent.example = {
          header_text_named_params: vars.named.map((param_name) => ({
            param_name,
            example: existing.find((p) => p.param_name === param_name)?.example?.trim() ?? "",
          })),
        }
      } else if (vars.positional.length > 0) {
        const existing = component.example?.header_text ?? []
        normalizedComponent.example = {
          header_text: vars.positional.map((idx) => (existing[idx - 1] ?? "").trim()),
        }
      }
    } else if (component.type === "BODY") {
      if (vars.named.length > 0) {
        const existing = component.example?.body_text_named_params ?? []
        normalizedComponent.example = {
          body_text_named_params: vars.named.map((param_name) => ({
            param_name,
            example: existing.find((p) => p.param_name === param_name)?.example?.trim() ?? "",
          })),
        }
      } else if (vars.positional.length > 0) {
        const existing = component.example?.body_text?.[0] ?? []
        normalizedComponent.example = {
          body_text: [vars.positional.map((idx) => (existing[idx - 1] ?? "").trim())],
        }
      }
    }

    return normalizedComponent
  })

  return {
    normalized,
    inferredFormat: hasNamed ? "NAMED" : hasPositional ? "POSITIONAL" : undefined,
  }
}

export function buildCreatePayload(form: MetaTemplateFormState): CreateMetaTemplateData {
  const { normalized, inferredFormat } = normalizeComponentsForMeta(form.components)
  return {
    name: form.name.trim(),
    language: form.language.trim(),
    category: form.category.trim(),
    ...(inferredFormat ? { parameter_format: inferredFormat } : {}),
    components: normalized,
  }
}

export function buildUpdatePayload(form: MetaTemplateFormState): UpdateMetaTemplateData {
  const { normalized } = normalizeComponentsForMeta(form.components)
  return {
    category: form.category.trim(),
    components: normalized,
  }
}
