CREATE TABLE play_enrolments (
  student_id uuid PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  enabled_by uuid REFERENCES users(id) ON DELETE SET NULL,
  policy_version text NOT NULL, enabled_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE play_progress (
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE, skill_id text NOT NULL,
  progress jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(student_id, skill_id)
);
CREATE TABLE play_rounds (
  id uuid PRIMARY KEY, student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  skill_id text NOT NULL, mode text NOT NULL CHECK(mode IN ('practice','review')),
  state jsonb NOT NULL, summary jsonb, day text NOT NULL CHECK(day ~ '^\d{4}-\d{2}-\d{2}$'),
  started_by uuid REFERENCES users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz
);
CREATE INDEX play_rounds_student ON play_rounds(student_id, finished_at);
CREATE TABLE play_answers (
  round_id uuid NOT NULL REFERENCES play_rounds(id) ON DELETE CASCADE, step integer NOT NULL CHECK(step >= 0),
  item_id text NOT NULL, response jsonb NOT NULL, correct boolean NOT NULL, record jsonb NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(round_id, step)
);
CREATE TABLE play_days (
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE, day text NOT NULL CHECK(day ~ '^\d{4}-\d{2}-\d{2}$'),
  rounds integer NOT NULL DEFAULT 0, questions integer NOT NULL DEFAULT 0, correct integer NOT NULL DEFAULT 0,
  sparks integer NOT NULL DEFAULT 0, ms integer NOT NULL DEFAULT 0, PRIMARY KEY(student_id, day)
)
