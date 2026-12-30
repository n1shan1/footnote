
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
            "account": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"samples": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"samples"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"samples"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"ai_use": {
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
                    "account_id": string | null,"audience": string,"created_at": string,"effective_on": string | null,"empty_pages": (number)[],"error": string | null,"filename": string,"id": string,"kind": string,"page_count": number | null,"replaced_by": string | null,"sha256": string,"size": number,"slug": string | null,"started_at": string,"status": string,"title": string,"topic": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id"?: string | null,"audience"?: string,"created_at"?: string,"effective_on"?: string | null,"empty_pages"?: (number)[],"error"?: string | null,"filename": string,"id"?: string,"kind": string,"page_count"?: number | null,"replaced_by"?: string | null,"sha256": string,"size": number,"slug"?: string | null,"started_at"?: string,"status"?: string,"title": string,"topic"?: string | null
                  }
                  Update: {
                    "account_id"?: string | null,"audience"?: string,"created_at"?: string,"effective_on"?: string | null,"empty_pages"?: (number)[],"error"?: string | null,"filename"?: string,"id"?: string,"kind"?: string,"page_count"?: number | null,"replaced_by"?: string | null,"sha256"?: string,"size"?: number,"slug"?: string | null,"started_at"?: string,"status"?: string,"title"?: string,"topic"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
      referencedColumns: ["id"]
    },{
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
                },"invite": {
                  Row: {
                    "account_id": string,"expires_at": string,"hash": string,"id": string,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"expires_at"?: string,"hash": string,"id"?: string,"role": string
                  }
                  Update: {
                    "account_id"?: string,"expires_at"?: string,"hash"?: string,"id"?: string,"role"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invite_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
      referencedColumns: ["id"]
    }
                  ]
                },"member": {
                  Row: {
                    "account_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"role": string,"user_id": string
                  }
                  Update: {
                    "account_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
      referencedColumns: ["id"]
    }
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
                },"plan": {
                  Row: {
                    "documents": number,"id": string,"people": number,"questions": number,"rank": number,"razorpay_plan": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "documents": number,"id": string,"people": number,"questions": number,"rank": number,"razorpay_plan"?: string | null
                  }
                  Update: {
                    "documents"?: number,"id"?: string,"people"?: number,"questions"?: number,"rank"?: number,"razorpay_plan"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"question": {
                  Row: {
                    "account_id": string,"asked_at": string,"counted": boolean,"hash": string,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"asked_at"?: string,"counted": boolean,"hash": string,"id"?: never
                  }
                  Update: {
                    "account_id"?: string,"asked_at"?: string,"counted"?: boolean,"hash"?: string,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "question_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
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
                },"subscription": {
                  Row: {
                    "account_id": string,"created_at": string,"ends": boolean,"id": string,"paid_until": string | null,"plan": string,"status": string,"synced_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"ends"?: boolean,"id": string,"paid_until"?: string | null,"plan": string,"status"?: string,"synced_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"ends"?: boolean,"id"?: string,"paid_until"?: string | null,"plan"?: string,"status"?: string,"synced_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plan"
      referencedColumns: ["id"]
    }
                  ]
                },"unanswered": {
                  Row: {
                    "account_id": string,"asked_at": string,"id": number,"question": string,"times": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"asked_at"?: string,"id"?: never,"question": string,"times"?: number
                  }
                  Update: {
                    "account_id"?: string,"asked_at"?: string,"id"?: never,"question"?: string,"times"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "unanswered_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "account"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "p_token": string }; Returns: undefined
                           },
"account_plan":
{ Args: { "p_account": string }; Returns: string
                           },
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
"cancel_invite":
{ Args: { "p_id": string }; Returns: undefined
                           },
"create_invite":
{ Args: { "p_role": string }; Returns: string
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
"invite_hash":
{ Args: { "p_token": string }; Returns: string
                           },
"log_unanswered":
{ Args: { "p_question": string }; Returns: undefined
                           },
"month_start":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_account":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_invites":
{ Args: Record<PropertyKey, never>; Returns: {
              "expires_at": string,"id": string,"role": string
            }[]
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_team":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"is_me": boolean,"role": string,"user_id": string
            }[]
                           },
"my_workspace":
{ Args: Record<PropertyKey, never>; Returns: {
              "account_id": string,"document_limit": number,"documents": number,"email": string,"name": string,"people": number,"people_limit": number,"plan": string,"question_limit": number,"questions": number,"renewal_due": boolean,"role": string,"samples": boolean
            }[]
                           },
"passages_without":
{ Args: { "p_limit"?: number,"p_model": string }; Returns: {
              "body": string,"id": number,"section": (string)[],"title": string
            }[]
                           },
"read_invite":
{ Args: { "p_token": string }; Returns: {
              "name": string,"role": string
            }[]
                           },
"remove_member":
{ Args: { "p_user": string }; Returns: undefined
                           },
"retry_document":
{ Args: { "p_id": string }; Returns: boolean
                           },
"save_extraction":
{ Args: { "p": Json,"p_document": string }; Returns: undefined
                           },
"save_subscription":
{ Args: { "p_account": string,"p_current_end": string,"p_id": string,"p_plan": string,"p_status": string }; Returns: undefined
                           },
"search_passages":
{ Args: { "p_embedding"?: string,"p_limit"?: number,"p_model"?: string,"p_query": string }; Returns: {
              "body": string,"document_id": string,"first_block": number,"kind": string,"last_block": number,"line": number,"out_of_date": boolean,"page": number,"passage_id": number,"section": (string)[],"similarity": number,"title": string
            }[]
                           },
"sees_samples":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"show_samples":
{ Args: { "p_show": boolean }; Returns: undefined
                           },
"start_account":
{ Args: { "p_name": string }; Returns: undefined
                           },
"start_question":
{ Args: { "p_question": string }; Returns: number
                           },
"tidy":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"uncount_question":
{ Args: { "p_id": number }; Returns: undefined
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
