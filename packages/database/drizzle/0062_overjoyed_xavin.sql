ALTER TABLE "training_session_exercises" ADD COLUMN "note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD COLUMN "note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "training_session_exercises" ADD CONSTRAINT "training_exercises_note_length" CHECK (length("training_session_exercises"."note") <= 1000);--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_note_length" CHECK (length("workout_exercises"."note") <= 1000);