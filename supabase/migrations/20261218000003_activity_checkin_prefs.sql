-- Mahi's 2027 — Configurable Daily Activity Status Check-In Push Preferences (IST)

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS activity_checkin_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS activity_checkin_interval_hours INTEGER NOT NULL DEFAULT 3
    CHECK (activity_checkin_interval_hours IN (1, 2, 3, 4, 6)),
  ADD COLUMN IF NOT EXISTS activity_checkin_start_time TIME NOT NULL DEFAULT '05:30:00',
  ADD COLUMN IF NOT EXISTS activity_checkin_end_time TIME NOT NULL DEFAULT '22:30:00',
  ADD COLUMN IF NOT EXISTS last_activity_checkin_slot TEXT NOT NULL DEFAULT '';
