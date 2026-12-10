ALTER TABLE "documents" ADD COLUMN "document_date" text;--> statement-breakpoint
UPDATE "documents" SET "document_date" = to_char("uploaded_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD');--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "document_date" SET DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'), ALTER COLUMN "document_date" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "documents_date_order" ON "documents" USING btree ("household_id","document_date","uploaded_at","id") WHERE "documents"."deleted_at" IS NULL;