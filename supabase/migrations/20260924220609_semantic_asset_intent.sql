-- Persist explicit semantic intent for private project media. Intent is never
-- inferred from file name, upload order, or MIME type; MIME only constrains a
-- reviewer-selected intent. Public Runtime copies remain handled separately.
alter table public.project_assets
  add column asset_intent text,
  add column display_order smallint,
  add column approved_alt text,
  add column approved_caption text,
  add column focal_point text,
  add column crop_mode text,
  add column audio_title text,
  add column audio_artist text;

alter table public.project_assets
  add constraint project_assets_intent_check
    check (asset_intent is null or asset_intent in ('hero', 'gallery', 'audio', 'logo')),
  add constraint project_assets_intent_authorization_check
    check (asset_intent is null or (purpose = 'invitation' and usage_consent_at is not null)),
  add constraint project_assets_intent_mime_check
    check (
      asset_intent is null
      or (asset_intent in ('hero', 'gallery', 'logo') and mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif'))
      or (asset_intent = 'audio' and mime_type in ('audio/mpeg', 'audio/mp4', 'audio/ogg'))
    ),
  add constraint project_assets_intent_order_check
    check ((asset_intent = 'gallery') = (display_order is not null) and (display_order is null or display_order between 0 and 23)),
  add constraint project_assets_intent_image_metadata_check
    check (
      (asset_intent in ('hero', 'gallery', 'logo') and approved_alt is not null)
      or (approved_alt is null and approved_caption is null and focal_point is null and crop_mode is null)
    ),
  add constraint project_assets_intent_audio_metadata_check
    check (
      asset_intent <> 'audio'
      or (audio_title is not null and char_length(audio_title) between 1 and 160 and (audio_artist is null or char_length(audio_artist) between 1 and 160))
    ),
  add constraint project_assets_intent_text_bounds_check
    check (
      (approved_alt is null or char_length(approved_alt) between 1 and 300)
      and (approved_caption is null or char_length(approved_caption) between 1 and 300)
      and (focal_point is null or focal_point in ('top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right'))
      and (crop_mode is null or crop_mode in ('cover', 'contain'))
      and (asset_intent <> 'logo' or crop_mode is distinct from 'cover')
    );

create unique index project_assets_singleton_intent_per_project
  on public.project_assets (project_id, asset_intent)
  where asset_intent in ('hero', 'audio', 'logo');
create unique index project_assets_gallery_order_per_project
  on public.project_assets (project_id, display_order)
  where asset_intent = 'gallery';

comment on column public.project_assets.asset_intent is
  'Reviewer-selected semantic purpose for one authorized project asset; never inferred from source order or filename.';

-- Rollback (down):
--   drop index if exists public.project_assets_gallery_order_per_project;
--   drop index if exists public.project_assets_singleton_intent_per_project;
--   alter table public.project_assets
--     drop constraint if exists project_assets_intent_text_bounds_check,
--     drop constraint if exists project_assets_intent_audio_metadata_check,
--     drop constraint if exists project_assets_intent_image_metadata_check,
--     drop constraint if exists project_assets_intent_order_check,
--     drop constraint if exists project_assets_intent_mime_check,
--     drop constraint if exists project_assets_intent_authorization_check,
--     drop constraint if exists project_assets_intent_check,
--     drop column if exists audio_artist,
--     drop column if exists audio_title,
--     drop column if exists crop_mode,
--     drop column if exists focal_point,
--     drop column if exists approved_caption,
--     drop column if exists approved_alt,
--     drop column if exists display_order,
--     drop column if exists asset_intent;
