
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_use": {
                  Row: {
                    "client": string,"cost_micros": number,"created_at": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "client": string,"cost_micros": number,"created_at"?: string,"id"?: never
                  }
                  Update: {
                    "client"?: string,"cost_micros"?: number,"created_at"?: string,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"block": {
                  Row: {
                    "document_id": string,"id": number,"kind": string,"line": number | null,"page": number | null,"position": number,"section": (string)[],"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "document_id": string,"id"?: never,"kind": string,"line"?: number | null,"page"?: number | null,"position": number,"section": (string)[],"text": string
                  }
                  Update: {
                    "document_id"?: string,"id"?: never,"kind"?: string,"line"?: number | null,"page"?: number | null,"position"?: number,"section"?: (string)[],"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "block_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "document"
      referencedColumns: ["id"]
    }
                  ]
                },"document": {
                  Row: {
                    "audience": string,"created_at": string,"effective_on": string | null,"empty_pages": (number)[],"error": string | null,"filename": string,"id": string,"kind": string,"owner_id": string | null,"page_count": number | null,"replaced_by": string | null,"sha256": string,"size": number,"slug": string | null,"started_at": string,"status": string,"title": string,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"created_at"?: string,"effective_on"?: string | null,"empty_pages"?: (number)[],"error"?: string | null,"filename": string,"id"?: string,"kind": string,"owner_id"?: string | null,"page_count"?: number | null,"replaced_by"?: string | null,"sha256": string,"size": number,"slug"?: string | null,"started_at"?: string,"status"?: string,"title": string,"topic"?: string | null
                  }
                  Update: {
                    "audience"?: string,"created_at"?: string,"effective_on"?: string | null,"empty_pages"?: (number)[],"error"?: string | null,"filename"?: string,"id"?: string,"kind"?: string,"owner_id"?: string | null,"page_count"?: number | null,"replaced_by"?: string | null,"sha256"?: string,"size"?: number,"slug"?: string | null,"started_at"?: string,"status"?: string,"title"?: string,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_replaced_by_fkey"
      columns: ["replaced_by"]
isOneToOne: false
      referencedRelation: "document"
      referencedColumns: ["id"]
    }
                  ]
                },"document_file": {
                  Row: {
                    "bytes": string,"document_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes": string,"document_id": string
                  }
                  Update: {
                    "bytes"?: string,"document_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_file_document_id_fkey"
      columns: ["document_id"]
isOneToOne: true
      referencedRelation: "document"
      referencedColumns: ["id"]
    }
                  ]
                },"member": {
                  Row: {
                    "role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "role": string,"user_id": string
                  }
                  Update: {
                    "role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"passage": {
                  Row: {
                    "body": string,"document_id": string,"first_block": number,"id": number,"last_block": number,"line": number | null,"page": number | null,"section": (string)[],"words": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"document_id": string,"first_block": number,"id"?: never,"last_block": number,"line"?: number | null,"page"?: number | null,"section": (string)[],"words": unknown
                  }
                  Update: {
                    "body"?: string,"document_id"?: string,"first_block"?: number,"id"?: never,"last_block"?: number,"line"?: number | null,"page"?: number | null,"section"?: (string)[],"words"?: unknown
                  }
                  Relationships: [
                    {
      foreignKeyName: "passage_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "document"
      referencedColumns: ["id"]
    }
                  ]
                },"passage_meaning": {
                  Row: {
                    "embedding": string,"model": string,"passage_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "embedding": string,"model": string,"passage_id": number
                  }
                  Update: {
                    "embedding"?: string,"model"?: string,"passage_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "passage_meaning_passage_id_fkey"
      columns: ["passage_id"]
isOneToOne: false
      referencedRelation: "passage"
      referencedColumns: ["id"]
    }
                  ]
                },"recent_use": {
                  Row: {
                    "client": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client": string,"created_at"?: string
                  }
                  Update: {
                    "client"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"unanswered": {
                  Row: {
                    "asked_at": string,"id": number,"owner_id": string,"question": string,"times": number
                  }
                  ComputedFields: never
                  Insert: {
                    "asked_at"?: string,"id"?: never,"owner_id": string,"question": string,"times"?: number
                  }
                  Update: {
                    "asked_at"?: string,"id"?: never,"owner_id"?: string,"question"?: string,"times"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_document":
{ Args: { "p_audience"?: string,"p_bytes": string,"p_filename": string,"p_kind": string,"p_sha256": string }; Returns: string
                           },
"allow_use":
{ Args: { "p_client": string,"p_limit": number }; Returns: boolean
                           },
"begin_ai_use":
{ Args: { "p_client": string,"p_client_limit": number,"p_day_limit": number,"p_month_cap": number,"p_reserve": number }; Returns: {
              "id": number,"refused": string
            }[]
                           },
"choose_demo_role":
{ Args: { "p_role": string }; Returns: undefined
                           },
"clear_old_demos":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_document":
{ Args: { "p_id": string }; Returns: undefined
                           },
"dismiss_unanswered":
{ Args: { "p_id": number }; Returns: undefined
                           },
"finish_ai_use":
{ Args: { "p_cost": number,"p_id": number }; Returns: undefined
                           },
"log_unanswered":
{ Args: { "p_question": string }; Returns: undefined
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"passages_without":
{ Args: { "p_limit"?: number,"p_model": string }; Returns: {
              "body": string,"id": number,"section": (string)[],"title": string
            }[]
                           },
"retry_document":
{ Args: { "p_id": string }; Returns: boolean
                           },
"save_extraction":
{ Args: { "p": Json,"p_document": string }; Returns: undefined
                           },
"search_passages":
{ Args: { "p_embedding"?: string,"p_limit"?: number,"p_model"?: string,"p_query": string }; Returns: {
              "body": string,"document_id": string,"first_block": number,"kind": string,"last_block": number,"line": number,"out_of_date": boolean,"page": number,"passage_id": number,"section": (string)[],"similarity": number,"title": string
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
