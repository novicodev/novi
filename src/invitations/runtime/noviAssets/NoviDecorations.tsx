import type { DesignConfig } from "../invitationConfigV1";
import {
  getNoviAsset,
  isNoviAssetPlacementAllowed,
  type NoviDecorationPlacement,
} from "./catalog";
import "./novi-decorations.css";

type NoviDecorationsProps = {
  decorations: DesignConfig["decorations"];
  placement: NoviDecorationPlacement;
  className?: string;
};

/**
 * Renders only catalog-backed decoration. The component remains defensive so
 * a stale or malformed snapshot simply omits a decoration instead of leaving
 * a broken image, focus target, or layout hole.
 */
export function NoviDecorations({
  decorations,
  placement,
  className,
}: NoviDecorationsProps) {
  const assets = decorations
    .filter((decoration) => decoration.placement === placement)
    .flatMap((decoration) => {
      const asset = getNoviAsset(decoration.assetKey);
      return asset && isNoviAssetPlacementAllowed(asset.assetKey, placement) ? [asset] : [];
    });

  if (assets.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className={["novi-decorations", `novi-decorations--${placement}`, className]
        .filter(Boolean)
        .join(" ")}
      data-novi-decoration-placement={placement}
    >
      {assets.map((asset) => (
        // The catalog owns these local, fixed-size files. A raw image preserves
        // the layer's exact responsive anchor without turning decoration into a
        // content/LCP candidate.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="novi-decorations__asset"
          draggable={false}
          height={asset.dimensions.height}
          key={asset.assetKey}
          src={asset.source}
          width={asset.dimensions.width}
        />
      ))}
    </div>
  );
}
