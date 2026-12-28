CREATE TEMP TABLE retired_contact_assets ON COMMIT DROP AS
SELECT DISTINCT household_id, media_id FROM public.contact_media;--> statement-breakpoint
DROP TABLE public.contact_media, public.contact_entry_people, public.contact_entries, public.contacts;--> statement-breakpoint
DROP FUNCTION public.check_contact_entry_people();--> statement-breakpoint
DELETE FROM public.media AS asset
USING pg_temp.retired_contact_assets AS retired
WHERE asset.household_id = retired.household_id AND asset.id = retired.media_id
  AND NOT EXISTS (SELECT FROM public.recipe_media WHERE media_id = asset.id)
  AND NOT EXISTS (SELECT FROM public.calendar_media WHERE media_id = asset.id)
  AND NOT EXISTS (SELECT FROM public.list_media WHERE media_id = asset.id)
  AND NOT EXISTS (SELECT FROM public.exercise_media WHERE media_id = asset.id);--> statement-breakpoint
DELETE FROM public.household_module_settings WHERE module_key = 'contacts';--> statement-breakpoint
UPDATE public.household_members
SET module_order = module_order - 'contacts'
WHERE module_order ? 'contacts';
