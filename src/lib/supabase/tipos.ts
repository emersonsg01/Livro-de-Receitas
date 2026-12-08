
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
            "continentes": {
                  Row: {
                    "id": number,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"nome": string
                  }
                  Update: {
                    "id"?: number,"nome"?: string
                  }
                  Relationships: [
                    
                  ]
                },"paises": {
                  Row: {
                    "codigo": string,"continente_id": number,"id": number,"nome": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"continente_id": number,"id"?: number,"nome": string
                  }
                  Update: {
                    "codigo"?: string,"continente_id"?: number,"id"?: number,"nome"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "paises_continente_id_fkey"
      columns: ["continente_id"]
isOneToOne: false
      referencedRelation: "continentes"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "aceite_termos_em": string | null,"aparencia": Database["public"]['Enums']["aparencia_app"],"cidade": string | null,"criado_em": string,"data_nascimento": string | null,"estado": string | null,"foto_perfil": string | null,"nome": string | null,"pais_codigo": string | null,"papel": Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha": boolean,"sobrenome": string | null,"tema": Database["public"]['Enums']["tema_app"],"user_id": string,"perfil_completo": boolean | null
                  }
                  ComputedFields: "perfil_completo"
                  Insert: {
                    "aceite_termos_em"?: string | null,"aparencia"?: Database["public"]['Enums']["aparencia_app"],"cidade"?: string | null,"criado_em"?: string,"data_nascimento"?: string | null,"estado"?: string | null,"foto_perfil"?: string | null,"nome"?: string | null,"pais_codigo"?: string | null,"papel"?: Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha"?: boolean,"sobrenome"?: string | null,"tema"?: Database["public"]['Enums']["tema_app"],"user_id": string
                  }
                  Update: {
                    "aceite_termos_em"?: string | null,"aparencia"?: Database["public"]['Enums']["aparencia_app"],"cidade"?: string | null,"criado_em"?: string,"data_nascimento"?: string | null,"estado"?: string | null,"foto_perfil"?: string | null,"nome"?: string | null,"pais_codigo"?: string | null,"papel"?: Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha"?: boolean,"sobrenome"?: string | null,"tema"?: Database["public"]['Enums']["tema_app"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_pais_codigo_fkey"
      columns: ["pais_codigo"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["codigo"]
    }
                  ]
                },"regioes": {
                  Row: {
                    "id": number,"nome": string,"pais_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"nome": string,"pais_id": number
                  }
                  Update: {
                    "id"?: number,"nome"?: string,"pais_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "regioes_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "eh_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"eh_moderador":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"marcar_senha_trocada":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"perfil_completo":
{ Args: { "p": Omit<Database["public"]['Tables']["profiles"]['Row'], Database["public"]['Tables']["profiles"]['ComputedFields']> }; Returns: boolean
                           },
"tem_idade_minima":
{ Args: { "hoje"?: string,"nasc": string }; Returns: boolean
                           }
          }
          Enums: {
            "aparencia_app": "claro"|"escuro"|"auto","papel_usuario": "usuario"|"moderador"|"admin","tema_app": "terracota"|"ervas"|"especiarias"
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
            "aparencia_app": ["claro", "escuro", "auto"],"papel_usuario": ["usuario", "moderador", "admin"],"tema_app": ["terracota", "ervas", "especiarias"]
          }
        }
} as const
