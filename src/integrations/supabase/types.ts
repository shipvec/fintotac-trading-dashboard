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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      account_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          practice_account_id: string
          read_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          practice_account_id: string
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          practice_account_id?: string
          read_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_notifications_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      balance_adjustments: {
        Row: {
          admin_id: string
          amount: number
          balance_after: number
          balance_before: number
          created_at: string
          id: string
          practice_account_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          balance_after: number
          balance_before: number
          created_at?: string
          id: string
          practice_account_id: string
          reason: string
        }
        Update: {
          admin_id?: string
          amount?: number
          balance_after?: number
          balance_before?: number
          created_at?: string
          id?: string
          practice_account_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_adjustments_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      direction_settings: {
        Row: {
          id: boolean
          max_stake: number | null
          min_stake: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          max_stake?: number | null
          min_stake?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          max_stake?: number | null
          min_stake?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      direction_trades: {
        Row: {
          approved_by: string | null
          declared_by: string | null
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price: number | null
          expires_at: string
          id: string
          opened_at: string
          payout: number
          payout_approved_at: string | null
          payout_rate: number
          practice_account_id: string
          settled_at: string | null
          stake: number
          started_at: string | null
          started_by: string | null
          status: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          declared_by?: string | null
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price?: number | null
          expires_at: string
          id: string
          opened_at?: string
          payout?: number
          payout_approved_at?: string | null
          payout_rate: number
          practice_account_id: string
          settled_at?: string | null
          stake: number
          started_at?: string | null
          started_by?: string | null
          status?: string
          symbol: string
        }
        Update: {
          approved_by?: string | null
          declared_by?: string | null
          direction?: string
          duration_seconds?: number
          entry_price?: number
          exit_price?: number | null
          expires_at?: string
          id?: string
          opened_at?: string
          payout?: number
          payout_approved_at?: string | null
          payout_rate?: number
          practice_account_id?: string
          settled_at?: string | null
          stake?: number
          started_at?: string | null
          started_by?: string | null
          status?: string
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "direction_trades_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      funding_requests: {
        Row: {
          amount: number
          created_at: string
          environment: string | null
          id: string
          method: string
          practice_account_id: string
          reference: string | null
          resolved_at: string | null
          status: string
          stripe_session_id: string | null
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          environment?: string | null
          id?: string
          method: string
          practice_account_id: string
          reference?: string | null
          resolved_at?: string | null
          status?: string
          stripe_session_id?: string | null
          vendor_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          environment?: string | null
          id?: string
          method?: string
          practice_account_id?: string
          reference?: string | null
          resolved_at?: string | null
          status?: string
          stripe_session_id?: string | null
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "funding_requests_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funding_requests_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "p2p_vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      funding_settings: {
        Row: {
          id: boolean
          max_amount: number
          min_amount: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          max_amount?: number
          min_amount?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          max_amount?: number
          min_amount?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      member_verifications: {
        Row: {
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      p2p_vendors: {
        Row: {
          contact: string
          created_at: string
          id: string
          is_active: boolean
          max_amount: number
          min_amount: number
          name: string
          payment_methods: string
          picture_path: string | null
        }
        ComputedFields: never
        Insert: {
          contact: string
          created_at?: string
          id?: string
          is_active?: boolean
          max_amount: number
          min_amount: number
          name: string
          payment_methods: string
          picture_path?: string | null
        }
        Update: {
          contact?: string
          created_at?: string
          id?: string
          is_active?: boolean
          max_amount?: number
          min_amount?: number
          name?: string
          payment_methods?: string
          picture_path?: string | null
        }
        Relationships: []
      }
      practice_accounts: {
        Row: {
          cash: number
          created_at: string
          id: string
          session_hash: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cash?: number
          created_at?: string
          id?: string
          session_hash: string
          user_id?: string | null
        }
        Update: {
          cash?: number
          created_at?: string
          id?: string
          session_hash?: string
          user_id?: string | null
        }
        Relationships: []
      }
      practice_holdings: {
        Row: {
          practice_account_id: string
          quantity: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          practice_account_id: string
          quantity?: number
          symbol: string
        }
        Update: {
          practice_account_id?: string
          quantity?: number
          symbol?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_holdings_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_orders: {
        Row: {
          created_at: string
          id: string
          practice_account_id: string
          price: number
          quantity: number
          side: string
          symbol: string
          total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          practice_account_id: string
          price: number
          quantity: number
          side: string
          symbol: string
          total: number
        }
        Update: {
          created_at?: string
          id?: string
          practice_account_id?: string
          price?: number
          quantity?: number
          side?: string
          symbol?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "practice_orders_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_transfers: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          detail: string | null
          id: string
          kind: string
          practice_account_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          detail?: string | null
          id: string
          kind: string
          practice_account_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          detail?: string | null
          id?: string
          kind?: string
          practice_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_transfers_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendor_chat_messages: {
        Row: {
          body: string
          chat_id: string
          created_at: string
          id: string
          picture_path: string | null
          sender: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          chat_id: string
          created_at?: string
          id: string
          picture_path?: string | null
          sender: string
          sender_id: string
        }
        Update: {
          body?: string
          chat_id?: string
          created_at?: string
          id?: string
          picture_path?: string | null
          sender?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "vendor_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      vendor_chats: {
        Row: {
          admin_unread: boolean
          created_at: string
          id: string
          last_message_at: string
          last_preview: string
          member_unread: boolean
          user_id: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          admin_unread?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          last_preview?: string
          member_unread?: boolean
          user_id: string
          vendor_id: string
        }
        Update: {
          admin_unread?: boolean
          created_at?: string
          id?: string
          last_message_at?: string
          last_preview?: string
          member_unread?: boolean
          user_id?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_chats_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "p2p_vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawal_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          payout_details: string
          practice_account_id: string
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id: string
          payout_details: string
          practice_account_id: string
          resolved_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          payout_details?: string
          practice_account_id?: string
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_requests_practice_account_id_fkey"
            columns: ["practice_account_id"]
            isOneToOne: false
            referencedRelation: "practice_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_member_balance: {
        Args: {
          p_account_id: string
          p_admin_id: string
          p_amount: number
          p_reason: string
          p_request_id: string
        }
        Returns: boolean
      }
      admin_records: {
        Args: { p_page: number; p_section: string }
        Returns: Json
      }
      approve_direction_payout: {
        Args: { p_admin_id: string; p_trade_id: string }
        Returns: boolean
      }
      close_funding: {
        Args: { p_request_id: string; p_status: string }
        Returns: boolean
      }
      complete_funding: { Args: { p_request_id: string }; Returns: boolean }
      declare_direction_result: {
        Args: {
          p_admin_id: string
          p_payout_rate: number
          p_trade_id: string
          p_won: boolean
        }
        Returns: boolean
      }
      execute_practice_order: {
        Args: {
          p_account_id: string
          p_order_id: string
          p_price: number
          p_quantity: number
          p_side: string
          p_symbol: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      open_direction_trade: {
        Args: {
          p_account_id: string
          p_direction: string
          p_duration: number
          p_entry_price: number
          p_payout_rate: number
          p_stake: number
          p_symbol: string
          p_trade_id: string
        }
        Returns: undefined
      }
      reject_direction_trade: { Args: { p_trade_id: string }; Returns: boolean }
      request_withdrawal: {
        Args: {
          p_account_id: string
          p_amount: number
          p_details: string
          p_request_id: string
        }
        Returns: undefined
      }
      resolve_withdrawal: {
        Args: { p_paid: boolean; p_request_id: string }
        Returns: boolean
      }
      send_vendor_chat_message: {
        Args: {
          p_body: string
          p_message_id: string
          p_picture_path: string
          p_sender: string
          p_sender_id: string
          p_user_id: string
          p_vendor_id: string
        }
        Returns: boolean
      }
      set_member_verification: {
        Args: { p_admin_id: string; p_status: string; p_user_id: string }
        Returns: boolean
      }
      settle_direction_trade: {
        Args: { p_exit_price: number; p_trade_id: string }
        Returns: string
      }
      start_direction_trade: {
        Args: { p_admin_id: string; p_entry_price: number; p_trade_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
