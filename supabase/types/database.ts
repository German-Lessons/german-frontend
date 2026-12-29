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
      ai_jobs: {
        Row: {
          attempts: number
          cost_estimate_usd: number | null
          created_at: string
          error: string | null
          id: string
          max_attempts: number
          response_id: string | null
          run_after: string
          status: Database["public"]["Enums"]["job_status"]
          submission_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cost_estimate_usd?: number | null
          created_at?: string
          error?: string | null
          id?: string
          max_attempts?: number
          response_id?: string | null
          run_after?: string
          status?: Database["public"]["Enums"]["job_status"]
          submission_id?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          cost_estimate_usd?: number | null
          created_at?: string
          error?: string | null
          id?: string
          max_attempts?: number
          response_id?: string | null
          run_after?: string
          status?: Database["public"]["Enums"]["job_status"]
          submission_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_jobs_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_jobs_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_keys: {
        Row: {
          accepted_alternatives: NonNullable<Json>
          correct: NonNullable<Json>
          created_at: string
          explanation: string
          question_id: string
          rubric: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_alternatives?: NonNullable<Json>
          correct: NonNullable<Json>
          created_at?: string
          explanation?: string
          question_id: string
          rubric?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accepted_alternatives?: NonNullable<Json>
          correct?: NonNullable<Json>
          created_at?: string
          explanation?: string
          question_id?: string
          rubric?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "answer_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answer_keys_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_attachments: {
        Row: {
          assignment_id: string
          created_at: string
          id: string
          mime: string
          original_name: string
          sha256: string
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          id?: string
          mime: string
          original_name: string
          sha256: string
          size_bytes: number
          storage_path: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          id?: string
          mime?: string
          original_name?: string
          sha256?: string
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_attachments_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_classes: {
        Row: {
          assignment_id: string
          class_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          class_id: string
        }
        Update: {
          assignment_id?: string
          class_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_classes_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_rubrics: {
        Row: {
          assignment_id: string
          created_at: string
          marking_guidance: string
          rubric: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          marking_guidance?: string
          rubric?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string
          marking_guidance?: string
          rubric?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_rubrics_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_rubrics_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_late: boolean
          allowed_types: string[]
          created_at: string
          created_by: string
          deleted_at: string | null
          due_at: string
          id: string
          instructions: string
          max_marks: number
          status: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_late?: boolean
          allowed_types?: string[]
          created_at?: string
          created_by: string
          deleted_at?: string | null
          due_at: string
          id?: string
          instructions: string
          max_marks?: number
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id?: string | null
          updated_at?: string
        }
        Update: {
          allow_late?: boolean
          allowed_types?: string[]
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          due_at?: string
          id?: string
          instructions?: string
          max_marks?: number
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          topic_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          at: string
          before_data: Json | null
          entity: string
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          at?: string
          before_data?: Json | null
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          at?: string
          before_data?: Json | null
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_teachers: {
        Row: {
          assigned_by: string | null
          class_id: string
          created_at: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          class_id: string
          created_at?: string
          teacher_id: string
        }
        Update: {
          assigned_by?: string | null
          class_id?: string
          created_at?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_teachers_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_teachers_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          class_number: string
          created_at: string
          deleted_at: string | null
          id: string
          join_code_enabled: boolean
          join_code_hash: string | null
          slot: string
          term_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_number: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          join_code_enabled?: boolean
          join_code_hash?: string | null
          slot: string
          term_id: string
          title: string
          updated_at?: string
        }
        Update: {
          class_number?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          join_code_enabled?: boolean
          join_code_hash?: string | null
          slot?: string
          term_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      enrolments: {
        Row: {
          approved_by: string | null
          class_id: string
          created_at: string
          id: string
          source: string
          status: Database["public"]["Enums"]["enrolment_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          class_id: string
          created_at?: string
          id?: string
          source: string
          status?: Database["public"]["Enums"]["enrolment_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          class_id?: string
          created_at?: string
          id?: string
          source?: string
          status?: Database["public"]["Enums"]["enrolment_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrolments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrolments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrolments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations: {
        Row: {
          confidence: number | null
          created_at: string
          created_by: string | null
          extracted_text: string | null
          feedback: string | null
          flags: string[]
          id: string
          model: string | null
          per_criterion: Json | null
          prompt_version: string | null
          response_id: string | null
          source: Database["public"]["Enums"]["eval_source"]
          submission_id: string | null
          suggested_marks: number | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          extracted_text?: string | null
          feedback?: string | null
          flags?: string[]
          id?: string
          model?: string | null
          per_criterion?: Json | null
          prompt_version?: string | null
          response_id?: string | null
          source: Database["public"]["Enums"]["eval_source"]
          submission_id?: string | null
          suggested_marks?: number | null
        }
        Update: {
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          extracted_text?: string | null
          feedback?: string | null
          flags?: string[]
          id?: string
          model?: string | null
          per_criterion?: Json | null
          prompt_version?: string | null
          response_id?: string | null
          source?: Database["public"]["Enums"]["eval_source"]
          submission_id?: string | null
          suggested_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_schedules: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          details: string
          ends_at: string
          id: string
          starts_at: string
          status: Database["public"]["Enums"]["exam_status"]
          title: string
          updated_at: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          created_by: string
          deleted_at?: string | null
          details?: string
          ends_at: string
          id?: string
          starts_at: string
          status?: Database["public"]["Enums"]["exam_status"]
          title: string
          updated_at?: string
          venue: string
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          details?: string
          ends_at?: string
          id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["exam_status"]
          title?: string
          updated_at?: string
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_schedules_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grades: {
        Row: {
          approved_by: string
          created_at: string
          feedback: string
          final_marks: number
          id: string
          published_at: string | null
          submission_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_by: string
          created_at?: string
          feedback?: string
          final_marks: number
          id?: string
          published_at?: string | null
          submission_id: string
          updated_at?: string
        }
        Update: {
          approved_by?: string
          created_at?: string
          feedback?: string
          final_marks?: number
          id?: string
          published_at?: string | null
          submission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grades_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_classes: {
        Row: {
          class_id: string
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          lesson_id: string
        }
        Update: {
          class_id?: string
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_classes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          lesson_id: string
          progress_pct: number
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          lesson_id: string
          progress_pct?: number
          student_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          lesson_id?: string
          progress_pct?: number
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_resources: {
        Row: {
          created_at: string
          external_url: string | null
          id: string
          lesson_id: string
          mime: string | null
          position: number
          sha256: string | null
          size_bytes: number | null
          storage_path: string | null
          title: string
          type: Database["public"]["Enums"]["resource_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_url?: string | null
          id?: string
          lesson_id: string
          mime?: string | null
          position?: number
          sha256?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          title: string
          type: Database["public"]["Enums"]["resource_type"]
        }
        Update: {
          created_at?: string
          external_url?: string | null
          id?: string
          lesson_id?: string
          mime?: string | null
          position?: number
          sha256?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          title?: string
          type?: Database["public"]["Enums"]["resource_type"]
        }
        Relationships: [
          {
            foreignKeyName: "lesson_resources_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          duration_minutes: number
          id: string
          is_open_a1: boolean
          notes: string
          published_at: string | null
          status: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id: string | null
          updated_at: string
          vocab: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          duration_minutes?: number
          id?: string
          is_open_a1?: boolean
          notes?: string
          published_at?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id?: string | null
          updated_at?: string
          vocab?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          duration_minutes?: number
          id?: string
          is_open_a1?: boolean
          notes?: string
          published_at?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          topic_id?: string | null
          updated_at?: string
          vocab?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "lessons_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          dedup_key: string | null
          id: string
          payload: NonNullable<Json>
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedup_key?: string | null
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          dedup_key?: string | null
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ai_consent_at: string | null
          bio: string
          created_at: string
          full_name: string
          helper_lang: string
          id: string
          privacy_accepted_at: string | null
          programme: string | null
          reg_no: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          ai_consent_at?: string | null
          bio?: string
          created_at?: string
          full_name: string
          helper_lang?: string
          id: string
          privacy_accepted_at?: string | null
          programme?: string | null
          reg_no?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          year?: number | null
        }
        Update: {
          ai_consent_at?: string | null
          bio?: string
          created_at?: string
          full_name?: string
          helper_lang?: string
          id?: string
          privacy_accepted_at?: string | null
          programme?: string | null
          reg_no?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_secret: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_secret: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_secret?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      question_options: {
        Row: {
          id: string
          position: number
          question_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          position: number
          question_id: string
          text: string
        }
        Update: {
          id?: string
          position?: number
          question_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_options_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          deleted_at: string | null
          difficulty: string
          id: string
          marks: number
          position: number
          prompt: string
          test_id: string
          type: Database["public"]["Enums"]["question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          difficulty?: string
          id?: string
          marks: number
          position: number
          prompt: string
          test_id: string
          type: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          difficulty?: string
          id?: string
          marks?: number
          position?: number
          prompt?: string
          test_id?: string
          type?: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      responses: {
        Row: {
          ai_marks: number | null
          answer: NonNullable<Json>
          attempt_id: string
          auto_marks: number | null
          created_at: string
          feedback: string | null
          final_marks: number | null
          id: string
          question_id: string
          saved_at: string
          teacher_marks: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_marks?: number | null
          answer?: NonNullable<Json>
          attempt_id: string
          auto_marks?: number | null
          created_at?: string
          feedback?: string | null
          final_marks?: number | null
          id?: string
          question_id: string
          saved_at?: string
          teacher_marks?: number | null
          updated_at?: string
        }
        Update: {
          ai_marks?: number | null
          answer?: NonNullable<Json>
          attempt_id?: string
          auto_marks?: number | null
          created_at?: string
          feedback?: string | null
          final_marks?: number | null
          id?: string
          question_id?: string
          saved_at?: string
          teacher_marks?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responses_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "test_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      security_events: {
        Row: {
          event_type: string
          id: string
          ip_hash: string | null
          metadata: NonNullable<Json>
          occurred_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          ip_hash?: string | null
          metadata?: NonNullable<Json>
          occurred_at?: string
          user_id?: string | null
        }
        Update: {
          event_type?: string
          id?: string
          ip_hash?: string | null
          metadata?: NonNullable<Json>
          occurred_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      session_activity: {
        Row: {
          created_at: string
          expires_at: string
          last_seen_at: string
          revoked: boolean
          revoked_reason: string | null
          session_id: string
          started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          last_seen_at?: string
          revoked?: boolean
          revoked_reason?: string | null
          session_id: string
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          last_seen_at?: string
          revoked?: boolean
          revoked_reason?: string | null
          session_id?: string
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      submission_files: {
        Row: {
          created_at: string
          id: string
          mime: string
          original_name: string
          sha256: string | null
          size_bytes: number
          storage_path: string
          submission_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mime: string
          original_name: string
          sha256?: string | null
          size_bytes: number
          storage_path: string
          submission_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mime?: string
          original_name?: string
          sha256?: string | null
          size_bytes?: number
          storage_path?: string
          submission_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "submission_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          assignment_id: string
          created_at: string
          deleted_at: string | null
          id: string
          is_late: boolean
          review_request_note: string | null
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_late?: boolean
          review_request_note?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string | null
          updated_at?: string
          version: number
        }
        Update: {
          assignment_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_late?: boolean
          review_request_note?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_allowlist: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          id: string
          notes: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          id?: string
          notes?: string
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          id?: string
          notes?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_allowlist_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      terms: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          is_active: boolean
          name: string
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          is_active?: boolean
          name: string
          starts_on: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          is_active?: boolean
          name?: string
          starts_on?: string
          updated_at?: string
        }
        Relationships: []
      }
      test_attempts: {
        Row: {
          active_session_id: string | null
          attempt_no: number
          created_at: string
          deadline_at: string
          id: string
          max_score: number
          mode: Database["public"]["Enums"]["test_mode"]
          question_order: NonNullable<Json>
          reopen_reason: string | null
          reopened_by: string | null
          score: number | null
          started_at: string
          status: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          submit_reason: string | null
          submitted_at: string | null
          test_id: string
          test_version: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_session_id?: string | null
          attempt_no: number
          created_at?: string
          deadline_at: string
          id?: string
          max_score?: number
          mode: Database["public"]["Enums"]["test_mode"]
          question_order?: NonNullable<Json>
          reopen_reason?: string | null
          reopened_by?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id: string
          submit_reason?: string | null
          submitted_at?: string | null
          test_id: string
          test_version?: number
          updated_at?: string
        }
        Update: {
          active_session_id?: string | null
          attempt_no?: number
          created_at?: string
          deadline_at?: string
          id?: string
          max_score?: number
          mode?: Database["public"]["Enums"]["test_mode"]
          question_order?: NonNullable<Json>
          reopen_reason?: string | null
          reopened_by?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["attempt_status"]
          student_id?: string
          submit_reason?: string | null
          submitted_at?: string | null
          test_id?: string
          test_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_attempts_reopened_by_fkey"
            columns: ["reopened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_attempts_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_classes: {
        Row: {
          class_id: string
          test_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          test_id: string
        }
        Update: {
          class_id?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_classes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_classes_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      tests: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string
          desktop_only: boolean
          duration_minutes: number
          id: string
          is_open_a1: boolean
          locked_at: string | null
          mode: Database["public"]["Enums"]["test_mode"]
          opens_at: string | null
          results_published_at: string | null
          shuffle: boolean
          status: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description?: string
          desktop_only?: boolean
          duration_minutes: number
          id?: string
          is_open_a1?: boolean
          locked_at?: string | null
          mode: Database["public"]["Enums"]["test_mode"]
          opens_at?: string | null
          results_published_at?: string | null
          shuffle?: boolean
          status?: Database["public"]["Enums"]["content_status"]
          title: string
          topic_id?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string
          desktop_only?: boolean
          duration_minutes?: number
          id?: string
          is_open_a1?: boolean
          locked_at?: string | null
          mode?: Database["public"]["Enums"]["test_mode"]
          opens_at?: string | null
          results_published_at?: string | null
          shuffle?: boolean
          status?: Database["public"]["Enums"]["content_status"]
          title?: string
          topic_id?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      topics: {
        Row: {
          created_at: string
          id: string
          level: string
          position: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level?: string
          position?: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          position?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      violations: {
        Row: {
          attempt_id: string
          counted: boolean
          details: NonNullable<Json>
          event_id: string
          id: string
          occurred_at: string
          type: Database["public"]["Enums"]["violation_type"]
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          counted?: boolean
          details?: NonNullable<Json>
          event_id: string
          id?: string
          occurred_at?: string
          type: Database["public"]["Enums"]["violation_type"]
        }
        Update: {
          attempt_id?: string
          counted?: boolean
          details?: NonNullable<Json>
          event_id?: string
          id?: string
          occurred_at?: string
          type?: Database["public"]["Enums"]["violation_type"]
        }
        Relationships: [
          {
            foreignKeyName: "violations_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "test_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_set_role: {
        Args: {
          p_new_role: Database["public"]["Enums"]["app_role"]
          p_reason: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_set_status: {
        Args: {
          p_reason: string
          p_status: Database["public"]["Enums"]["user_status"]
          p_user_id: string
        }
        Returns: Json
      }
      approve_grade: {
        Args: {
          p_feedback?: string
          p_final_marks?: number
          p_publish?: boolean
          p_response_id?: string
          p_submission_id?: string
        }
        Returns: Json
      }
      check_practice_answer: {
        Args: { p_answer: Json; p_attempt_id: string; p_question_id: string }
        Returns: Json
      }
      create_submission: {
        Args: { p_assignment_id: string; p_files: Json }
        Returns: Json
      }
      get_class_analytics: {
        Args: {
          p_class_id: string
          p_mode?: Database["public"]["Enums"]["test_mode"]
          p_test_id: string
        }
        Returns: Json
      }
      get_class_attempts: {
        Args: { p_class_id: string; p_test_id: string }
        Returns: Json
      }
      get_my_attempt_results: { Args: { p_attempt_id: string }; Returns: Json }
      get_my_attempts: { Args: { p_test_id?: string }; Returns: Json }
      get_public_flags: { Args: Record<PropertyKey, never>; Returns: Json }
      hook_before_user_created: { Args: { event: Json }; Returns: Json }
      join_class: { Args: { p_code: string }; Returns: Json }
      publish_results: { Args: { p_test_id: string }; Returns: Json }
      record_consent: {
        Args: { p_ai?: boolean; p_privacy: boolean }
        Returns: Json
      }
      record_violation: {
        Args: {
          p_attempt_id: string
          p_details?: Json
          p_event_id: string
          p_type: Database["public"]["Enums"]["violation_type"]
        }
        Returns: Json
      }
      reopen_attempt: {
        Args: {
          p_attempt_id: string
          p_extra_minutes: number
          p_reason: string
        }
        Returns: Json
      }
      request_review: {
        Args: { p_note: string; p_submission_id: string }
        Returns: Json
      }
      save_response: {
        Args: { p_answer: Json; p_attempt_id: string; p_question_id: string }
        Returns: Json
      }
      session_heartbeat: { Args: Record<PropertyKey, never>; Returns: Json }
      set_class_join_code: {
        Args: { p_class_id: string; p_code: string; p_enabled?: boolean }
        Returns: Json
      }
      start_attempt: {
        Args: { p_client_env?: Json; p_test_id: string }
        Returns: Json
      }
      submit_attempt: {
        Args: { p_attempt_id: string; p_reason?: string }
        Returns: Json
      }
      tutor_guard: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role: "vit_student" | "general_learner" | "teacher" | "admin"
      attempt_status:
        | "in_progress"
        | "submitted"
        | "auto_submitted"
        | "reopened"
        | "graded"
        | "published"
      content_status: "draft" | "published" | "archived"
      enrolment_status: "pending" | "active" | "removed"
      eval_source: "ai" | "teacher"
      exam_status: "scheduled" | "rescheduled" | "cancelled" | "completed"
      job_status:
        | "queued"
        | "processing"
        | "succeeded"
        | "failed"
        | "needs_review"
        | "cancelled"
      question_type:
        | "mcq"
        | "multi_select"
        | "true_false"
        | "fill_blank"
        | "matching"
        | "reorder"
        | "short_answer"
        | "essay"
        | "listening"
      resource_type: "file" | "youtube_unlisted" | "link"
      submission_status:
        | "draft"
        | "submitted"
        | "late"
        | "review_requested"
        | "graded"
      test_mode: "practice" | "graded"
      user_status: "pending_verification" | "active" | "deactivated"
      violation_type:
        | "fullscreen_exit"
        | "visibility_hidden"
        | "window_blur"
        | "copy_attempt"
        | "paste_attempt"
        | "context_menu"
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
      app_role: ["vit_student", "general_learner", "teacher", "admin"],
      attempt_status: [
        "in_progress",
        "submitted",
        "auto_submitted",
        "reopened",
        "graded",
        "published",
      ],
      content_status: ["draft", "published", "archived"],
      enrolment_status: ["pending", "active", "removed"],
      eval_source: ["ai", "teacher"],
      exam_status: ["scheduled", "rescheduled", "cancelled", "completed"],
      job_status: [
        "queued",
        "processing",
        "succeeded",
        "failed",
        "needs_review",
        "cancelled",
      ],
      question_type: [
        "mcq",
        "multi_select",
        "true_false",
        "fill_blank",
        "matching",
        "reorder",
        "short_answer",
        "essay",
        "listening",
      ],
      resource_type: ["file", "youtube_unlisted", "link"],
      submission_status: [
        "draft",
        "submitted",
        "late",
        "review_requested",
        "graded",
      ],
      test_mode: ["practice", "graded"],
      user_status: ["pending_verification", "active", "deactivated"],
      violation_type: [
        "fullscreen_exit",
        "visibility_hidden",
        "window_blur",
        "copy_attempt",
        "paste_attempt",
        "context_menu",
      ],
    },
  },
} as const
