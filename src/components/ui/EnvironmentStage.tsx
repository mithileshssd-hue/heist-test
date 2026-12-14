import type { ReactNode } from "react";
import { useEnvironmentAsset } from "../../hooks/useEnvironmentAsset";
import type { EnvironmentId } from "../../types/heist";

interface EnvironmentStageProps {
  environmentId: EnvironmentId;
  className?: string;
  bgClassName?: string;
  children?: ReactNode;
  showGround?: boolean;
  showAtmosphere?: boolean;
}

/**
 * Layered environment stack supporting approved KPRIET campus & academic venue plates
 * alongside atmospheric previs fallback. Never represents placeholder imagery as real KPRIET photography.
 */
export default function EnvironmentStage({
  environmentId,
  className = "",
  bgClassName = "env-layer-bg",
  children,
  showGround = true,
  showAtmosphere = true,
}: EnvironmentStageProps) {
  const env = useEnvironmentAsset(environmentId);

  return (
    <div
      className={`environment-stage ${className}`}
      data-environment={environmentId}
      data-environment-status={env.state}
      data-actual-kpriet={env.isActualKprietPhoto ? "true" : "false"}
    >
      <img
        src={env.backgroundSrc}
        alt={
          env.isActualKprietPhoto
            ? `KPRIET ${environmentId} environment`
            : "Atmospheric campus placeholder; approved KPRIET photography is pending"
        }
        className={bgClassName}
        decoding="async"
      />
      {env.midgroundSrc && (
        <img src={env.midgroundSrc} alt="" className="env-layer-mid" aria-hidden="true" />
      )}
      {showGround && <div className="env-layer-ground" aria-hidden="true" />}
      {env.contactShadowSrc && (
        <img src={env.contactShadowSrc} alt="" className="env-layer-shadow" aria-hidden="true" />
      )}
      {children}
      {env.foregroundSrc && (
        <img src={env.foregroundSrc} alt="" className="env-layer-fg" aria-hidden="true" />
      )}
      {showAtmosphere && <div className="env-layer-atmosphere" aria-hidden="true" />}
    </div>
  );
}
