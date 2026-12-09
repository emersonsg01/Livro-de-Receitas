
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
                },"extracoes_camera": {
                  Row: {
                    "criado_em": string,"id": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"id"?: number,"usuario_id"?: string
                  }
                  Update: {
                    "criado_em"?: string,"id"?: number,"usuario_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"fotos_pratos": {
                  Row: {
                    "criado_em": string,"id": number,"imagem": string,"legenda": string | null,"motivo_rejeicao": string | null,"receita_id": number,"status": Database["public"]['Enums']["status_conteudo"],"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"id"?: number,"imagem": string,"legenda"?: string | null,"motivo_rejeicao"?: string | null,"receita_id": number,"status"?: Database["public"]['Enums']["status_conteudo"],"usuario_id"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"id"?: number,"imagem"?: string,"legenda"?: string | null,"motivo_rejeicao"?: string | null,"receita_id"?: number,"status"?: Database["public"]['Enums']["status_conteudo"],"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fotos_pratos_receita_id_fkey"
      columns: ["receita_id"]
isOneToOne: false
      referencedRelation: "receitas"
      referencedColumns: ["id"]
    }
                  ]
                },"importacoes": {
                  Row: {
                    "arquivo": string,"criado_em": string,"custo_usd": number,"erro": string | null,"hash": string,"id": number,"lote_id": number,"pagina": number,"receitas_geradas": number,"status": string,"tokens_entrada": number,"tokens_saida": number
                  }
                  ComputedFields: never
                  Insert: {
                    "arquivo": string,"criado_em"?: string,"custo_usd"?: number,"erro"?: string | null,"hash": string,"id"?: number,"lote_id": number,"pagina"?: number,"receitas_geradas"?: number,"status"?: string,"tokens_entrada"?: number,"tokens_saida"?: number
                  }
                  Update: {
                    "arquivo"?: string,"criado_em"?: string,"custo_usd"?: number,"erro"?: string | null,"hash"?: string,"id"?: number,"lote_id"?: number,"pagina"?: number,"receitas_geradas"?: number,"status"?: string,"tokens_entrada"?: number,"tokens_saida"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "importacoes_lote_id_fkey"
      columns: ["lote_id"]
isOneToOne: false
      referencedRelation: "lotes"
      referencedColumns: ["id"]
    }
                  ]
                },"ingredientes": {
                  Row: {
                    "basico": boolean,"categoria": Database["public"]['Enums']["categoria_ingrediente"],"id": number,"nome": string,"pai_id": number | null,"sinonimos": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "basico"?: boolean,"categoria"?: Database["public"]['Enums']["categoria_ingrediente"],"id"?: number,"nome": string,"pai_id"?: number | null,"sinonimos"?: (string)[]
                  }
                  Update: {
                    "basico"?: boolean,"categoria"?: Database["public"]['Enums']["categoria_ingrediente"],"id"?: number,"nome"?: string,"pai_id"?: number | null,"sinonimos"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ingredientes_pai_id_fkey"
      columns: ["pai_id"]
isOneToOne: false
      referencedRelation: "ingredientes"
      referencedColumns: ["id"]
    }
                  ]
                },"livros_bloqueados": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"livro": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"livro": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"livro"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lotes": {
                  Row: {
                    "criado_em": string,"id": number,"livro": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"id"?: number,"livro": string
                  }
                  Update: {
                    "criado_em"?: string,"id"?: number,"livro"?: string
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
                },"pedidos_exclusao": {
                  Row: {
                    "codigo": string,"criado_em": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"criado_em"?: string,"status": string
                  }
                  Update: {
                    "codigo"?: string,"criado_em"?: string,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pratos": {
                  Row: {
                    "criado_em": string,"descricao": string | null,"id": number,"imagem_capa": string | null,"nome": string,"slug": string,"status": Database["public"]['Enums']["status_conteudo"]
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"descricao"?: string | null,"id"?: number,"imagem_capa"?: string | null,"nome": string,"slug"?: string,"status"?: Database["public"]['Enums']["status_conteudo"]
                  }
                  Update: {
                    "criado_em"?: string,"descricao"?: string | null,"id"?: number,"imagem_capa"?: string | null,"nome"?: string,"slug"?: string,"status"?: Database["public"]['Enums']["status_conteudo"]
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "aceite_termos_em": string | null,"aparencia": Database["public"]['Enums']["aparencia_app"],"bloqueado": boolean,"cidade": string | null,"criado_em": string,"data_nascimento": string | null,"estado": string | null,"foto_perfil": string | null,"nome": string | null,"pais_codigo": string | null,"papel": Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha": boolean,"sobrenome": string | null,"tema": Database["public"]['Enums']["tema_app"],"user_id": string,"perfil_completo": boolean | null
                  }
                  ComputedFields: "perfil_completo"
                  Insert: {
                    "aceite_termos_em"?: string | null,"aparencia"?: Database["public"]['Enums']["aparencia_app"],"bloqueado"?: boolean,"cidade"?: string | null,"criado_em"?: string,"data_nascimento"?: string | null,"estado"?: string | null,"foto_perfil"?: string | null,"nome"?: string | null,"pais_codigo"?: string | null,"papel"?: Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha"?: boolean,"sobrenome"?: string | null,"tema"?: Database["public"]['Enums']["tema_app"],"user_id": string
                  }
                  Update: {
                    "aceite_termos_em"?: string | null,"aparencia"?: Database["public"]['Enums']["aparencia_app"],"bloqueado"?: boolean,"cidade"?: string | null,"criado_em"?: string,"data_nascimento"?: string | null,"estado"?: string | null,"foto_perfil"?: string | null,"nome"?: string | null,"pais_codigo"?: string | null,"papel"?: Database["public"]['Enums']["papel_usuario"],"precisa_trocar_senha"?: boolean,"sobrenome"?: string | null,"tema"?: Database["public"]['Enums']["tema_app"],"user_id"?: string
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
                },"receita_ingredientes": {
                  Row: {
                    "id": number,"ingrediente_id": number | null,"nome_sugerido": string | null,"observacao": string | null,"opcional": boolean,"ordem": number,"quantidade": number | null,"receita_id": number,"texto_original": string | null,"unidade": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"ingrediente_id"?: number | null,"nome_sugerido"?: string | null,"observacao"?: string | null,"opcional"?: boolean,"ordem"?: number,"quantidade"?: number | null,"receita_id": number,"texto_original"?: string | null,"unidade"?: string | null
                  }
                  Update: {
                    "id"?: number,"ingrediente_id"?: number | null,"nome_sugerido"?: string | null,"observacao"?: string | null,"opcional"?: boolean,"ordem"?: number,"quantidade"?: number | null,"receita_id"?: number,"texto_original"?: string | null,"unidade"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receita_ingredientes_ingrediente_id_fkey"
      columns: ["ingrediente_id"]
isOneToOne: false
      referencedRelation: "ingredientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receita_ingredientes_receita_id_fkey"
      columns: ["receita_id"]
isOneToOne: false
      referencedRelation: "receitas"
      referencedColumns: ["id"]
    }
                  ]
                },"receitas": {
                  Row: {
                    "aprovado_por": string | null,"autor_id": string | null,"autor_removido": boolean,"campos_incertos": (string)[],"categoria": Database["public"]['Enums']["categoria_receita"],"criado_em": string,"descricao": string | null,"dicas": string | null,"dificuldade": Database["public"]['Enums']["dificuldade_receita"] | null,"fonte": string | null,"id": number,"imagem": string | null,"imagem_credito": Json | null,"imagem_original": string | null,"imagem_sugerida": string | null,"lote_id": number | null,"motivo_rejeicao": string | null,"nome_original": string | null,"origem": Database["public"]['Enums']["origem_receita"],"pais_id": number | null,"passos": (string)[],"porcoes": number | null,"prato_id": number | null,"regiao_id": number | null,"revisado_em": string | null,"revisao_de": number | null,"slug": string,"status": Database["public"]['Enums']["status_conteudo"],"tempo_cozimento_min": number | null,"tempo_preparo_min": number | null,"tipo": Database["public"]['Enums']["tipo_receita"],"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aprovado_por"?: string | null,"autor_id"?: string | null,"autor_removido"?: boolean,"campos_incertos"?: (string)[],"categoria": Database["public"]['Enums']["categoria_receita"],"criado_em"?: string,"descricao"?: string | null,"dicas"?: string | null,"dificuldade"?: Database["public"]['Enums']["dificuldade_receita"] | null,"fonte"?: string | null,"id"?: number,"imagem"?: string | null,"imagem_credito"?: Json | null,"imagem_original"?: string | null,"imagem_sugerida"?: string | null,"lote_id"?: number | null,"motivo_rejeicao"?: string | null,"nome_original"?: string | null,"origem"?: Database["public"]['Enums']["origem_receita"],"pais_id"?: number | null,"passos"?: (string)[],"porcoes"?: number | null,"prato_id"?: number | null,"regiao_id"?: number | null,"revisado_em"?: string | null,"revisao_de"?: number | null,"slug"?: string,"status"?: Database["public"]['Enums']["status_conteudo"],"tempo_cozimento_min"?: number | null,"tempo_preparo_min"?: number | null,"tipo": Database["public"]['Enums']["tipo_receita"],"titulo": string
                  }
                  Update: {
                    "aprovado_por"?: string | null,"autor_id"?: string | null,"autor_removido"?: boolean,"campos_incertos"?: (string)[],"categoria"?: Database["public"]['Enums']["categoria_receita"],"criado_em"?: string,"descricao"?: string | null,"dicas"?: string | null,"dificuldade"?: Database["public"]['Enums']["dificuldade_receita"] | null,"fonte"?: string | null,"id"?: number,"imagem"?: string | null,"imagem_credito"?: Json | null,"imagem_original"?: string | null,"imagem_sugerida"?: string | null,"lote_id"?: number | null,"motivo_rejeicao"?: string | null,"nome_original"?: string | null,"origem"?: Database["public"]['Enums']["origem_receita"],"pais_id"?: number | null,"passos"?: (string)[],"porcoes"?: number | null,"prato_id"?: number | null,"regiao_id"?: number | null,"revisado_em"?: string | null,"revisao_de"?: number | null,"slug"?: string,"status"?: Database["public"]['Enums']["status_conteudo"],"tempo_cozimento_min"?: number | null,"tempo_preparo_min"?: number | null,"tipo"?: Database["public"]['Enums']["tipo_receita"],"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "receitas_lote_fk"
      columns: ["lote_id"]
isOneToOne: false
      referencedRelation: "lotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receitas_pais_id_fkey"
      columns: ["pais_id"]
isOneToOne: false
      referencedRelation: "paises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receitas_prato_id_fkey"
      columns: ["prato_id"]
isOneToOne: false
      referencedRelation: "pratos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receitas_regiao_id_fkey"
      columns: ["regiao_id"]
isOneToOne: false
      referencedRelation: "regioes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receitas_revisao_de_fkey"
      columns: ["revisao_de"]
isOneToOne: false
      referencedRelation: "receitas"
      referencedColumns: ["id"]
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
            "aplicar_conteudo":
{ Args: { "dados": Json,"rid": number }; Returns: undefined
                           },
"aprovar_lote":
{ Args: { "lote"?: number }; Returns: number
                           },
"aprovar_receita":
{ Args: { "alvo": number }; Returns: number
                           },
"buscar_receitas":
{ Args: { "categoria_f"?: Database["public"]['Enums']["categoria_receita"],"contar_basicos"?: boolean,"continente_f"?: number,"deslocamento"?: number,"dificuldade_f"?: Database["public"]['Enums']["dificuldade_receita"],"ing"?: (number)[],"limite"?: number,"max_faltando"?: number,"pais_f"?: string,"tempo_max"?: number,"termo"?: string,"tipo_f"?: Database["public"]['Enums']["tipo_receita"] }; Returns: {
              "categoria": Database["public"]['Enums']["categoria_receita"],"dificuldade": Database["public"]['Enums']["dificuldade_receita"],"faltando": (string)[],"id": number,"imagem": string,"pais_codigo": string,"pais_nome": string,"porcentagem": number,"prato_nome": string,"slug": string,"tempo_total": number,"tenho": number,"tipo": Database["public"]['Enums']["tipo_receita"],"titulo": string,"total": number,"total_resultados": number
            }[]
                           },
"campos_extraiveis":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"contar_lote":
{ Args: { "lote"?: number }; Returns: number
                           },
"criar_prato":
{ Args: { "descricao"?: string,"nome": string }; Returns: number
                           },
"definir_livro_bloqueado":
{ Args: { "bloquear": boolean,"livro": string }; Returns: undefined
                           },
"definir_usuario":
{ Args: { "alvo": string,"bloquear": boolean,"novo_papel": Database["public"]['Enums']["papel_usuario"] }; Returns: undefined
                           },
"descartar_imagem_sugerida":
{ Args: { "alvo": number }; Returns: undefined
                           },
"eh_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"eh_bloqueado":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"eh_moderador":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"enviar_receita":
{ Args: { "dados": Json }; Returns: number
                           },
"exigir_moderador":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"filtrar_incertos":
{ Args: { "campos": Json,"com_sugestao": boolean }; Returns: (string)[]
                           },
"gerar_slug":
{ Args: { "tabela": unknown,"texto": string }; Returns: string
                           },
"gravar_importacao":
{ Args: { "imp": number,"receitas": Json }; Returns: number
                           },
"gravar_ingredientes":
{ Args: { "itens": Json,"rid": number }; Returns: undefined
                           },
"hoje_referencia":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"imutavel_unaccent":
{ Args: { "t": string }; Returns: string
                           },
"juntar_receitas":
{ Args: { "outra": number,"principal": number }; Returns: undefined
                           },
"ligar_prato":
{ Args: { "alvo": number,"prato": number }; Returns: undefined
                           },
"listar_usuarios":
{ Args: { "deslocamento"?: number,"limite"?: number,"q"?: string }; Returns: {
              "bloqueado": boolean,"criado_em": string,"email": string,"envios": number,"nome": string,"papel": Database["public"]['Enums']["papel_usuario"],"sobrenome": string,"user_id": string
            }[]
                           },
"marcar_senha_trocada":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mesclar_ingredientes":
{ Args: { "manter": number,"remover": number }; Returns: undefined
                           },
"paises_com_receitas":
{ Args: Record<PropertyKey, never>; Returns: {
              "codigo": string,"nome": string
            }[]
                           },
"perfil_completo":
{ Args: { "p": Omit<Database["public"]['Tables']["profiles"]['Row'], Database["public"]['Tables']["profiles"]['ComputedFields']> }; Returns: boolean
                           },
"registrar_extracao_camera":
{ Args: { "limite": number }; Returns: undefined
                           },
"rejeitar_receita":
{ Args: { "alvo": number,"motivo": string }; Returns: undefined
                           },
"resolver_sugestao":
{ Args: { "criar"?: boolean,"ingrediente"?: number,"linha": number }; Returns: number
                           },
"salvar_receita_moderacao":
{ Args: { "alvo": number,"dados": Json }; Returns: undefined
                           },
"sugerir_ingredientes":
{ Args: { "limite"?: number,"q": string }; Returns: {
              "casou": string,"id": number,"nome": string
            }[]
                           },
"tem_idade_minima":
{ Args: { "hoje"?: string,"nasc": string }; Returns: boolean
                           },
"tem_sugestao":
{ Args: { "rid": number }; Returns: boolean
                           },
"usuario_por_identidade":
{ Args: { "id_externo": string,"provedor": string }; Returns: string
                           }
          }
          Enums: {
            "aparencia_app": "claro"|"escuro"|"auto","categoria_ingrediente": "hortifruti"|"carnes"|"peixes"|"laticinios"|"graos"|"temperos"|"padaria"|"bebidas"|"outros","categoria_receita": "entrada"|"prato_principal"|"acompanhamento"|"sobremesa"|"bebida"|"pao"|"molho"|"lanche"|"sopa","dificuldade_receita": "facil"|"media"|"dificil","origem_receita": "livro"|"camera"|"usuario","papel_usuario": "usuario"|"moderador"|"admin","status_conteudo": "pendente"|"aprovada"|"rejeitada","tema_app": "terracota"|"ervas"|"especiarias","tipo_receita": "doce"|"salgado"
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
            "aparencia_app": ["claro", "escuro", "auto"],"categoria_ingrediente": ["hortifruti", "carnes", "peixes", "laticinios", "graos", "temperos", "padaria", "bebidas", "outros"],"categoria_receita": ["entrada", "prato_principal", "acompanhamento", "sobremesa", "bebida", "pao", "molho", "lanche", "sopa"],"dificuldade_receita": ["facil", "media", "dificil"],"origem_receita": ["livro", "camera", "usuario"],"papel_usuario": ["usuario", "moderador", "admin"],"status_conteudo": ["pendente", "aprovada", "rejeitada"],"tema_app": ["terracota", "ervas", "especiarias"],"tipo_receita": ["doce", "salgado"]
          }
        }
} as const
