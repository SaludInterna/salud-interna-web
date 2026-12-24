
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "clinic_settings": {
                  Row: {
                    "address": string | null,"clinic_name": string,"id": number,"phone_number": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"clinic_name"?: string,"id"?: number,"phone_number"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"clinic_name"?: string,"id"?: number,"phone_number"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "clinic_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"consultations": {
                  Row: {
                    "abdomen": string | null,"attitude": string | null,"cardiac_frequency": number | null,"chief_complaint": string | null,"clinical_impression": string | null,"consultation_date": string,"created_at": string,"created_by": string,"diagnosis": string | null,"diastolic_bp": number | null,"extremities": string | null,"finalized_at": string | null,"genitourinary": string | null,"head_and_neck": string | null,"height": number | null,"id": string,"neurological": string | null,"oxygen_saturation": number | null,"patient_id": string,"rectal": string | null,"respiratory_frequency": number | null,"status": string,"systolic_bp": number | null,"temperature": number | null,"thorax": string | null,"updated_at": string,"updated_by": string,"weight": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "abdomen"?: string | null,"attitude"?: string | null,"cardiac_frequency"?: number | null,"chief_complaint"?: string | null,"clinical_impression"?: string | null,"consultation_date"?: string,"created_at"?: string,"created_by": string,"diagnosis"?: string | null,"diastolic_bp"?: number | null,"extremities"?: string | null,"finalized_at"?: string | null,"genitourinary"?: string | null,"head_and_neck"?: string | null,"height"?: number | null,"id"?: string,"neurological"?: string | null,"oxygen_saturation"?: number | null,"patient_id": string,"rectal"?: string | null,"respiratory_frequency"?: number | null,"status"?: string,"systolic_bp"?: number | null,"temperature"?: number | null,"thorax"?: string | null,"updated_at"?: string,"updated_by": string,"weight"?: number | null
                  }
                  Update: {
                    "abdomen"?: string | null,"attitude"?: string | null,"cardiac_frequency"?: number | null,"chief_complaint"?: string | null,"clinical_impression"?: string | null,"consultation_date"?: string,"created_at"?: string,"created_by"?: string,"diagnosis"?: string | null,"diastolic_bp"?: number | null,"extremities"?: string | null,"finalized_at"?: string | null,"genitourinary"?: string | null,"head_and_neck"?: string | null,"height"?: number | null,"id"?: string,"neurological"?: string | null,"oxygen_saturation"?: number | null,"patient_id"?: string,"rectal"?: string | null,"respiratory_frequency"?: number | null,"status"?: string,"systolic_bp"?: number | null,"temperature"?: number | null,"thorax"?: string | null,"updated_at"?: string,"updated_by"?: string,"weight"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "consultations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultations_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consultations_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follow_up_consultations": {
                  Row: {
                    "cardiac_frequency": number | null,"clinical_impression": string | null,"consultation_date": string,"consultation_id": string,"created_at": string,"created_by": string,"diagnosis": string | null,"diastolic_bp": number | null,"finalized_at": string | null,"height": number | null,"id": string,"objective_data": string | null,"oxygen_saturation": number | null,"patient_id": string,"respiratory_frequency": number | null,"status": string,"subjective_data": string | null,"systolic_bp": number | null,"temperature": number | null,"updated_at": string,"updated_by": string,"weight": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cardiac_frequency"?: number | null,"clinical_impression"?: string | null,"consultation_date"?: string,"consultation_id": string,"created_at"?: string,"created_by": string,"diagnosis"?: string | null,"diastolic_bp"?: number | null,"finalized_at"?: string | null,"height"?: number | null,"id"?: string,"objective_data"?: string | null,"oxygen_saturation"?: number | null,"patient_id": string,"respiratory_frequency"?: number | null,"status"?: string,"subjective_data"?: string | null,"systolic_bp"?: number | null,"temperature"?: number | null,"updated_at"?: string,"updated_by": string,"weight"?: number | null
                  }
                  Update: {
                    "cardiac_frequency"?: number | null,"clinical_impression"?: string | null,"consultation_date"?: string,"consultation_id"?: string,"created_at"?: string,"created_by"?: string,"diagnosis"?: string | null,"diastolic_bp"?: number | null,"finalized_at"?: string | null,"height"?: number | null,"id"?: string,"objective_data"?: string | null,"oxygen_saturation"?: number | null,"patient_id"?: string,"respiratory_frequency"?: number | null,"status"?: string,"subjective_data"?: string | null,"systolic_bp"?: number | null,"temperature"?: number | null,"updated_at"?: string,"updated_by"?: string,"weight"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "follow_up_consultations_consultation_id_fkey"
      columns: ["consultation_id"]
isOneToOne: false
      referencedRelation: "consultations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_up_consultations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_up_consultations_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follow_up_consultations_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"past_medical_history": {
                  Row: {
                    "alcohol_use": string | null,"allergies": string | null,"created_at": string,"family_history": string | null,"gynecological_history": string | null,"id": string,"medical_history": string | null,"patient_id": string,"substance_use": string | null,"surgical_history": string | null,"tobacco_use": string | null,"traumatic_history": string | null,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alcohol_use"?: string | null,"allergies"?: string | null,"created_at"?: string,"family_history"?: string | null,"gynecological_history"?: string | null,"id"?: string,"medical_history"?: string | null,"patient_id": string,"substance_use"?: string | null,"surgical_history"?: string | null,"tobacco_use"?: string | null,"traumatic_history"?: string | null,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "alcohol_use"?: string | null,"allergies"?: string | null,"created_at"?: string,"family_history"?: string | null,"gynecological_history"?: string | null,"id"?: string,"medical_history"?: string | null,"patient_id"?: string,"substance_use"?: string | null,"surgical_history"?: string | null,"tobacco_use"?: string | null,"traumatic_history"?: string | null,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "past_medical_history_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: true
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "past_medical_history_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"patients": {
                  Row: {
                    "active": boolean,"birth_date": string,"created_at": string,"created_by": string,"dpi": string | null,"email": string | null,"emergency_contact1_name": string | null,"emergency_contact1_phone": string | null,"emergency_contact2_name": string | null,"emergency_contact2_phone": string | null,"gender": string,"given_name": string,"id": string,"last_name": string,"phone_number": string | null,"record_number": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"birth_date": string,"created_at"?: string,"created_by": string,"dpi"?: string | null,"email"?: string | null,"emergency_contact1_name"?: string | null,"emergency_contact1_phone"?: string | null,"emergency_contact2_name"?: string | null,"emergency_contact2_phone"?: string | null,"gender": string,"given_name": string,"id"?: string,"last_name": string,"phone_number"?: string | null,"record_number"?: string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "active"?: boolean,"birth_date"?: string,"created_at"?: string,"created_by"?: string,"dpi"?: string | null,"email"?: string | null,"emergency_contact1_name"?: string | null,"emergency_contact1_phone"?: string | null,"emergency_contact2_name"?: string | null,"emergency_contact2_phone"?: string | null,"gender"?: string,"given_name"?: string,"id"?: string,"last_name"?: string,"phone_number"?: string | null,"record_number"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patients_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patients_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "consultation_id": string | null,"created_at": string,"created_by": string,"exams_medical_imaging": string | null,"finalized_at": string | null,"follow_up_consultation_id": string | null,"id": string,"patient_id": string,"plan_date": string,"share_token": string | null,"share_token_generated_at": string | null,"status": string,"therapeutic_prescription": string | null,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consultation_id"?: string | null,"created_at"?: string,"created_by": string,"exams_medical_imaging"?: string | null,"finalized_at"?: string | null,"follow_up_consultation_id"?: string | null,"id"?: string,"patient_id": string,"plan_date"?: string,"share_token"?: string | null,"share_token_generated_at"?: string | null,"status"?: string,"therapeutic_prescription"?: string | null,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "consultation_id"?: string | null,"created_at"?: string,"created_by"?: string,"exams_medical_imaging"?: string | null,"finalized_at"?: string | null,"follow_up_consultation_id"?: string | null,"id"?: string,"patient_id"?: string,"plan_date"?: string,"share_token"?: string | null,"share_token_generated_at"?: string | null,"status"?: string,"therapeutic_prescription"?: string | null,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plans_consultation_id_fkey"
      columns: ["consultation_id"]
isOneToOne: false
      referencedRelation: "consultations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plans_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plans_follow_up_consultation_id_fkey"
      columns: ["follow_up_consultation_id"]
isOneToOne: false
      referencedRelation: "follow_up_consultations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plans_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plans_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"record_revisions": {
                  Row: {
                    "changed_fields": (string)[],"edit_reason": string | null,"edited_at": string,"edited_by": string,"entity_id": string,"entity_type": string,"id": string,"patient_id": string,"previous_snapshot": NonNullable<Json>,"version_number": number
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_fields": (string)[],"edit_reason"?: string | null,"edited_at"?: string,"edited_by": string,"entity_id": string,"entity_type": string,"id"?: string,"patient_id": string,"previous_snapshot": NonNullable<Json>,"version_number": number
                  }
                  Update: {
                    "changed_fields"?: (string)[],"edit_reason"?: string | null,"edited_at"?: string,"edited_by"?: string,"entity_id"?: string,"entity_type"?: string,"id"?: string,"patient_id"?: string,"previous_snapshot"?: NonNullable<Json>,"version_number"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "record_revisions_edited_by_fkey"
      columns: ["edited_by"]
isOneToOne: false
      referencedRelation: "staff_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_revisions_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_profiles": {
                  Row: {
                    "colegiado_number": string | null,"created_at": string,"email": string,"full_name": string | null,"id": string,"role": string | null,"specialty": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "colegiado_number"?: string | null,"created_at"?: string,"email": string,"full_name"?: string | null,"id": string,"role"?: string | null,"specialty"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "colegiado_number"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string | null,"id"?: string,"role"?: string | null,"specialty"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_patient_with_history":
{ Args: { "p_history"?: Json,"p_patient": Json }; Returns: Json
                           },
"generate_share_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_public_plan_by_token":
{ Args: { "p_token": string }; Returns: {
              "clinic_address": string,"clinic_name": string,"clinic_phone": string,"consultation_date": string,"doctor_colegiado_number": string,"doctor_full_name": string,"doctor_specialty": string,"exams_medical_imaging": string,"patient_age_months": number,"patient_age_years": number,"patient_given_name": string,"patient_last_name": string,"patient_record_number": string,"plan_id": string,"therapeutic_prescription": string
            }[]
                           },
"is_active_doctor":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_active_sysadmin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"regenerate_plan_share_token":
{ Args: { "p_plan_id": string }; Returns: {
              "plan_id": string,"share_token": string,"share_token_generated_at": string
            }[]
                           },
"save_consultation_with_plan":
{ Args: { "p_consultation": Json,"p_consultation_id"?: string,"p_patient_id": string,"p_plan": Json,"p_status"?: string }; Returns: Json
                           },
"save_follow_up_with_plan":
{ Args: { "p_consultation_id": string,"p_follow_up": Json,"p_follow_up_id"?: string,"p_patient_id": string,"p_plan": Json,"p_status"?: string }; Returns: Json
                           },
"update_finalized_clinical_record":
{ Args: { "p_edit_reason"?: string,"p_entity_id": string,"p_entity_type": string,"p_payload": Json }; Returns: Json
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
  "public": {
          Enums: {
            
          }
        }
} as const
