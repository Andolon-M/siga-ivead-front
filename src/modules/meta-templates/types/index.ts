export type MetaTemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION" | string
export type MetaTemplateStatus = "APPROVED" | "PENDING" | "REJECTED" | "DISABLED" | string
export type MetaTemplateHeaderFormat = "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT"
export type MetaTemplateButtonType = "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | "COPY_CODE" | string

export interface MetaTemplateButton {
  type: MetaTemplateButtonType
  text?: string
  url?: string
  phone_number?: string
}

export interface MetaTemplateComponent {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS" | string
  format?: MetaTemplateHeaderFormat
  text?: string
  example?: Record<string, unknown>
  buttons?: MetaTemplateButton[]
}

export interface MetaTemplate {
  id: string
  name: string
  language: string
  category: MetaTemplateCategory
  status: MetaTemplateStatus
  parameter_format?: MetaParameterFormat
  components: MetaTemplateComponent[]
  variable_mapping?: Record<string, string> | null
}

export interface MetaTemplatesListPayload {
  total: number
  templates: MetaTemplate[]
  paging?: {
    cursors?: {
      before?: string
      after?: string
    }
  }
}

export type MetaParameterFormat = "POSITIONAL" | "NAMED"

export interface TemplateContextVariable {
  name: string
  label: string
  sample: string
  positionalIndex?: number
}

export interface MetaTemplateNamedParamExample {
  param_name: string
  example: string
}

export interface MetaTemplateButtonInput {
  type: MetaTemplateButtonType
  text?: string
  url?: string
  example?: string[]
  phone_number?: string
}

export interface MetaTemplateComponentInput {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS"
  format?: MetaTemplateHeaderFormat
  text?: string
  example?: {
    header_text?: string[]
    header_text_named_params?: MetaTemplateNamedParamExample[]
    body_text?: string[][]
    body_text_named_params?: MetaTemplateNamedParamExample[]
    header_handle?: string[]
  }
  buttons?: MetaTemplateButtonInput[]
}

export interface CreateMetaTemplateData {
  name: string
  language: string
  category: MetaTemplateCategory
  parameter_format?: MetaParameterFormat
  components: MetaTemplateComponentInput[]
  variable_mapping?: Record<string, string> | null
}

export interface UpdateMetaTemplateData {
  category?: MetaTemplateCategory
  components?: MetaTemplateComponentInput[]
  variable_mapping?: Record<string, string> | null
}

export interface MetaTemplateFilters {
  search?: string
  category?: string
  status?: string
}

