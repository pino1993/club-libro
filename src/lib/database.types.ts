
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
            "books": {
                  Row: {
                    "autore": string,"categoria": string,"copertina_url": string | null,"created_at": string,"google_books_id": string | null,"id": string,"open_library_id": string | null,"pagine": number,"proposto_da": string,"stato": string,"titolo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autore": string,"categoria": string,"copertina_url"?: string | null,"created_at"?: string,"google_books_id"?: string | null,"id"?: string,"open_library_id"?: string | null,"pagine": number,"proposto_da": string,"stato"?: string,"titolo": string
                  }
                  Update: {
                    "autore"?: string,"categoria"?: string,"copertina_url"?: string | null,"created_at"?: string,"google_books_id"?: string | null,"id"?: string,"open_library_id"?: string | null,"pagine"?: number,"proposto_da"?: string,"stato"?: string,"titolo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "books_proposto_da_fkey"
      columns: ["proposto_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"club_settings": {
                  Row: {
                    "categoria_iniziale": string,"id": number,"modalita_estrazione": string,"nome_club": string,"turni_attesa": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria_iniziale"?: string,"id"?: number,"modalita_estrazione"?: string,"nome_club"?: string,"turni_attesa"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "categoria_iniziale"?: string,"id"?: number,"modalita_estrazione"?: string,"nome_club"?: string,"turni_attesa"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"draws": {
                  Row: {
                    "book_id": string,"candidati": (string)[],"categoria": string,"created_at": string,"esclusi": (string)[],"eseguita_da": string | null,"forzata": boolean,"id": string,"modalita": string,"turno": number,"vincitore_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"candidati"?: (string)[],"categoria": string,"created_at"?: string,"esclusi"?: (string)[],"eseguita_da"?: string | null,"forzata"?: boolean,"id"?: string,"modalita": string,"turno"?: never,"vincitore_id": string
                  }
                  Update: {
                    "book_id"?: string,"candidati"?: (string)[],"categoria"?: string,"created_at"?: string,"esclusi"?: (string)[],"eseguita_da"?: string | null,"forzata"?: boolean,"id"?: string,"modalita"?: string,"turno"?: never,"vincitore_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "draws_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "draws_eseguita_da_fkey"
      columns: ["eseguita_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "draws_vincitore_id_fkey"
      columns: ["vincitore_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_attendance": {
                  Row: {
                    "meeting_id": string,"presente": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "meeting_id": string,"presente": boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "meeting_id"?: string,"presente"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_attendance_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_attendance_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "book_id": string,"created_at": string,"data_ora": string,"fase": string,"id": string,"luogo": string,"note_extra": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"created_at"?: string,"data_ora": string,"fase"?: string,"id"?: string,"luogo"?: string,"note_extra"?: string
                  }
                  Update: {
                    "book_id"?: string,"created_at"?: string,"data_ora"?: string,"fase"?: string,"id"?: string,"luogo"?: string,"note_extra"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_book_id_fkey"
      columns: ["book_id"]
isOneToOne: true
      referencedRelation: "books"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"id": string,"nome": string,"ruolo": string,"stato": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"id": string,"nome": string,"ruolo"?: string,"stato"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"id"?: string,"nome"?: string,"ruolo"?: string,"stato"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"p256dh": string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reading_progress": {
                  Row: {
                    "book_id": string,"pagina": number | null,"percentuale": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"pagina"?: number | null,"percentuale": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "book_id"?: string,"pagina"?: number | null,"percentuale"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reading_progress_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reading_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "citazione": string | null,"commento": string | null,"meeting_id": string,"updated_at": string,"user_id": string,"voto_finale": number | null,"voto_freddo": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "citazione"?: string | null,"commento"?: string | null,"meeting_id": string,"updated_at"?: string,"user_id": string,"voto_finale"?: number | null,"voto_freddo"?: number | null
                  }
                  Update: {
                    "citazione"?: string | null,"commento"?: string | null,"meeting_id"?: string,"updated_at"?: string,"user_id"?: string,"voto_finale"?: number | null,"voto_freddo"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "avanza_fase":
{ Args: { "p_meeting_id": string }; Returns: string
                           },
"chiudi_libro_corrente":
{ Args: Record<PropertyKey, never>; Returns: {
              "autore": string,
"categoria": string,
"copertina_url": string | null,
"created_at": string,
"google_books_id": string | null,
"id": string,
"open_library_id": string | null,
"pagine": number,
"proposto_da": string,
"stato": string,
"titolo": string
            }
                          SetofOptions: {
        from: "*"
        to: "books"
        isOneToOne: true
        isSetofReturn: false
      } },
"classifica":
{ Args: Record<PropertyKey, never>; Returns: {
              "autore": string,"book_id": string,"copertina_url": string,"data_incontro": string,"media_finale": number,"proposto_da": string,"titolo": string,"votanti": number
            }[]
                           },
"conferma_estrazione":
{ Args: Record<PropertyKey, never>; Returns: {
              "book_id": string,
"candidati": (string)[],
"categoria": string,
"created_at": string,
"esclusi": (string)[],
"eseguita_da": string | null,
"forzata": boolean,
"id": string,
"modalita": string,
"turno": number,
"vincitore_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "draws"
        isOneToOne: true
        isSetofReturn: false
      } },
"forza_libro_del_mese":
{ Args: { "p_book_id": string }; Returns: {
              "book_id": string,
"candidati": (string)[],
"categoria": string,
"created_at": string,
"esclusi": (string)[],
"eseguita_da": string | null,
"forzata": boolean,
"id": string,
"modalita": string,
"turno": number,
"vincitore_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "draws"
        isOneToOne: true
        isSetofReturn: false
      } },
"imposta_membro":
{ Args: { "p_ruolo"?: string,"p_stato"?: string,"p_user_id": string }; Returns: {
              "avatar_url": string | null,
"created_at": string,
"id": string,
"nome": string,
"ruolo": string,
"stato": string
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_member":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"meeting_stats":
{ Args: { "p_meeting_id": string }; Returns: {
              "fase": string,"media_finale": number,"media_freddo": number,"scarto": number,"votanti_finale": number,"votanti_freddo": number
            }[]
                           },
"meeting_votes":
{ Args: { "p_meeting_id": string }; Returns: {
              "cambio": number,"citazione": string,"commento": string,"nome": string,"user_id": string,"voto_finale": number,"voto_freddo": number
            }[]
                           },
"membri_in_attesa":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"ping":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"rimuovi_push":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"salva_push":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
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
