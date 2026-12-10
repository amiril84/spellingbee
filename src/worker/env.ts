export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  EMAIL?: SendEmail;
  // vars
  APP_URL: string;
  EMAIL_PROVIDER: 'cloudflare' | 'resend' | 'console';
  EMAIL_FROM: string;
  EMAIL_FROM_NAME: string;
  GEMINI_MODEL: string;
  CLAUDE_MODEL: string;
  EXAM_READ_COUNT: string;
  EXAM_GAP_SECONDS: string;
  EXAM_ANSWER_SECONDS: string;
  STUDY_MAX_LISTENS: string;
  MAX_RECORDING_SECONDS: string;
  DAILY_AI_LIMIT: string;
  // secrets
  ADMIN_EMAILS?: string;
  OTP_SECRET?: string;
  GEMINI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  RESEND_API_KEY?: string;
  /** Local development only: when "1", OTP codes are returned in the API response. */
  DEV_SHOW_OTP?: string;
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  role: 'learner' | 'admin';
  invite_id: string | null;
  prefs: string;
  created_at: number;
  last_seen_at: number | null;
}

export type AppEnv = { Bindings: Env; Variables: { user: UserRow; authSessionId: string } };
