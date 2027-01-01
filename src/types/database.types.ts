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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      academic_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      admission_wave_counters: {
        Row: {
          admission_wave_id: string
          last_value: number
        }
        ComputedFields: never
        Insert: {
          admission_wave_id: string
          last_value?: number
        }
        Update: {
          admission_wave_id?: string
          last_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "admission_wave_counters_admission_wave_id_fkey"
            columns: ["admission_wave_id"]
            isOneToOne: true
            referencedRelation: "admission_waves"
            referencedColumns: ["id"]
          },
        ]
      }
      admission_waves: {
        Row: {
          academic_year_id: string
          announcement_date: string | null
          created_at: string
          description: string | null
          end_date: string
          id: string
          is_active: boolean
          observation_date: string | null
          quota: number
          registration_fee: number
          semester_id: string | null
          start_date: string
          status: Database["public"]["Enums"]["admission_wave_status"]
          title: string
          updated_at: string
          wave_number: number
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          announcement_date?: string | null
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          is_active?: boolean
          observation_date?: string | null
          quota?: number
          registration_fee?: number
          semester_id?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["admission_wave_status"]
          title: string
          updated_at?: string
          wave_number: number
        }
        Update: {
          academic_year_id?: string
          announcement_date?: string | null
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          is_active?: boolean
          observation_date?: string | null
          quota?: number
          registration_fee?: number
          semester_id?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["admission_wave_status"]
          title?: string
          updated_at?: string
          wave_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "admission_waves_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admission_waves_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          classroom_id: string | null
          content: string
          created_at: string
          created_by: string
          id: string
          published_at: string | null
          status: Database["public"]["Enums"]["publish_status"]
          student_id: string | null
          target_role: Database["public"]["Enums"]["app_role"] | null
          target_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id?: string | null
          content: string
          created_at?: string
          created_by: string
          id?: string
          published_at?: string | null
          status?: Database["public"]["Enums"]["publish_status"]
          student_id?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string | null
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          published_at?: string | null
          status?: Database["public"]["Enums"]["publish_status"]
          student_id?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_submissions: {
        Row: {
          answer_text: string | null
          assignment_id: string
          created_at: string
          feedback: string | null
          file_path: string | null
          file_url: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          score: number | null
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_text?: string | null
          assignment_id: string
          created_at?: string
          feedback?: string | null
          file_path?: string | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          answer_text?: string | null
          assignment_id?: string
          created_at?: string
          feedback?: string | null
          file_path?: string | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_late_submission: boolean
          classroom_id: string
          created_at: string
          description: string
          due_at: string | null
          file_path: string | null
          file_url: string | null
          id: string
          instructions: string | null
          late_tolerance_minutes: number | null
          max_score: number
          semester_id: string
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_late_submission?: boolean
          classroom_id: string
          created_at?: string
          description: string
          due_at?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          instructions?: string | null
          late_tolerance_minutes?: number | null
          max_score?: number
          semester_id: string
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          allow_late_submission?: boolean
          classroom_id?: string
          created_at?: string
          description?: string
          due_at?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          instructions?: string | null
          late_tolerance_minutes?: number | null
          max_score?: number
          semester_id?: string
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_students: {
        Row: {
          classroom_id: string
          created_at: string
          id: string
          joined_at: string
          left_at: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          status?: string
          student_id: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_students_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          description: string | null
          grade_level: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          grade_level: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          grade_level?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      classrooms: {
        Row: {
          academic_year_id: string
          class_id: string
          created_at: string
          facility_id: string | null
          homeroom_teacher_id: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          class_id: string
          created_at?: string
          facility_id?: string | null
          homeroom_teacher_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          class_id?: string
          created_at?: string
          facility_id?: string | null
          homeroom_teacher_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "school_facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_homeroom_teacher_id_fkey"
            columns: ["homeroom_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      cooperative_sale_items: {
        Row: {
          created_at: string
          id: string
          line_cost: number
          line_total: number
          product_category: string
          product_id: string
          product_title: string
          quantity: number
          sale_id: string
          unit_cost: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line_cost?: number
          line_total: number
          product_category?: string
          product_id: string
          product_title: string
          quantity: number
          sale_id: string
          unit_cost?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_cost?: number
          line_total?: number
          product_category?: string
          product_id?: string
          product_title?: string
          quantity?: number
          sale_id?: string
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "cooperative_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooperative_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "cooperative_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      cooperative_sales: {
        Row: {
          amount_paid: number
          buyer_name: string | null
          buyer_type: string
          cashier_id: string | null
          change_amount: number
          created_at: string
          discount_amount: number
          id: string
          notes: string | null
          payment_method: string
          sale_date: string
          sale_number: string
          status: string
          student_id: string | null
          subtotal: number
          teacher_id: string | null
          total_amount: number
          total_cost: number
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          buyer_name?: string | null
          buyer_type?: string
          cashier_id?: string | null
          change_amount?: number
          created_at?: string
          discount_amount?: number
          id?: string
          notes?: string | null
          payment_method?: string
          sale_date?: string
          sale_number: string
          status?: string
          student_id?: string | null
          subtotal?: number
          teacher_id?: string | null
          total_amount?: number
          total_cost?: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount_paid?: number
          buyer_name?: string | null
          buyer_type?: string
          cashier_id?: string | null
          change_amount?: number
          created_at?: string
          discount_amount?: number
          id?: string
          notes?: string | null
          payment_method?: string
          sale_date?: string
          sale_number?: string
          status?: string
          student_id?: string | null
          subtotal?: number
          teacher_id?: string | null
          total_amount?: number
          total_cost?: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cooperative_sales_cashier_id_fkey"
            columns: ["cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooperative_sales_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooperative_sales_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cooperative_sales_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      extracurricular_attendances: {
        Row: {
          academic_year_id: string
          attendance_date: string
          created_at: string
          extracurricular_id: string
          id: string
          notes: string | null
          recorded_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          attendance_date: string
          created_at?: string
          extracurricular_id: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          attendance_date?: string
          created_at?: string
          extracurricular_id?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extracurricular_attendances_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_attendances_extracurricular_id_fkey"
            columns: ["extracurricular_id"]
            isOneToOne: false
            referencedRelation: "extracurriculars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_attendances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_attendances_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      extracurricular_members: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string | null
          extracurricular_id: string
          id: string
          is_active: boolean
          joined_at: string
          notes: string | null
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by?: string | null
          extracurricular_id: string
          id?: string
          is_active?: boolean
          joined_at?: string
          notes?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string | null
          extracurricular_id?: string
          id?: string
          is_active?: boolean
          joined_at?: string
          notes?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extracurricular_members_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_members_extracurricular_id_fkey"
            columns: ["extracurricular_id"]
            isOneToOne: false
            referencedRelation: "extracurriculars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurricular_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      extracurriculars: {
        Row: {
          category: string
          coach_name: string | null
          coach_teacher_id: string | null
          cover_alt: string | null
          cover_path: string | null
          cover_position: string | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: string
          facility_id: string | null
          icon_key: string
          id: string
          is_active: boolean
          location: string | null
          name: string
          quota: number | null
          schedule_text: string
          show_on_public: boolean
          slug: string
          sort_order: number
          target_grades: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          coach_name?: string | null
          coach_teacher_id?: string | null
          cover_alt?: string | null
          cover_path?: string | null
          cover_position?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description: string
          facility_id?: string | null
          icon_key?: string
          id?: string
          is_active?: boolean
          location?: string | null
          name: string
          quota?: number | null
          schedule_text: string
          show_on_public?: boolean
          slug: string
          sort_order?: number
          target_grades: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          coach_name?: string | null
          coach_teacher_id?: string | null
          cover_alt?: string | null
          cover_path?: string | null
          cover_position?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          facility_id?: string | null
          icon_key?: string
          id?: string
          is_active?: boolean
          location?: string | null
          name?: string
          quota?: number | null
          schedule_text?: string
          show_on_public?: boolean
          slug?: string
          sort_order?: number
          target_grades?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "extracurriculars_coach_teacher_id_fkey"
            columns: ["coach_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurriculars_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurriculars_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "school_facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extracurriculars_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grades: {
        Row: {
          classroom_id: string
          created_at: string
          description: string | null
          grade_type: string
          id: string
          score: number
          semester_id: string
          student_id: string
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          description?: string | null
          grade_type?: string
          id?: string
          score: number
          semester_id: string
          student_id: string
          subject_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          description?: string | null
          grade_type?: string
          id?: string
          score?: number
          semester_id?: string
          student_id?: string
          subject_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grades_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_contents: {
        Row: {
          created_at: string
          id: string
          singleton_key: string
          updated_at: string
          updated_by: string | null
          video_description: string
          video_title: string
          youtube_source_url: string
          youtube_video_id: string
          youtube_watch_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          singleton_key?: string
          updated_at?: string
          updated_by?: string | null
          video_description: string
          video_title: string
          youtube_source_url: string
          youtube_video_id: string
          youtube_watch_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          singleton_key?: string
          updated_at?: string
          updated_by?: string | null
          video_description?: string
          video_title?: string
          youtube_source_url?: string
          youtube_video_id?: string
          youtube_watch_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "homepage_contents_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_batches: {
        Row: {
          created_at: string
          entity_type: string
          errors: Json | null
          failed_rows: number
          id: string
          imported_by: string
          source_file_url: string | null
          success_rows: number
          template_version: string
          total_rows: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_type: string
          errors?: Json | null
          failed_rows?: number
          id?: string
          imported_by: string
          source_file_url?: string | null
          success_rows?: number
          template_version?: string
          total_rows?: number
        }
        Update: {
          created_at?: string
          entity_type?: string
          errors?: Json | null
          failed_rows?: number
          id?: string
          imported_by?: string
          source_file_url?: string | null
          success_rows?: number
          template_version?: string
          total_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kahoot_answers: {
        Row: {
          answered_at: string
          id: string
          is_correct: boolean
          player_id: string
          points_awarded: number
          question_index: number
          response_ms: number
          selected_option: number
          session_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string
          id?: string
          is_correct: boolean
          player_id: string
          points_awarded?: number
          question_index: number
          response_ms: number
          selected_option: number
          session_id: string
        }
        Update: {
          answered_at?: string
          id?: string
          is_correct?: boolean
          player_id?: string
          points_awarded?: number
          question_index?: number
          response_ms?: number
          selected_option?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kahoot_answers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "kahoot_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kahoot_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "kahoot_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      kahoot_players: {
        Row: {
          avatar_key: string
          correct_count: number
          id: string
          joined_at: string
          nickname: string
          player_token: string
          session_id: string
          streak: number
          student_id: string | null
          total_score: number
        }
        ComputedFields: never
        Insert: {
          avatar_key?: string
          correct_count?: number
          id?: string
          joined_at?: string
          nickname: string
          player_token: string
          session_id: string
          streak?: number
          student_id?: string | null
          total_score?: number
        }
        Update: {
          avatar_key?: string
          correct_count?: number
          id?: string
          joined_at?: string
          nickname?: string
          player_token?: string
          session_id?: string
          streak?: number
          student_id?: string | null
          total_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "kahoot_players_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "kahoot_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kahoot_players_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      kahoot_quizzes: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          questions: NonNullable<Json>
          subject_name: string | null
          target_grade: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          questions: NonNullable<Json>
          subject_name?: string | null
          target_grade?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          questions?: NonNullable<Json>
          subject_name?: string | null
          target_grade?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kahoot_quizzes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kahoot_sessions: {
        Row: {
          classroom_id: string | null
          created_at: string
          current_question_index: number
          game_pin: string
          host_profile_id: string | null
          id: string
          is_locked: boolean
          join_mode: string
          phase: string
          phase_started_at: string
          question_ends_at: string | null
          questions_snapshot: NonNullable<Json>
          quiz_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id?: string | null
          created_at?: string
          current_question_index?: number
          game_pin: string
          host_profile_id?: string | null
          id?: string
          is_locked?: boolean
          join_mode?: string
          phase?: string
          phase_started_at?: string
          question_ends_at?: string | null
          questions_snapshot: NonNullable<Json>
          quiz_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          current_question_index?: number
          game_pin?: string
          host_profile_id?: string | null
          id?: string
          is_locked?: boolean
          join_mode?: string
          phase?: string
          phase_started_at?: string
          question_ends_at?: string | null
          questions_snapshot?: NonNullable<Json>
          quiz_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kahoot_sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kahoot_sessions_host_profile_id_fkey"
            columns: ["host_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kahoot_sessions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "kahoot_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempt_key: string
          attempted_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          attempt_key: string
          attempted_at?: string
          id?: never
        }
        Update: {
          attempt_key?: string
          attempted_at?: string
          id?: never
        }
        Relationships: []
      }
      management_members: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          education: string | null
          id: string
          is_active: boolean
          name: string
          photo_path: string | null
          photo_url: string | null
          role_title: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          education?: string | null
          id?: string
          is_active?: boolean
          name: string
          photo_path?: string | null
          photo_url?: string | null
          role_title: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          education?: string | null
          id?: string
          is_active?: boolean
          name?: string
          photo_path?: string | null
          photo_url?: string | null
          role_title?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "management_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "management_members_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      management_page_settings: {
        Row: {
          commitment_description: string
          commitment_title: string
          created_at: string
          id: string
          leaders_eyebrow: string
          leaders_title: string
          page_badge: string
          page_description: string
          page_title: string
          singleton_key: string
          teachers_eyebrow: string
          teachers_subtitle: string
          teachers_title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          commitment_description: string
          commitment_title: string
          created_at?: string
          id?: string
          leaders_eyebrow: string
          leaders_title: string
          page_badge: string
          page_description: string
          page_title: string
          singleton_key?: string
          teachers_eyebrow: string
          teachers_subtitle?: string
          teachers_title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          commitment_description?: string
          commitment_title?: string
          created_at?: string
          id?: string
          leaders_eyebrow?: string
          leaders_title?: string
          page_badge?: string
          page_description?: string
          page_title?: string
          singleton_key?: string
          teachers_eyebrow?: string
          teachers_subtitle?: string
          teachers_title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "management_page_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          quantity?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_orders: {
        Row: {
          created_at: string
          fulfilled_at: string | null
          id: string
          order_number: string | null
          parent_id: string
          status: Database["public"]["Enums"]["order_status"]
          student_id: string | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          order_number?: string | null
          parent_id: string
          status?: Database["public"]["Enums"]["order_status"]
          student_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          order_number?: string | null
          parent_id?: string
          status?: Database["public"]["Enums"]["order_status"]
          student_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_orders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_orders_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_products: {
        Row: {
          category: string
          cost_price: number
          cover_path: string | null
          cover_url: string | null
          created_at: string
          created_by: string
          description: string | null
          file_path: string | null
          file_url: string | null
          id: string
          is_active: boolean
          is_published: boolean
          min_stock: number
          price: number
          product_code: string | null
          product_type: string
          slug: string
          stock: number | null
          title: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          cost_price?: number
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          is_published?: boolean
          min_stock?: number
          price?: number
          product_code?: string | null
          product_type?: string
          slug: string
          stock?: number | null
          title: string
          unit?: string
          updated_at?: string
        }
        Update: {
          category?: string
          cost_price?: number
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          is_published?: boolean
          min_stock?: number
          price?: number
          product_code?: string | null
          product_type?: string
          slug?: string
          stock?: number | null
          title?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          classroom_id: string
          content: string | null
          created_at: string
          description: string | null
          external_url: string | null
          file_path: string | null
          file_url: string | null
          id: string
          published_at: string | null
          semester_id: string
          slug: string | null
          status: Database["public"]["Enums"]["publish_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          content?: string | null
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          published_at?: string | null
          semester_id: string
          slug?: string | null
          status?: Database["public"]["Enums"]["publish_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          content?: string | null
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_path?: string | null
          file_url?: string | null
          id?: string
          published_at?: string | null
          semester_id?: string
          slug?: string | null
          status?: Database["public"]["Enums"]["publish_status"]
          subject_id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_attendances: {
        Row: {
          attended_at: string | null
          created_at: string
          created_by: string | null
          id: string
          meeting_id: string
          notes: string | null
          participant_name: string
          position_label: string | null
          status: string
          teacher_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          attended_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          meeting_id: string
          notes?: string | null
          participant_name: string
          position_label?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          attended_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          meeting_id?: string
          notes?: string | null
          participant_name?: string
          position_label?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_attendances_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_attendances_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_attendances_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_attendances_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_follow_ups: {
        Row: {
          assignee_name: string
          assignee_teacher_id: string | null
          completed_date: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          meeting_id: string
          notes: string | null
          status: string
          task: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_name: string
          assignee_teacher_id?: string | null
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          meeting_id: string
          notes?: string | null
          status?: string
          task: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          assignee_name?: string
          assignee_teacher_id?: string | null
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          meeting_id?: string
          notes?: string | null
          status?: string
          task?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_follow_ups_assignee_teacher_id_fkey"
            columns: ["assignee_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_follow_ups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_follow_ups_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_follow_ups_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_minutes: {
        Row: {
          attachment_url: string | null
          created_at: string
          created_by: string | null
          decisions: string
          discussion: string
          id: string
          meeting_id: string
          note_taker_name: string
          note_taker_teacher_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          decisions: string
          discussion: string
          id?: string
          meeting_id: string
          note_taker_name: string
          note_taker_teacher_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          decisions?: string
          discussion?: string
          id?: string
          meeting_id?: string
          note_taker_name?: string
          note_taker_teacher_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_minutes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: true
            referencedRelation: "school_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_note_taker_teacher_id_fkey"
            columns: ["note_taker_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_posts: {
        Row: {
          author_id: string
          content: string
          cover_path: string | null
          cover_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["publish_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["publish_status"]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          cover_path?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["publish_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_personal_data: {
        Row: {
          alternate_phone: string | null
          birth_date: string | null
          birth_place: string | null
          created_at: string
          domicile_address: string | null
          ktp_address: string | null
          last_education: string | null
          monthly_income: string | null
          nik: string | null
          parent_id: string
          religion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alternate_phone?: string | null
          birth_date?: string | null
          birth_place?: string | null
          created_at?: string
          domicile_address?: string | null
          ktp_address?: string | null
          last_education?: string | null
          monthly_income?: string | null
          nik?: string | null
          parent_id: string
          religion?: string | null
          updated_at?: string
        }
        Update: {
          alternate_phone?: string | null
          birth_date?: string | null
          birth_place?: string | null
          created_at?: string
          domicile_address?: string | null
          ktp_address?: string | null
          last_education?: string | null
          monthly_income?: string | null
          nik?: string | null
          parent_id?: string
          religion?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_personal_data_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: true
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_students: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          parent_id: string
          relationship: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          parent_id: string
          relationship?: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          parent_id?: string
          relationship?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_students_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      parents: {
        Row: {
          address: string | null
          created_at: string
          gender: string | null
          id: string
          notes: string | null
          occupation: string | null
          profile_id: string
          updated_at: string
          workplace: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          gender?: string | null
          id?: string
          notes?: string | null
          occupation?: string | null
          profile_id: string
          updated_at?: string
          workplace?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          gender?: string | null
          id?: string
          notes?: string | null
          occupation?: string | null
          profile_id?: string
          updated_at?: string
          workplace?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_invoices: {
        Row: {
          academic_year_id: string
          amount: number
          billing_month: number | null
          billing_year: number | null
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          invoice_number: string | null
          marketplace_order_id: string | null
          notes: string | null
          parent_id: string | null
          reminder_offsets: number[]
          status: Database["public"]["Enums"]["payment_status"]
          student_id: string | null
          title: string
          type: Database["public"]["Enums"]["payment_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          amount: number
          billing_month?: number | null
          billing_year?: number | null
          created_at?: string
          created_by: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          marketplace_order_id?: string | null
          notes?: string | null
          parent_id?: string | null
          reminder_offsets?: number[]
          status?: Database["public"]["Enums"]["payment_status"]
          student_id?: string | null
          title: string
          type: Database["public"]["Enums"]["payment_type"]
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          amount?: number
          billing_month?: number | null
          billing_year?: number | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          marketplace_order_id?: string | null
          notes?: string | null
          parent_id?: string | null
          reminder_offsets?: number[]
          status?: Database["public"]["Enums"]["payment_status"]
          student_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["payment_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_invoices_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_invoices_marketplace_order_id_fkey"
            columns: ["marketplace_order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_invoices_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_proofs: {
        Row: {
          amount: number
          created_at: string
          file_path: string
          id: string
          invoice_id: string
          notes: string | null
          parent_id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sender_bank: string
          sender_name: string
          status: string
          transfer_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          file_path: string
          id?: string
          invoice_id: string
          notes?: string | null
          parent_id: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_bank: string
          sender_name: string
          status?: string
          transfer_date: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          file_path?: string
          id?: string
          invoice_id?: string
          notes?: string | null
          parent_id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_bank?: string
          sender_name?: string
          status?: string
          transfer_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "payment_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_receipts: {
        Row: {
          amount: number
          class_name: string | null
          created_at: string
          destination_bank_account_name: string | null
          destination_bank_account_number: string | null
          destination_bank_name: string | null
          id: string
          invoice_id: string
          invoice_number: string
          midtrans_logo_url: string | null
          paid_at: string
          payer_bank_account_name: string | null
          payer_bank_account_number: string | null
          payer_bank_name: string | null
          school_logo_url: string | null
          status: Database["public"]["Enums"]["payment_status"]
          student_id: string | null
          student_name: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          class_name?: string | null
          created_at?: string
          destination_bank_account_name?: string | null
          destination_bank_account_number?: string | null
          destination_bank_name?: string | null
          id?: string
          invoice_id: string
          invoice_number: string
          midtrans_logo_url?: string | null
          paid_at?: string
          payer_bank_account_name?: string | null
          payer_bank_account_number?: string | null
          payer_bank_name?: string | null
          school_logo_url?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          student_id?: string | null
          student_name: string
          transaction_id: string
        }
        Update: {
          amount?: number
          class_name?: string | null
          created_at?: string
          destination_bank_account_name?: string | null
          destination_bank_account_number?: string | null
          destination_bank_name?: string | null
          id?: string
          invoice_id?: string
          invoice_number?: string
          midtrans_logo_url?: string | null
          paid_at?: string
          payer_bank_account_name?: string | null
          payer_bank_account_number?: string | null
          payer_bank_name?: string | null
          school_logo_url?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          student_id?: string | null
          student_name?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "payment_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          bank_accounts: NonNullable<Json>
          client_key: string | null
          created_at: string
          environment: string
          id: string
          is_enabled: boolean
          is_iuran_enabled: boolean
          is_marketplace_enabled: boolean
          is_pendaftaran_semester_enabled: boolean
          is_spp_enabled: boolean
          manual_instructions: string | null
          manual_transfer_enabled: boolean
          merchant_id: string | null
          provider: string
          provider_logo_url: string | null
          spmb_bank_account: Json | null
          spmb_transfer_instructions: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_accounts?: NonNullable<Json>
          client_key?: string | null
          created_at?: string
          environment?: string
          id?: string
          is_enabled?: boolean
          is_iuran_enabled?: boolean
          is_marketplace_enabled?: boolean
          is_pendaftaran_semester_enabled?: boolean
          is_spp_enabled?: boolean
          manual_instructions?: string | null
          manual_transfer_enabled?: boolean
          merchant_id?: string | null
          provider?: string
          provider_logo_url?: string | null
          spmb_bank_account?: Json | null
          spmb_transfer_instructions?: string | null
          updated_at?: string
        }
        Update: {
          bank_accounts?: NonNullable<Json>
          client_key?: string | null
          created_at?: string
          environment?: string
          id?: string
          is_enabled?: boolean
          is_iuran_enabled?: boolean
          is_marketplace_enabled?: boolean
          is_pendaftaran_semester_enabled?: boolean
          is_spp_enabled?: boolean
          manual_instructions?: string | null
          manual_transfer_enabled?: boolean
          merchant_id?: string | null
          provider?: string
          provider_logo_url?: string | null
          spmb_bank_account?: Json | null
          spmb_transfer_instructions?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          created_at: string
          destination_bank_account_name: string | null
          destination_bank_account_number: string | null
          destination_bank_name: string | null
          gross_amount: number
          id: string
          invoice_id: string
          order_id: string
          paid_at: string | null
          payer_bank_account_name: string | null
          payer_bank_account_number: string | null
          payer_bank_name: string | null
          provider: string
          raw_payload: Json | null
          redirect_url: string | null
          snap_token: string | null
          status: Database["public"]["Enums"]["payment_status"]
          transaction_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_bank_account_name?: string | null
          destination_bank_account_number?: string | null
          destination_bank_name?: string | null
          gross_amount: number
          id?: string
          invoice_id: string
          order_id: string
          paid_at?: string | null
          payer_bank_account_name?: string | null
          payer_bank_account_number?: string | null
          payer_bank_name?: string | null
          provider?: string
          raw_payload?: Json | null
          redirect_url?: string | null
          snap_token?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          destination_bank_account_name?: string | null
          destination_bank_account_number?: string | null
          destination_bank_name?: string | null
          gross_amount?: number
          id?: string
          invoice_id?: string
          order_id?: string
          paid_at?: string | null
          payer_bank_account_name?: string | null
          payer_bank_account_number?: string | null
          payer_bank_name?: string | null
          provider?: string
          raw_payload?: Json | null
          redirect_url?: string | null
          snap_token?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "payment_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          code: string
          description: string | null
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          description?: string | null
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          description?: string | null
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      position_permissions: {
        Row: {
          created_at: string
          permission_code: string
          position_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          permission_code: string
          position_id: string
        }
        Update: {
          created_at?: string
          permission_code?: string
          position_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "position_permissions_permission_code_fkey"
            columns: ["permission_code"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "position_permissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          category: string
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          login_identifier: string
          must_change_password: boolean
          name: string
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id: string
          is_active?: boolean
          login_identifier: string
          must_change_password?: boolean
          name: string
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          login_identifier?: string
          must_change_password?: boolean
          name?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      rate_limit_hits: {
        Row: {
          bucket_key: string
          hit_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          hit_at?: string
          id?: never
        }
        Update: {
          bucket_key?: string
          hit_at?: string
          id?: never
        }
        Relationships: []
      }
      schedules: {
        Row: {
          classroom_id: string
          created_at: string
          day_of_week: number
          end_time: string
          facility_id: string | null
          id: string
          room: string | null
          start_time: string
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          day_of_week: number
          end_time: string
          facility_id?: string | null
          id?: string
          room?: string | null
          start_time: string
          subject_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          day_of_week?: number
          end_time?: string
          facility_id?: string | null
          id?: string
          room?: string | null
          start_time?: string
          subject_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedules_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "school_facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      school_facilities: {
        Row: {
          area_m2: number | null
          capacity: string | null
          category: string
          condition: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          location: string | null
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_m2?: number | null
          capacity?: string | null
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          location?: string | null
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_m2?: number | null
          capacity?: string | null
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          location?: string | null
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_facilities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_facilities_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_guest_books: {
        Row: {
          check_in_time: string
          check_out_time: string | null
          created_at: string
          created_by: string | null
          host_name: string
          host_teacher_id: string | null
          id: string
          identity_note: string | null
          identity_type: string | null
          institution: string | null
          notes: string | null
          phone: string | null
          purpose: string
          status: string
          updated_at: string
          updated_by: string | null
          visit_date: string
          visitor_category: string
          visitor_count: number
          visitor_name: string
        }
        ComputedFields: never
        Insert: {
          check_in_time: string
          check_out_time?: string | null
          created_at?: string
          created_by?: string | null
          host_name: string
          host_teacher_id?: string | null
          id?: string
          identity_note?: string | null
          identity_type?: string | null
          institution?: string | null
          notes?: string | null
          phone?: string | null
          purpose: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          visit_date?: string
          visitor_category?: string
          visitor_count?: number
          visitor_name: string
        }
        Update: {
          check_in_time?: string
          check_out_time?: string | null
          created_at?: string
          created_by?: string | null
          host_name?: string
          host_teacher_id?: string | null
          id?: string
          identity_note?: string | null
          identity_type?: string | null
          institution?: string | null
          notes?: string | null
          phone?: string | null
          purpose?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          visit_date?: string
          visitor_category?: string
          visitor_count?: number
          visitor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_guest_books_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_guest_books_host_teacher_id_fkey"
            columns: ["host_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_guest_books_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_inventory_items: {
        Row: {
          acquisition_date: string | null
          brand: string | null
          category: string
          condition: string
          created_at: string
          created_by: string | null
          description: string | null
          facility_id: string | null
          funding_source: string | null
          id: string
          item_code: string | null
          location: string | null
          name: string
          quantity: number
          unit: string
          unit_price: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          acquisition_date?: string | null
          brand?: string | null
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          facility_id?: string | null
          funding_source?: string | null
          id?: string
          item_code?: string | null
          location?: string | null
          name: string
          quantity?: number
          unit?: string
          unit_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          acquisition_date?: string | null
          brand?: string | null
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          facility_id?: string | null
          funding_source?: string | null
          id?: string
          item_code?: string | null
          location?: string | null
          name?: string
          quantity?: number
          unit?: string
          unit_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_inventory_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_inventory_items_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "school_facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_inventory_items_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_meetings: {
        Row: {
          academic_year_id: string | null
          agenda: string | null
          category: string
          created_at: string
          created_by: string | null
          end_time: string
          facility_id: string | null
          id: string
          leader_name: string | null
          leader_teacher_id: string | null
          location: string | null
          meeting_date: string
          notes: string | null
          start_time: string
          status: string
          title: string
          updated_at: string
          updated_by: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id?: string | null
          agenda?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          end_time: string
          facility_id?: string | null
          id?: string
          leader_name?: string | null
          leader_teacher_id?: string | null
          location?: string | null
          meeting_date: string
          notes?: string | null
          start_time: string
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
          visibility?: string
        }
        Update: {
          academic_year_id?: string | null
          agenda?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          end_time?: string
          facility_id?: string | null
          id?: string
          leader_name?: string | null
          leader_teacher_id?: string | null
          location?: string | null
          meeting_date?: string
          notes?: string | null
          start_time?: string
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_meetings_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_meetings_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "school_facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_meetings_leader_teacher_id_fkey"
            columns: ["leader_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_meetings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_period_settings: {
        Row: {
          academic_year_id: string
          active_month: number
          active_year: number
          created_at: string
          id: string
          semester_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          active_month: number
          active_year: number
          created_at?: string
          id?: string
          semester_id?: string | null
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          active_month?: number
          active_year?: number
          created_at?: string
          id?: string
          semester_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_period_settings_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_period_settings_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      school_settings: {
        Row: {
          address: string | null
          attendance_latitude: number | null
          attendance_location_name: string | null
          attendance_longitude: number | null
          attendance_photo_retention_days: number
          attendance_radius_meters: number
          created_at: string
          email: string | null
          id: string
          id_card_config: NonNullable<Json>
          logo_url: string | null
          maps_url: string | null
          npsn: string | null
          phone: string | null
          qr_check_in_deadline: string
          school_name: string
          social_links: Json | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          attendance_latitude?: number | null
          attendance_location_name?: string | null
          attendance_longitude?: number | null
          attendance_photo_retention_days?: number
          attendance_radius_meters?: number
          created_at?: string
          email?: string | null
          id?: string
          id_card_config?: NonNullable<Json>
          logo_url?: string | null
          maps_url?: string | null
          npsn?: string | null
          phone?: string | null
          qr_check_in_deadline?: string
          school_name?: string
          social_links?: Json | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          attendance_latitude?: number | null
          attendance_location_name?: string | null
          attendance_longitude?: number | null
          attendance_photo_retention_days?: number
          attendance_radius_meters?: number
          created_at?: string
          email?: string | null
          id?: string
          id_card_config?: NonNullable<Json>
          logo_url?: string | null
          maps_url?: string | null
          npsn?: string | null
          phone?: string | null
          qr_check_in_deadline?: string
          school_name?: string
          social_links?: Json | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      school_sops: {
        Row: {
          attachment_path: string | null
          category: string
          code: string
          content: string
          created_at: string
          created_by: string | null
          effective_date: string
          id: string
          legal_basis: string | null
          responsible_party: string | null
          review_date: string | null
          status: string
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          category?: string
          code: string
          content: string
          created_at?: string
          created_by?: string | null
          effective_date?: string
          id?: string
          legal_basis?: string | null
          responsible_party?: string | null
          review_date?: string | null
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Update: {
          attachment_path?: string | null
          category?: string
          code?: string
          content?: string
          created_at?: string
          created_by?: string | null
          effective_date?: string
          id?: string
          legal_basis?: string | null
          responsible_party?: string | null
          review_date?: string | null
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_sops_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_sops_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      semesters: {
        Row: {
          academic_year_id: string
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          start_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "semesters_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
        ]
      }
      student_achievements: {
        Row: {
          achieved_on: string
          class_name: string | null
          created_at: string
          description: string | null
          id: string
          level: string
          photo_path: string | null
          placement: string | null
          recorded_by: string | null
          student_id: string
          student_name: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achieved_on: string
          class_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          level: string
          photo_path?: string | null
          placement?: string | null
          recorded_by?: string | null
          student_id: string
          student_name?: string
          title: string
          updated_at?: string
        }
        Update: {
          achieved_on?: string
          class_name?: string | null
          created_at?: string
          description?: string | null
          id?: string
          level?: string
          photo_path?: string | null
          placement?: string | null
          recorded_by?: string | null
          student_id?: string
          student_name?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_achievements_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_attendances: {
        Row: {
          attendance_date: string
          classroom_id: string
          created_at: string
          id: string
          notes: string | null
          recorded_by: string | null
          schedule_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          classroom_id: string
          created_at?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          schedule_id: string
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          classroom_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          schedule_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_attendances_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_attendances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_attendances_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_attendances_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_duty_schedules: {
        Row: {
          academic_year_id: string
          classroom_id: string
          created_at: string
          created_by: string | null
          day_of_week: number
          id: string
          is_leader: boolean
          notes: string | null
          student_id: string
          task_label: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          classroom_id: string
          created_at?: string
          created_by?: string | null
          day_of_week: number
          id?: string
          is_leader?: boolean
          notes?: string | null
          student_id: string
          task_label?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academic_year_id?: string
          classroom_id?: string
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          id?: string
          is_leader?: boolean
          notes?: string | null
          student_id?: string
          task_label?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_duty_schedules_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_duty_schedules_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_duty_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_duty_schedules_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_duty_schedules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_personal_data: {
        Row: {
          birth_certificate_number: string | null
          blood_type: string | null
          child_number: number | null
          citizenship: string | null
          created_at: string
          domicile_address: string | null
          height_cm: number | null
          kk_address: string | null
          kk_number: string | null
          living_with: string | null
          medical_history: string | null
          nik: string | null
          religion: string | null
          special_needs: string | null
          student_id: string
          total_siblings: number | null
          transportation: string | null
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          birth_certificate_number?: string | null
          blood_type?: string | null
          child_number?: number | null
          citizenship?: string | null
          created_at?: string
          domicile_address?: string | null
          height_cm?: number | null
          kk_address?: string | null
          kk_number?: string | null
          living_with?: string | null
          medical_history?: string | null
          nik?: string | null
          religion?: string | null
          special_needs?: string | null
          student_id: string
          total_siblings?: number | null
          transportation?: string | null
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          birth_certificate_number?: string | null
          blood_type?: string | null
          child_number?: number | null
          citizenship?: string | null
          created_at?: string
          domicile_address?: string | null
          height_cm?: number | null
          kk_address?: string | null
          kk_number?: string | null
          living_with?: string | null
          medical_history?: string | null
          nik?: string | null
          religion?: string | null
          special_needs?: string | null
          student_id?: string
          total_siblings?: number | null
          transportation?: string | null
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_personal_data_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_qr_attendances: {
        Row: {
          academic_year_id: string | null
          attendance_date: string
          check_in_at: string | null
          check_in_by: string | null
          check_in_status: string | null
          check_out_at: string | null
          check_out_by: string | null
          classroom_id: string | null
          created_at: string
          id: string
          notes: string | null
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id?: string | null
          attendance_date: string
          check_in_at?: string | null
          check_in_by?: string | null
          check_in_status?: string | null
          check_out_at?: string | null
          check_out_by?: string | null
          classroom_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          attendance_date?: string
          check_in_at?: string | null
          check_in_by?: string | null
          check_in_status?: string | null
          check_out_at?: string | null
          check_out_by?: string | null
          classroom_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_qr_attendances_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_attendances_check_in_by_fkey"
            columns: ["check_in_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_attendances_check_out_by_fkey"
            columns: ["check_out_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_attendances_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_qr_attendances_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_registration_applications: {
        Row: {
          achievements: string | null
          address: string | null
          admin_notes: string | null
          admission_wave_id: string
          birth_date: string | null
          birth_place: string | null
          child_number: number | null
          created_at: string
          father_education: string | null
          father_name: string | null
          father_nik: string | null
          father_occupation: string | null
          father_phone: string | null
          gender: string | null
          hobby: string | null
          id: string
          medical_history: string | null
          mother_education: string | null
          mother_name: string | null
          mother_nik: string | null
          mother_occupation: string | null
          mother_phone: string | null
          nickname: string | null
          nik: string | null
          nisn: string | null
          observation_score: number | null
          parent_address: string | null
          parent_email: string | null
          parent_name: string
          parent_phone: string
          previous_school: string | null
          promoted_at: string | null
          promoted_student_id: string | null
          registration_number: string
          reviewed_at: string | null
          reviewed_by: string | null
          special_needs: string | null
          status: Database["public"]["Enums"]["registration_status"]
          student_name: string
          total_siblings: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achievements?: string | null
          address?: string | null
          admin_notes?: string | null
          admission_wave_id: string
          birth_date?: string | null
          birth_place?: string | null
          child_number?: number | null
          created_at?: string
          father_education?: string | null
          father_name?: string | null
          father_nik?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          gender?: string | null
          hobby?: string | null
          id?: string
          medical_history?: string | null
          mother_education?: string | null
          mother_name?: string | null
          mother_nik?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          nickname?: string | null
          nik?: string | null
          nisn?: string | null
          observation_score?: number | null
          parent_address?: string | null
          parent_email?: string | null
          parent_name: string
          parent_phone: string
          previous_school?: string | null
          promoted_at?: string | null
          promoted_student_id?: string | null
          registration_number: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          special_needs?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          student_name: string
          total_siblings?: number | null
          updated_at?: string
        }
        Update: {
          achievements?: string | null
          address?: string | null
          admin_notes?: string | null
          admission_wave_id?: string
          birth_date?: string | null
          birth_place?: string | null
          child_number?: number | null
          created_at?: string
          father_education?: string | null
          father_name?: string | null
          father_nik?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          gender?: string | null
          hobby?: string | null
          id?: string
          medical_history?: string | null
          mother_education?: string | null
          mother_name?: string | null
          mother_nik?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          nickname?: string | null
          nik?: string | null
          nisn?: string | null
          observation_score?: number | null
          parent_address?: string | null
          parent_email?: string | null
          parent_name?: string
          parent_phone?: string
          previous_school?: string | null
          promoted_at?: string | null
          promoted_student_id?: string | null
          registration_number?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          special_needs?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          student_name?: string
          total_siblings?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_registration_applications_admission_wave_id_fkey"
            columns: ["admission_wave_id"]
            isOneToOne: false
            referencedRelation: "admission_waves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_registration_applications_promoted_student_id_fkey"
            columns: ["promoted_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_registration_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_registration_documents: {
        Row: {
          admin_feedback: string | null
          application_id: string
          created_at: string
          document_type: string
          file_path: string
          file_size: number | null
          file_url: string | null
          id: string
          mime_type: string | null
          original_filename: string | null
          verification_status: Database["public"]["Enums"]["document_verification_status"]
        }
        ComputedFields: never
        Insert: {
          admin_feedback?: string | null
          application_id: string
          created_at?: string
          document_type: string
          file_path: string
          file_size?: number | null
          file_url?: string | null
          id?: string
          mime_type?: string | null
          original_filename?: string | null
          verification_status?: Database["public"]["Enums"]["document_verification_status"]
        }
        Update: {
          admin_feedback?: string | null
          application_id?: string
          created_at?: string
          document_type?: string
          file_path?: string
          file_size?: number | null
          file_url?: string | null
          id?: string
          mime_type?: string | null
          original_filename?: string | null
          verification_status?: Database["public"]["Enums"]["document_verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "student_registration_documents_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "student_registration_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      student_savings: {
        Row: {
          amount: number
          classroom_id: string
          created_at: string
          id: string
          notes: string | null
          recorded_by: string | null
          saving_date: string
          student_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          classroom_id: string
          created_at?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          saving_date?: string
          student_id: string
          type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          classroom_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          saving_date?: string
          student_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_savings_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_savings_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_savings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_violations: {
        Row: {
          action_taken: string | null
          category: string
          class_name: string | null
          created_at: string
          description: string
          id: string
          occurred_on: string
          points: number
          recorded_by: string | null
          student_id: string
          student_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          category: string
          class_name?: string | null
          created_at?: string
          description: string
          id?: string
          occurred_on: string
          points: number
          recorded_by?: string | null
          student_id: string
          student_name?: string
          updated_at?: string
        }
        Update: {
          action_taken?: string | null
          category?: string
          class_name?: string | null
          created_at?: string
          description?: string
          id?: string
          occurred_on?: string
          points?: number
          recorded_by?: string | null
          student_id?: string
          student_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_violations_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_violations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          birth_date: string | null
          birth_place: string | null
          created_at: string
          enrollment_date: string | null
          gender: string | null
          has_kip: boolean
          hobby: string | null
          id: string
          is_active: boolean
          kip_number: string | null
          nickname: string | null
          nis: string
          nisn: string | null
          previous_school: string | null
          profile_id: string
          qr_token: string
          special_notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          birth_date?: string | null
          birth_place?: string | null
          created_at?: string
          enrollment_date?: string | null
          gender?: string | null
          has_kip?: boolean
          hobby?: string | null
          id?: string
          is_active?: boolean
          kip_number?: string | null
          nickname?: string | null
          nis: string
          nisn?: string | null
          previous_school?: string | null
          profile_id: string
          qr_token?: string
          special_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          birth_date?: string | null
          birth_place?: string | null
          created_at?: string
          enrollment_date?: string | null
          gender?: string | null
          has_kip?: boolean
          hobby?: string | null
          id?: string
          is_active?: boolean
          kip_number?: string | null
          nickname?: string | null
          nis?: string
          nisn?: string | null
          previous_school?: string | null
          profile_id?: string
          qr_token?: string
          special_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          created_at: string
          grade_level: number | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          grade_level?: number | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          grade_level?: number | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      tahfidz_records: {
        Row: {
          ayat_end: number
          ayat_start: number
          created_at: string
          id: string
          notes: string | null
          pages: number | null
          predicate: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date: string
          score_kelancaran: number | null
          score_makhraj: number | null
          score_tajwid: number | null
          student_id: string
          surah_number: number
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ayat_end: number
          ayat_start: number
          created_at?: string
          id?: string
          notes?: string | null
          pages?: number | null
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id: string
          surah_number: number
          teacher_id: string
          updated_at?: string
        }
        Update: {
          ayat_end?: number
          ayat_start?: number
          created_at?: string
          id?: string
          notes?: string | null
          pages?: number | null
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id?: string
          surah_number?: number
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tahfidz_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tahfidz_records_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tahsin_records: {
        Row: {
          created_at: string
          id: string
          level: string
          notes: string | null
          page_end: number
          page_start: number
          predicate: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date: string
          score_kelancaran: number | null
          score_makhraj: number | null
          score_tajwid: number | null
          student_id: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level: string
          notes?: string | null
          page_end: number
          page_start: number
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          notes?: string | null
          page_end?: number
          page_start?: number
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tahsin_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tahsin_records_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tahsin_students: {
        Row: {
          assigned_at: string
          created_at: string
          ended_at: string | null
          id: string
          is_active: boolean
          student_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          is_active?: boolean
          student_id: string
          teacher_id: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          is_active?: boolean
          student_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tahsin_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tahsin_students_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_attendance_corrections: {
        Row: {
          attendance_date: string
          created_at: string
          id: string
          original_check_in: string | null
          original_check_out: string | null
          reason: string
          requested_check_in: string
          requested_check_out: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string
          id?: string
          original_check_in?: string | null
          original_check_out?: string | null
          reason: string
          requested_check_in: string
          requested_check_out?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          created_at?: string
          id?: string
          original_check_in?: string | null
          original_check_out?: string | null
          reason?: string
          requested_check_in?: string
          requested_check_out?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_attendance_corrections_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_attendance_corrections_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_attendances: {
        Row: {
          attendance_date: string
          created_at: string
          distance_meters: number | null
          id: string
          latitude: number | null
          location_accuracy_m: number | null
          location_name: string | null
          longitude: number | null
          notes: string | null
          photo_path: string | null
          photo_purged_at: string | null
          recorded_at: string
          recorded_by: string | null
          session: string
          status: Database["public"]["Enums"]["attendance_status"]
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          created_at?: string
          distance_meters?: number | null
          id?: string
          latitude?: number | null
          location_accuracy_m?: number | null
          location_name?: string | null
          longitude?: number | null
          notes?: string | null
          photo_path?: string | null
          photo_purged_at?: string | null
          recorded_at?: string
          recorded_by?: string | null
          session: string
          status?: Database["public"]["Enums"]["attendance_status"]
          teacher_id: string
          updated_at?: string
        }
        Update: {
          attendance_date?: string
          created_at?: string
          distance_meters?: number | null
          id?: string
          latitude?: number | null
          location_accuracy_m?: number | null
          location_name?: string | null
          longitude?: number | null
          notes?: string | null
          photo_path?: string | null
          photo_purged_at?: string | null
          recorded_at?: string
          recorded_by?: string | null
          session?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_attendances_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_attendances_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_duty_schedules: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string | null
          day_of_week: number
          duty_area: string | null
          end_time: string | null
          id: string
          notes: string | null
          role_label: string | null
          shift: string
          start_time: string | null
          teacher_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by?: string | null
          day_of_week: number
          duty_area?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          role_label?: string | null
          shift?: string
          start_time?: string | null
          teacher_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          duty_area?: string | null
          end_time?: string | null
          id?: string
          notes?: string | null
          role_label?: string | null
          shift?: string
          start_time?: string | null
          teacher_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_duty_schedules_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_duty_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_duty_schedules_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_duty_schedules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_leave_requests: {
        Row: {
          attachment_path: string
          category: string
          created_at: string
          end_date: string
          id: string
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: string
          substitute_teacher_id: string
          teacher_id: string
          time_zone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_path: string
          category: string
          created_at?: string
          end_date: string
          id?: string
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: string
          substitute_teacher_id: string
          teacher_id: string
          time_zone?: string
          updated_at?: string
        }
        Update: {
          attachment_path?: string
          category?: string
          created_at?: string
          end_date?: string
          id?: string
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: string
          substitute_teacher_id?: string
          teacher_id?: string
          time_zone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_leave_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_leave_requests_substitute_teacher_id_fkey"
            columns: ["substitute_teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_leave_requests_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_personal_data: {
        Row: {
          birth_date: string | null
          birth_place: string | null
          blood_type: string | null
          created_at: string
          domicile_address: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relation: string | null
          ktp_address: string | null
          marital_status: string | null
          nik: string | null
          religion: string | null
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          birth_place?: string | null
          blood_type?: string | null
          created_at?: string
          domicile_address?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          ktp_address?: string | null
          marital_status?: string | null
          nik?: string | null
          religion?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          birth_place?: string | null
          blood_type?: string | null
          created_at?: string
          domicile_address?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relation?: string | null
          ktp_address?: string | null
          marital_status?: string | null
          nik?: string | null
          religion?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_personal_data_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: true
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_positions: {
        Row: {
          academic_year_id: string | null
          classroom_id: string | null
          created_at: string
          id: string
          is_active: boolean
          position_id: string
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year_id?: string | null
          classroom_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          position_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          classroom_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          position_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_positions_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_positions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_positions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_positions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          bio: string | null
          created_at: string
          education_major: string | null
          employment_type: string | null
          first_name: string | null
          gender: string | null
          id: string
          is_active: boolean
          is_certified: boolean
          join_date: string | null
          last_education: string | null
          last_name: string | null
          niy: string | null
          nrg: string | null
          nuptk: string
          profile_id: string
          specialization: string | null
          status: string
          title_prefix: string | null
          title_suffix: string | null
          university: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          education_major?: string | null
          employment_type?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean
          is_certified?: boolean
          join_date?: string | null
          last_education?: string | null
          last_name?: string | null
          niy?: string | null
          nrg?: string | null
          nuptk: string
          profile_id: string
          specialization?: string | null
          status?: string
          title_prefix?: string | null
          title_suffix?: string | null
          university?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          education_major?: string | null
          employment_type?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean
          is_certified?: boolean
          join_date?: string | null
          last_education?: string | null
          last_name?: string | null
          niy?: string | null
          nrg?: string | null
          nuptk?: string
          profile_id?: string
          specialization?: string | null
          status?: string
          title_prefix?: string | null
          title_suffix?: string | null
          university?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teachers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teaching_assignments: {
        Row: {
          classroom_id: string
          created_at: string
          id: string
          semester_id: string
          subject_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          id?: string
          semester_id: string
          subject_id: string
          teacher_id: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          id?: string
          semester_id?: string
          subject_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teaching_assignments_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_assignments_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teaching_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      tilawah_records: {
        Row: {
          ayat_end: number
          ayat_start: number
          created_at: string
          id: string
          notes: string | null
          predicate: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date: string
          score_kelancaran: number | null
          score_makhraj: number | null
          score_tajwid: number | null
          student_id: string
          surah_end: number
          surah_start: number
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ayat_end: number
          ayat_start: number
          created_at?: string
          id?: string
          notes?: string | null
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id: string
          surah_end: number
          surah_start: number
          teacher_id: string
          updated_at?: string
        }
        Update: {
          ayat_end?: number
          ayat_start?: number
          created_at?: string
          id?: string
          notes?: string | null
          predicate?: Database["public"]["Enums"]["tahfidz_predicate"]
          record_date?: string
          score_kelancaran?: number | null
          score_makhraj?: number | null
          score_tajwid?: number | null
          student_id?: string
          surah_end?: number
          surah_start?: number
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tilawah_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tilawah_records_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _is_safe_folder_path: {
        Args: { p_folder: string; p_path: string }
        Returns: boolean
      }
      _settle_invoice: {
        Args: {
          p_invoice_id: string
          p_payer_bank: string
          p_payer_name: string
          p_payload: Json
          p_provider: string
        }
        Returns: string
      }
      activate_academic_year: {
        Args: { p_academic_year_id: string }
        Returns: Json
      }
      activate_semester: { Args: { p_semester_id: string }; Returns: Json }
      approve_payment_proof: {
        Args: { p_notes: string; p_proof_id: string }
        Returns: undefined
      }
      assign_tahsin_student: {
        Args: { p_replace?: boolean; p_student_id: string }
        Returns: Json
      }
      can_manage_announcements: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_savings: { Args: { p_classroom_id: string }; Returns: boolean }
      can_manage_teaching_scope: {
        Args: {
          p_classroom_id: string
          p_semester_id: string
          p_subject_id: string
          p_teacher_id: string
        }
        Returns: boolean
      }
      can_record_tahfidz: { Args: { p_student_id: string }; Returns: boolean }
      cancel_marketplace_order: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      create_cooperative_sale: {
        Args: {
          p_amount_paid: number
          p_buyer_name?: string
          p_buyer_type?: string
          p_discount_amount?: number
          p_items: Json
          p_notes?: string
          p_payment_method: string
          p_student_id?: string
          p_teacher_id?: string
        }
        Returns: Json
      }
      create_marketplace_order: {
        Args: { p_items: Json; p_student_id: string }
        Returns: string
      }
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_teacher_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      generate_registration_number:
        | { Args: Record<PropertyKey, never>; Returns: string }
        | { Args: { p_wave_id: string }; Returns: string }
      get_current_parent_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_current_student_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_children_profile_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      has_permission: { Args: { perm: string }; Returns: boolean }
      has_teacher_position: { Args: { pos_code: string }; Returns: boolean }
      hit_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      holds_position: { Args: { p_position_id: string }; Returns: boolean }
      import_csv_batch: {
        Args: { p_actor: string; p_rows: Json; p_type: string }
        Returns: string
      }
      invoice_recap: {
        Args: {
          p_academic_year_id?: string
          p_class_id: string
          p_from: string
          p_limit: number
          p_month: string
          p_offset: number
          p_q: string
          p_status: string
          p_to: string
          p_today: string
          p_type: string
        }
        Returns: Json
      }
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_super: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_finance_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_my_homeroom: { Args: { p_classroom_id: string }; Returns: boolean }
      is_parent: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_student: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean }
      log_audit_event: {
        Args: {
          p_action: string
          p_entity_id?: string
          p_entity_type: string
          p_metadata?: Json
        }
        Returns: string
      }
      normalize_phone: { Args: { p: string }; Returns: string }
      principal_class_recap: {
        Args: { p_end: string; p_semester_id: string; p_start: string }
        Returns: {
          absent: number
          assignments: number
          attendance_total: number
          average_score: number
          classroom_id: string
          excused: number
          name: string
          present: number
          sick: number
          students: number
          submitted: number
        }[]
      }
      quran_latest_records: {
        Args: { p_student_ids: string[] }
        Returns: {
          kind: string
          record: Json
          student_id: string
        }[]
      }
      record_cash_payment: {
        Args: { p_invoice_id: string; p_notes: string }
        Returns: undefined
      }
      reject_payment_proof: {
        Args: { p_proof_id: string; p_reason: string }
        Returns: undefined
      }
      student_record_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_name: string
          name: string
          nis: string
          student_id: string
        }[]
      }
      student_savings_recap: {
        Args: { p_classroom_id: string }
        Returns: {
          deposit_days: number
          deposit_total: number
          last_date: string
          student_id: string
          withdrawal_total: number
        }[]
      }
      student_violation_recap: {
        Args: { p_from: string; p_to: string }
        Returns: {
          class_name: string
          incidents: number
          student_id: string
          student_name: string
          total_points: number
        }[]
      }
      submit_payment_proof: {
        Args: {
          p_amount: number
          p_file_path: string
          p_invoice_id: string
          p_notes: string
          p_sender_bank: string
          p_sender_name: string
          p_transfer_date: string
        }
        Returns: string
      }
      tahfidz_recap: {
        Args: { p_student_ids: string[] }
        Returns: {
          ayat: number
          last_ayat_end: number
          last_ayat_start: number
          last_predicate: Database["public"]["Enums"]["tahfidz_predicate"]
          last_record_date: string
          last_surah: number
          max_surah: number
          pages: number
          records: number
          student_id: string
        }[]
      }
      void_cooperative_sale: {
        Args: { p_reason?: string; p_sale_id: string }
        Returns: undefined
      }
    }
    Enums: {
      admission_wave_status: "draft" | "open" | "closed" | "archived"
      app_role: "super_admin" | "admin" | "guru" | "murid" | "wali_murid"
      assignment_status: "draft" | "published" | "closed"
      attendance_status: "present" | "late" | "absent" | "excused" | "sick"
      document_verification_status: "pending" | "valid" | "invalid"
      order_status:
        | "draft"
        | "pending_payment"
        | "paid"
        | "cancelled"
        | "fulfilled"
      payment_status:
        | "draft"
        | "unpaid"
        | "pending"
        | "paid"
        | "expired"
        | "failed"
        | "cancelled"
      payment_type:
        | "spp"
        | "iuran_ekstrakurikuler"
        | "pendaftaran_semester_ganjil"
        | "pendaftaran_semester_genap"
        | "marketplace"
        | "lainnya"
      publish_status: "draft" | "published" | "archived"
      registration_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "approved"
        | "rejected"
      submission_status: "not_submitted" | "submitted" | "late" | "graded"
      tahfidz_predicate: "mumtaz" | "jayyid_jiddan" | "jayyid" | "maqbul"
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
      admission_wave_status: ["draft", "open", "closed", "archived"],
      app_role: ["super_admin", "admin", "guru", "murid", "wali_murid"],
      assignment_status: ["draft", "published", "closed"],
      attendance_status: ["present", "late", "absent", "excused", "sick"],
      document_verification_status: ["pending", "valid", "invalid"],
      order_status: [
        "draft",
        "pending_payment",
        "paid",
        "cancelled",
        "fulfilled",
      ],
      payment_status: [
        "draft",
        "unpaid",
        "pending",
        "paid",
        "expired",
        "failed",
        "cancelled",
      ],
      payment_type: [
        "spp",
        "iuran_ekstrakurikuler",
        "pendaftaran_semester_ganjil",
        "pendaftaran_semester_genap",
        "marketplace",
        "lainnya",
      ],
      publish_status: ["draft", "published", "archived"],
      registration_status: [
        "draft",
        "submitted",
        "under_review",
        "approved",
        "rejected",
      ],
      submission_status: ["not_submitted", "submitted", "late", "graded"],
      tahfidz_predicate: ["mumtaz", "jayyid_jiddan", "jayyid", "maqbul"],
    },
  },
} as const
