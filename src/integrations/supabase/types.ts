export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      analysis_results: {
        Row: {
          bant_score: Json | null
          conversation_metrics: Json | null
          created_at: string
          id: string
          insights: Json | null
          meddic_score: Json | null
          meeting_id: string
          methodology: Json | null
          model_used: string | null
          org_id: string
          overall_score: number | null
          playbook_result: Json | null
          rag_results: Json | null
          raw_analysis: Json | null
          sales_coach: Json | null
          spin_score: Json | null
          talk_ratio: Json | null
          temperature: string | null
        }
        Insert: {
          bant_score?: Json | null
          conversation_metrics?: Json | null
          created_at?: string
          id?: string
          insights?: Json | null
          meddic_score?: Json | null
          meeting_id: string
          methodology?: Json | null
          model_used?: string | null
          org_id: string
          overall_score?: number | null
          playbook_result?: Json | null
          rag_results?: Json | null
          raw_analysis?: Json | null
          sales_coach?: Json | null
          spin_score?: Json | null
          talk_ratio?: Json | null
          temperature?: string | null
        }
        Update: {
          bant_score?: Json | null
          conversation_metrics?: Json | null
          created_at?: string
          id?: string
          insights?: Json | null
          meddic_score?: Json | null
          meeting_id?: string
          methodology?: Json | null
          model_used?: string | null
          org_id?: string
          overall_score?: number | null
          playbook_result?: Json | null
          rag_results?: Json | null
          raw_analysis?: Json | null
          sales_coach?: Json | null
          spin_score?: Json | null
          talk_ratio?: Json | null
          temperature?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analysis_results_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analysis_results_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_templates: {
        Row: {
          created_at: string
          extra_instructions: string | null
          frameworks: Json
          id: string
          is_default: boolean
          methodology_key: string
          methodology_label: string
          mode: string
          name: string
          org_id: string
          output_language: string
          persona: string
          playbook: Json | null
          qualification_criteria: Json
          temperature_levels: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          extra_instructions?: string | null
          frameworks?: Json
          id?: string
          is_default?: boolean
          methodology_key?: string
          methodology_label?: string
          mode?: string
          name: string
          org_id: string
          output_language?: string
          persona?: string
          playbook?: Json | null
          qualification_criteria?: Json
          temperature_levels?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          extra_instructions?: string | null
          frameworks?: Json
          id?: string
          is_default?: boolean
          methodology_key?: string
          methodology_label?: string
          mode?: string
          name?: string
          org_id?: string
          output_language?: string
          persona?: string
          playbook?: Json | null
          qualification_criteria?: Json
          temperature_levels?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_usage_logs: {
        Row: {
          created_at: string
          estimated_cost: number | null
          id: string
          input_tokens: number | null
          meeting_id: string | null
          model_used: string
          operation_type: string
          org_id: string | null
          output_tokens: number | null
          provider: string | null
          quantity: number
          unit: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          estimated_cost?: number | null
          id?: string
          input_tokens?: number | null
          meeting_id?: string | null
          model_used: string
          operation_type: string
          org_id?: string | null
          output_tokens?: number | null
          provider?: string | null
          quantity?: number
          unit?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          estimated_cost?: number | null
          id?: string
          input_tokens?: number | null
          meeting_id?: string | null
          model_used?: string
          operation_type?: string
          org_id?: string | null
          output_tokens?: number | null
          provider?: string | null
          quantity?: number
          unit?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_usage_logs_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_usage_logs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_conversations: {
        Row: {
          created_at: string
          id: string
          org_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          org_id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_conversations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          meta: Json | null
          org_id: string
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          meta?: Json | null
          org_id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          meta?: Json | null
          org_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_messages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          metadata: Json | null
          org_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
          org_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json | null
          org_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_accounts: {
        Row: {
          connected_at: string
          email: string | null
          id: string
          last_error: string | null
          org_id: string
          provider: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connected_at?: string
          email?: string | null
          id?: string
          last_error?: string | null
          org_id: string
          provider: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          email?: string | null
          id?: string
          last_error?: string | null
          org_id?: string
          provider?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_tokens: {
        Row: {
          access_token_enc: string | null
          account_id: string
          expires_at: string | null
          refresh_token_enc: string
          refreshed_at: string
        }
        Insert: {
          access_token_enc?: string | null
          account_id: string
          expires_at?: string | null
          refresh_token_enc: string
          refreshed_at?: string
        }
        Update: {
          access_token_enc?: string | null
          account_id?: string
          expires_at?: string | null
          refresh_token_enc?: string
          refreshed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_tokens_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: true
            referencedRelation: "calendar_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_connections: {
        Row: {
          account_label: string | null
          connected_at: string
          connected_by: string | null
          id: string
          last_error: string | null
          org_id: string
          provider: string
          settings: Json
          status: string
          updated_at: string
        }
        Insert: {
          account_label?: string | null
          connected_at?: string
          connected_by?: string | null
          id?: string
          last_error?: string | null
          org_id: string
          provider: string
          settings?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          account_label?: string | null
          connected_at?: string
          connected_by?: string | null
          id?: string
          last_error?: string | null
          org_id?: string
          provider?: string
          settings?: Json
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_connections_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_credentials: {
        Row: {
          access_token_enc: string
          api_domain: string | null
          connection_id: string
          expires_at: string | null
          org_id: string
          refresh_token_enc: string | null
          refreshed_at: string
        }
        Insert: {
          access_token_enc: string
          api_domain?: string | null
          connection_id: string
          expires_at?: string | null
          org_id: string
          refresh_token_enc?: string | null
          refreshed_at?: string
        }
        Update: {
          access_token_enc?: string
          api_domain?: string | null
          connection_id?: string
          expires_at?: string | null
          org_id?: string
          refresh_token_enc?: string | null
          refreshed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_credentials_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "crm_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_credentials_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_field_mappings: {
        Row: {
          created_at: string
          id: string
          mode: string
          org_id: string
          provider: string
          source_key: string
          target_entity: string
          target_field: string
          target_label: string | null
          target_options: Json | null
          target_type: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          mode?: string
          org_id: string
          provider: string
          source_key: string
          target_entity?: string
          target_field: string
          target_label?: string | null
          target_options?: Json | null
          target_type?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          org_id?: string
          provider?: string
          source_key?: string
          target_entity?: string
          target_field?: string
          target_label?: string | null
          target_options?: Json | null
          target_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_field_mappings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_sync_jobs: {
        Row: {
          attempts: number
          created_at: string
          created_by: string | null
          deal_id: string | null
          id: string
          last_error: string | null
          meeting_id: string
          next_attempt_at: string
          org_id: string
          provider: string
          sent: Json | null
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          last_error?: string | null
          meeting_id: string
          next_attempt_at?: string
          org_id: string
          provider: string
          sent?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          id?: string
          last_error?: string | null
          meeting_id?: string
          next_attempt_at?: string
          org_id?: string
          provider?: string
          sent?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_sync_jobs_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_sync_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_tips: {
        Row: {
          created_at: string
          day: string
          model: string | null
          org_id: string
          tip: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          model?: string | null
          org_id: string
          tip: Json
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          model?: string | null
          org_id?: string
          tip?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_tips_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_preferences: {
        Row: {
          novidades: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          novidades?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          novidades?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_sends: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          provider_id: string | null
          ref: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          provider_id?: string | null
          ref: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          provider_id?: string | null
          ref?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      highlights: {
        Row: {
          created_at: string
          highlight_type: string
          id: string
          meeting_id: string
          org_id: string
          speaker: string | null
          text: string
          timestamp_end: number | null
          timestamp_start: number | null
        }
        Insert: {
          created_at?: string
          highlight_type: string
          id?: string
          meeting_id: string
          org_id: string
          speaker?: string | null
          text: string
          timestamp_end?: number | null
          timestamp_start?: number | null
        }
        Update: {
          created_at?: string
          highlight_type?: string
          id?: string
          meeting_id?: string
          org_id?: string
          speaker?: string | null
          text?: string
          timestamp_end?: number | null
          timestamp_start?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "highlights_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "highlights_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_documents: {
        Row: {
          area: string
          category: string | null
          created_at: string
          doc_type: string
          extracted_content: string | null
          file_url: string | null
          id: string
          org_id: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          area?: string
          category?: string | null
          created_at?: string
          doc_type: string
          extracted_content?: string | null
          file_url?: string | null
          id?: string
          org_id?: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          area?: string
          category?: string | null
          created_at?: string
          doc_type?: string
          extracted_content?: string | null
          file_url?: string | null
          id?: string
          org_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_items: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          item_type: string
          metadata: Json | null
          name: string
          org_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          item_type: string
          metadata?: Json | null
          name: string
          org_id?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          item_type?: string
          metadata?: Json | null
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_profiles: {
        Row: {
          company_profile: string | null
          context: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          objections: string[]
          org_id: string
          pains: string[]
          role: string | null
          segment: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          company_profile?: string | null
          context?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          objections?: string[]
          org_id: string
          pains?: string[]
          role?: string | null
          segment?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          company_profile?: string | null
          context?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          objections?: string[]
          org_id?: string
          pains?: string[]
          role?: string | null
          segment?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      live_tips: {
        Row: {
          acao: string | null
          categoria: string
          emitted_at: string
          fonte_kb_id: string | null
          id: string
          meeting_id: string
          org_id: string
          titulo: string
          urgencia: string
        }
        Insert: {
          acao?: string | null
          categoria: string
          emitted_at?: string
          fonte_kb_id?: string | null
          id?: string
          meeting_id: string
          org_id: string
          titulo: string
          urgencia?: string
        }
        Update: {
          acao?: string | null
          categoria?: string
          emitted_at?: string
          fonte_kb_id?: string | null
          id?: string
          meeting_id?: string
          org_id?: string
          titulo?: string
          urgencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_tips_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_bot_prefs: {
        Row: {
          modo: string
          org_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          modo?: string
          org_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          modo?: string
          org_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_bot_prefs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_bots: {
        Row: {
          attendees: Json | null
          automatico: boolean
          calendar_event_id: string | null
          copia_detalhe: string | null
          copia_em: string | null
          copia_lease: string | null
          copia_offset: number
          copia_status: string | null
          copia_tamanho: number | null
          copia_tentativas: number
          copia_upload_url: string | null
          created_at: string
          duracao_segundos: number | null
          escolha: string | null
          id: string
          lead_company: string | null
          lead_email: string | null
          lead_name: string | null
          meeting_id: string | null
          meeting_type: string | null
          meeting_url: string
          org_id: string
          provider: string
          provider_bot_id: string | null
          start_at: string | null
          status: string
          status_detail: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          attendees?: Json | null
          automatico?: boolean
          calendar_event_id?: string | null
          copia_detalhe?: string | null
          copia_em?: string | null
          copia_lease?: string | null
          copia_offset?: number
          copia_status?: string | null
          copia_tamanho?: number | null
          copia_tentativas?: number
          copia_upload_url?: string | null
          created_at?: string
          duracao_segundos?: number | null
          escolha?: string | null
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          meeting_id?: string | null
          meeting_type?: string | null
          meeting_url: string
          org_id: string
          provider?: string
          provider_bot_id?: string | null
          start_at?: string | null
          status?: string
          status_detail?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attendees?: Json | null
          automatico?: boolean
          calendar_event_id?: string | null
          copia_detalhe?: string | null
          copia_em?: string | null
          copia_lease?: string | null
          copia_offset?: number
          copia_status?: string | null
          copia_tamanho?: number | null
          copia_tentativas?: number
          copia_upload_url?: string | null
          created_at?: string
          duracao_segundos?: number | null
          escolha?: string | null
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          meeting_id?: string | null
          meeting_type?: string | null
          meeting_url?: string
          org_id?: string
          provider?: string
          provider_bot_id?: string | null
          start_at?: string | null
          status?: string
          status_detail?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_bots_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_bots_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_types: {
        Row: {
          analysis_template_id: string | null
          created_at: string
          id: string
          is_active: boolean
          key: string
          label: string
          org_id: string
          prompt_context: string | null
          roteiro: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          analysis_template_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          label: string
          org_id: string
          prompt_context?: string | null
          roteiro?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          analysis_template_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          label?: string
          org_id?: string
          prompt_context?: string | null
          roteiro?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_types_analysis_template_id_fkey"
            columns: ["analysis_template_id"]
            isOneToOne: false
            referencedRelation: "analysis_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_types_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          attendees: Json | null
          calendar_event_id: string | null
          created_at: string
          crm_deal_id: string | null
          crm_deal_name: string | null
          crm_linked_at: string | null
          crm_linked_by: string | null
          crm_provider: string | null
          duration_seconds: number | null
          error_message: string | null
          extensao_versao: string | null
          faixa_cliente_url: string | null
          faixa_vendedor_url: string | null
          file_type: string | null
          file_url: string | null
          gravou_tela: boolean | null
          id: string
          lead_company: string | null
          lead_email: string | null
          lead_name: string | null
          meeting_bot_id: string | null
          meeting_date: string | null
          meeting_type: string | null
          meeting_url: string | null
          org_id: string
          overall_score: number | null
          seller_id: string
          share_enabled: boolean
          share_expires_at: string | null
          share_revoked_at: string | null
          share_token: string | null
          shared_by: string | null
          status: string
          team_id: string | null
          temperature: string | null
          title: string
          updated_at: string
          youtube_url: string | null
        }
        Insert: {
          attendees?: Json | null
          calendar_event_id?: string | null
          created_at?: string
          crm_deal_id?: string | null
          crm_deal_name?: string | null
          crm_linked_at?: string | null
          crm_linked_by?: string | null
          crm_provider?: string | null
          duration_seconds?: number | null
          error_message?: string | null
          extensao_versao?: string | null
          faixa_cliente_url?: string | null
          faixa_vendedor_url?: string | null
          file_type?: string | null
          file_url?: string | null
          gravou_tela?: boolean | null
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          meeting_bot_id?: string | null
          meeting_date?: string | null
          meeting_type?: string | null
          meeting_url?: string | null
          org_id?: string
          overall_score?: number | null
          seller_id: string
          share_enabled?: boolean
          share_expires_at?: string | null
          share_revoked_at?: string | null
          share_token?: string | null
          shared_by?: string | null
          status?: string
          team_id?: string | null
          temperature?: string | null
          title: string
          updated_at?: string
          youtube_url?: string | null
        }
        Update: {
          attendees?: Json | null
          calendar_event_id?: string | null
          created_at?: string
          crm_deal_id?: string | null
          crm_deal_name?: string | null
          crm_linked_at?: string | null
          crm_linked_by?: string | null
          crm_provider?: string | null
          duration_seconds?: number | null
          error_message?: string | null
          extensao_versao?: string | null
          faixa_cliente_url?: string | null
          faixa_vendedor_url?: string | null
          file_type?: string | null
          file_url?: string | null
          gravou_tela?: boolean | null
          id?: string
          lead_company?: string | null
          lead_email?: string | null
          lead_name?: string | null
          meeting_bot_id?: string | null
          meeting_date?: string | null
          meeting_type?: string | null
          meeting_url?: string | null
          org_id?: string
          overall_score?: number | null
          seller_id?: string
          share_enabled?: boolean
          share_expires_at?: string | null
          share_revoked_at?: string | null
          share_token?: string | null
          shared_by?: string | null
          status?: string
          team_id?: string | null
          temperature?: string | null
          title?: string
          updated_at?: string
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meetings_meeting_bot_id_fkey"
            columns: ["meeting_bot_id"]
            isOneToOne: false
            referencedRelation: "meeting_bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_types: {
        Row: {
          allows_item_selection: boolean
          created_at: string
          id: string
          instructions: string | null
          is_active: boolean
          key: string
          label: string
          org_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          allows_item_selection?: boolean
          created_at?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          key: string
          label: string
          org_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          allows_item_selection?: boolean
          created_at?: string
          id?: string
          instructions?: string | null
          is_active?: boolean
          key?: string
          label?: string
          org_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_types_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_settings: {
        Row: {
          ai_provider: string | null
          argument_audiences: Json
          argument_context_fields: Json
          created_at: string
          org_id: string
          retention_days: number | null
          share_default_ttl_days: number
          sharing_enabled: boolean
          updated_at: string
        }
        Insert: {
          ai_provider?: string | null
          argument_audiences?: Json
          argument_context_fields?: Json
          created_at?: string
          org_id: string
          retention_days?: number | null
          share_default_ttl_days?: number
          sharing_enabled?: boolean
          updated_at?: string
        }
        Update: {
          ai_provider?: string | null
          argument_audiences?: Json
          argument_context_fields?: Json
          created_at?: string
          org_id?: string
          retention_days?: number | null
          share_default_ttl_days?: number
          sharing_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_settings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_branding: {
        Row: {
          accent_hsl: string
          favicon_url: string | null
          login_headline: string | null
          login_subheadline: string | null
          logo_dark_url: string | null
          logo_url: string | null
          org_id: string
          primary_fg_hsl: string
          primary_hsl: string
          product_name: string
          sidebar_hsl: string
          support_email: string | null
          updated_at: string
        }
        Insert: {
          accent_hsl?: string
          favicon_url?: string | null
          login_headline?: string | null
          login_subheadline?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          org_id: string
          primary_fg_hsl?: string
          primary_hsl?: string
          product_name?: string
          sidebar_hsl?: string
          support_email?: string | null
          updated_at?: string
        }
        Update: {
          accent_hsl?: string
          favicon_url?: string | null
          login_headline?: string | null
          login_subheadline?: string | null
          logo_dark_url?: string | null
          logo_url?: string | null
          org_id?: string
          primary_fg_hsl?: string
          primary_hsl?: string
          product_name?: string
          sidebar_hsl?: string
          support_email?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_branding_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          team_id: string | null
          token: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string | null
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invites_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          custom_domain: string | null
          demo_ends_at: string | null
          id: string
          locale: string
          name: string
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          custom_domain?: string | null
          demo_ends_at?: string | null
          id?: string
          locale?: string
          name: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_domain?: string | null
          demo_ends_at?: string | null
          id?: string
          locale?: string
          name?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      pain_categories: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          label: string
          org_id: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          label: string
          org_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          label?: string
          org_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "pain_categories_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      pain_items: {
        Row: {
          category_id: string
          created_at: string
          id: string
          label: string
          org_id: string
          sort_order: number
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          label: string
          org_id: string
          sort_order?: number
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          label?: string
          org_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "pain_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "pain_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pain_items_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          features: Json
          id: string
          interval: string
          is_active: boolean
          is_public: boolean
          key: string
          limits: Json
          name: string
          price_cents: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          features?: Json
          id?: string
          interval?: string
          is_active?: boolean
          is_public?: boolean
          key: string
          limits?: Json
          name: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          features?: Json
          id?: string
          interval?: string
          is_active?: boolean
          is_public?: boolean
          key?: string
          limits?: Json
          name?: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          note: string | null
          support_can_edit: boolean
          support_org_id: string | null
          support_until: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          note?: string | null
          support_can_edit?: boolean
          support_org_id?: string | null
          support_until?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          support_can_edit?: boolean
          support_org_id?: string | null
          support_until?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_support_org_id_fkey"
            columns: ["support_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_custos_precos: {
        Row: {
          id: number
          precos: Json
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          precos?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          precos?: Json
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      product_update_views: {
        Row: {
          update_id: string
          user_id: string
          viewed_at: string
        }
        Insert: {
          update_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          update_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_update_views_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "product_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      product_updates: {
        Row: {
          audience: string[]
          body: string
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_path: string | null
          emailed_at: string | null
          id: string
          image_url: string | null
          published_at: string | null
          source: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          audience?: string[]
          body: string
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_path?: string | null
          emailed_at?: string | null
          id?: string
          image_url?: string | null
          published_at?: string | null
          source?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string[]
          body?: string
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_path?: string | null
          emailed_at?: string | null
          id?: string
          image_url?: string | null
          published_at?: string | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          extensao_versao: string | null
          extensao_vista_em: string | null
          full_name: string | null
          id: string
          org_id: string | null
          team_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          extensao_versao?: string | null
          extensao_vista_em?: string | null
          full_name?: string | null
          id?: string
          org_id?: string | null
          team_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          extensao_versao?: string | null
          extensao_vista_em?: string | null
          full_name?: string | null
          id?: string
          org_id?: string | null
          team_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      reserved_slugs: {
        Row: {
          slug: string
        }
        Insert: {
          slug: string
        }
        Update: {
          slug?: string
        }
        Relationships: []
      }
      roleplay_messages: {
        Row: {
          audio_path: string | null
          content: string
          created_at: string
          id: string
          org_id: string
          role: string
          session_id: string
        }
        Insert: {
          audio_path?: string | null
          content: string
          created_at?: string
          id?: string
          org_id?: string
          role: string
          session_id: string
        }
        Update: {
          audio_path?: string | null
          content?: string
          created_at?: string
          id?: string
          org_id?: string
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roleplay_messages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roleplay_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "roleplay_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      roleplay_sessions: {
        Row: {
          created_at: string
          difficulty: string
          ended_at: string | null
          feedback: Json | null
          focus_pain: string | null
          id: string
          meeting_type: string | null
          org_id: string
          overall_score: number | null
          persona: Json
          scenario: string | null
          status: string
          temperature: string | null
          training_mode: string | null
          turn_count: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          difficulty?: string
          ended_at?: string | null
          feedback?: Json | null
          focus_pain?: string | null
          id?: string
          meeting_type?: string | null
          org_id?: string
          overall_score?: number | null
          persona: Json
          scenario?: string | null
          status?: string
          temperature?: string | null
          training_mode?: string | null
          turn_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          ended_at?: string | null
          feedback?: Json | null
          focus_pain?: string | null
          id?: string
          meeting_type?: string | null
          org_id?: string
          overall_score?: number | null
          persona?: Json
          scenario?: string | null
          status?: string
          temperature?: string | null
          training_mode?: string | null
          turn_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roleplay_sessions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      site_leads: {
        Row: {
          created_at: string
          email: string
          empresa: string
          id: string
          interesse: string
          ip: string | null
          mensagem: string | null
          origem: string | null
          plano: string | null
          user_agent: string | null
          usuarios: number | null
        }
        Insert: {
          created_at?: string
          email: string
          empresa: string
          id?: string
          interesse?: string
          ip?: string | null
          mensagem?: string | null
          origem?: string | null
          plano?: string | null
          user_agent?: string | null
          usuarios?: number | null
        }
        Update: {
          created_at?: string
          email?: string
          empresa?: string
          id?: string
          interesse?: string
          ip?: string | null
          mensagem?: string | null
          origem?: string | null
          plano?: string | null
          user_agent?: string | null
          usuarios?: number | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string
          current_period_start: string
          external_customer_id: string | null
          external_subscription_id: string | null
          id: string
          org_id: string
          plan_id: string
          seats: number | null
          status: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          external_customer_id?: string | null
          external_subscription_id?: string | null
          id?: string
          org_id: string
          plan_id: string
          seats?: number | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          external_customer_id?: string | null
          external_subscription_id?: string | null
          id?: string
          org_id?: string
          plan_id?: string
          seats?: number | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          org_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          org_id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transcription_segments: {
        Row: {
          created_at: string
          end_ms: number | null
          id: string
          is_final: boolean
          meeting_id: string
          org_id: string
          speaker: string | null
          start_ms: number | null
          text: string
        }
        Insert: {
          created_at?: string
          end_ms?: number | null
          id?: string
          is_final?: boolean
          meeting_id: string
          org_id: string
          speaker?: string | null
          start_ms?: number | null
          text: string
        }
        Update: {
          created_at?: string
          end_ms?: number | null
          id?: string
          is_final?: boolean
          meeting_id?: string
          org_id?: string
          speaker?: string | null
          start_ms?: number | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcription_segments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      transcriptions: {
        Row: {
          created_at: string
          full_text: string
          id: string
          language: string | null
          meeting_id: string
          org_id: string
          speakers: Json | null
        }
        Insert: {
          created_at?: string
          full_text: string
          id?: string
          language?: string | null
          meeting_id: string
          org_id: string
          speakers?: Json | null
        }
        Update: {
          created_at?: string
          full_text?: string
          id?: string
          language?: string | null
          meeting_id?: string
          org_id?: string
          speakers?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "transcriptions_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          metric: string
          org_id: string
          period_start: string
          total: number
          updated_at: string
        }
        Insert: {
          metric: string
          org_id: string
          period_start: string
          total?: number
          updated_at?: string
        }
        Update: {
          metric?: string
          org_id?: string
          period_start?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_counters_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_onboarding: {
        Row: {
          completed_steps: string[]
          org_id: string
          tour_done_at: string | null
          updated_at: string
          user_id: string
          welcome_seen_at: string | null
        }
        Insert: {
          completed_steps?: string[]
          org_id?: string
          tour_done_at?: string | null
          updated_at?: string
          user_id: string
          welcome_seen_at?: string | null
        }
        Update: {
          completed_steps?: string[]
          org_id?: string
          tour_done_at?: string | null
          updated_at?: string
          user_id?: string
          welcome_seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_onboarding_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          org_id: string
          role: Database["public"]["Enums"]["app_role"]
          team_id: string | null
          user_id: string
        }
        Insert: {
          id?: string
          org_id: string
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string | null
          user_id: string
        }
        Update: {
          id?: string
          org_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          team_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invite: {
        Args: { _email: string; _token: string; _user_id: string }
        Returns: string
      }
      branding_for_host: {
        Args: { _domain?: string; _slug: string }
        Returns: Json
      }
      check_org_quota: {
        Args: { _metric: string; _org_id: string; _requested?: number }
        Returns: boolean
      }
      current_org_id: { Args: never; Returns: string }
      get_user_team_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_status: { Args: { _token: string }; Returns: Json }
      is_platform_admin: { Args: { _user_id?: string }; Returns: boolean }
      knowledge_docs_preview: {
        Args: { _area?: string; _chars?: number; _org_id: string }
        Returns: {
          category: string
          preview: string
          title: string
        }[]
      }
      membro_da_empresa_atual: { Args: { _user_id: string }; Returns: boolean }
      minhas_empresas: {
        Args: never
        Returns: {
          ativa: boolean
          nome: string
          org_id: string
          papel: string
          slug: string
        }[]
      }
      org_is_active: { Args: { _org_id: string }; Returns: boolean }
      org_quota_status: { Args: { _org_id: string }; Returns: Json }
      org_usage: { Args: { _metric: string; _org_id: string }; Returns: number }
      pending_invites_for_email: {
        Args: { _email: string }
        Returns: {
          empresa: string
          expires_at: string
          token: string
        }[]
      }
      platform_activity: {
        Args: {
          _ate: string
          _desde: string
          _email?: string
          _limite?: number
          _offset?: number
          _org?: string
          _tipo?: string
        }
        Returns: {
          detalhe: string
          em: string
          email: string
          nome: string
          org_id: string
          org_nome: string
          ref: string
          tipo: string
          titulo: string
          user_id: string
        }[]
      }
      platform_activity_people: {
        Args: { _ate: string; _desde: string }
        Returns: {
          analises: number
          assistente: number
          custo: number
          email: string
          erros: number
          extensao_versao: string
          extensao_vista_em: string
          logins: number
          nome: string
          org_id: string
          org_nome: string
          papel: string
          reunioes: number
          treinos: number
          ultima_atividade: string
          ultimo_login: string
          user_id: string
        }[]
      }
      platform_org_people: {
        Args: never
        Returns: {
          created_at: string
          email: string
          full_name: string
          last_sign_in_at: string
          must_change_password: boolean
          org_id: string
          role: string
          user_id: string
        }[]
      }
      platform_support_enter: {
        Args: { _edit?: boolean; _org_id: string }
        Returns: string
      }
      platform_support_exit: { Args: never; Returns: undefined }
      platform_support_session: {
        Args: never
        Returns: {
          can_edit: boolean
          org_id: string
          org_name: string
          until: string
        }[]
      }
      platform_user_id_by_email: { Args: { _email: string }; Returns: string }
      platform_uso_apis: {
        Args: { _ate: string; _desde: string }
        Returns: Json
      }
      provision_organization: {
        Args: {
          _name: string
          _plan_key?: string
          _product_name?: string
          _slug: string
        }
        Returns: string
      }
      registrar_extensao: { Args: { _versao: string }; Returns: undefined }
      support_org_id: { Args: never; Returns: string }
      support_read_only: { Args: never; Returns: boolean }
      trocar_empresa: { Args: { _org_id: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "gestor" | "vendedor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "gestor", "vendedor"],
    },
  },
} as const
