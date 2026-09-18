import type { InvitationAsset } from "@/invitations/runtime/types";

type HeroMediaProps = {
  asset?: Pick<InvitationAsset, "src" | "alt"> | null;
  fallback?: React.ReactNode;
  className?: string;
  imageClassName?: string;
};

/** Semantic hero media with an explicit, accessible missing-media state. */
export function HeroMedia({ asset, fallback, className, imageClassName }: HeroMediaProps) {
  if (!asset?.src) return fallback ? <div className={className}>{fallback}</div> : null;
  return (
    <figure className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset.src} alt={asset.alt} className={imageClassName} />
    </figure>
  );
}
