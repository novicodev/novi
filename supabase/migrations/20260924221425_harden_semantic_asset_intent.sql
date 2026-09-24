-- PostgreSQL CHECK accepts UNKNOWN, so make every intent invariant explicitly
-- boolean. This prevents service-side/manual writes from attaching an intent
-- or review metadata to an unclassified or unauthorized source asset.
alter table public.project_assets
  drop constraint project_assets_intent_authorization_check,
  drop constraint project_assets_intent_order_check,
  drop constraint project_assets_intent_image_metadata_check,
  drop constraint project_assets_intent_audio_metadata_check,
  drop constraint project_assets_intent_text_bounds_check;

alter table public.project_assets
  add constraint project_assets_intent_authorization_check
    check (asset_intent is null or ((purpose = 'invitation' and usage_consent_at is not null) is true)),
  add constraint project_assets_intent_order_check
    check (
      case when asset_intent = 'gallery'
        then display_order between 0 and 23
        else display_order is null
      end
    ),
  add constraint project_assets_intent_image_metadata_check
    check (
      case
        when asset_intent in ('hero', 'gallery', 'logo') then approved_alt is not null
        when asset_intent is null or asset_intent = 'audio' then approved_alt is null and approved_caption is null and focal_point is null and crop_mode is null
        else false
      end
    ),
  add constraint project_assets_intent_audio_metadata_check
    check (
      case
        when asset_intent = 'audio' then audio_title is not null and char_length(audio_title) between 1 and 160 and (audio_artist is null or char_length(audio_artist) between 1 and 160)
        else audio_title is null and audio_artist is null
      end
    ),
  add constraint project_assets_intent_text_bounds_check
    check (
      (approved_alt is null or (char_length(approved_alt) between 1 and 300 and approved_alt !~* '[.](jpe?g|png|webp|gif|mp3|m4a|ogg|pdf)$'))
      and (approved_caption is null or char_length(approved_caption) between 1 and 300)
      and (focal_point is null or focal_point in ('top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right'))
      and (crop_mode is null or crop_mode in ('cover', 'contain'))
      and (asset_intent is distinct from 'logo' or crop_mode is distinct from 'cover')
    );

-- Rollback (down): restore the original Issue #161 constraints from
-- 20260924220609_semantic_asset_intent.sql.
