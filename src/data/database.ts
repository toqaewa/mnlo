// Database shape from supabase/migrations/.
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };

type PreferenceRow = {
  user_id: string;
  exercise_id: string;
  preference: string;
  updated_at: string;
};

type SavedWorkoutRow = {
  id: string;
  user_id: string;
  name: string;
  plan: Json;
  revision: number;
  created_at: string;
  updated_at: string;
};

type SessionRow = {
  id: string;
  user_id: string;
  source_workout_id: string | null;
  status: string;
  plan: Json;
  progress: Json;
  revision: number;
  started_at: string;
  finished_at: string | null;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      exercise_preferences: {
        Row: PreferenceRow;
        Insert: Pick<PreferenceRow, 'exercise_id' | 'preference'> & Partial<PreferenceRow>;
        Update: Partial<PreferenceRow>;
        Relationships: [];
      };
      saved_workouts: {
        Row: SavedWorkoutRow;
        Insert: Pick<SavedWorkoutRow, 'name' | 'plan'> & Partial<SavedWorkoutRow>;
        Update: Partial<SavedWorkoutRow>;
        Relationships: [];
      };
      workout_sessions: {
        Row: SessionRow;
        Insert: Pick<SessionRow, 'id' | 'plan'> & Partial<SessionRow>;
        Update: Partial<SessionRow>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      mnlo_history_overview: {
        Args: { owner_id: string; known_count: number };
        Returns: Json;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
