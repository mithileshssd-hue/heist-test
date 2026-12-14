import type { HeroPosterSlotResolution } from "../../services/heroPosterAssets";
import type { CharacterId } from "../../types/heist";
import "../../styles/hero-responsive.css";

interface HeroPosterBackdropProps {
  slots: HeroPosterSlotResolution;
  selectedCharacter?: CharacterId;
}

export default function HeroPosterBackdrop(_props: HeroPosterBackdropProps) {
  return (
    <div className="hero-poster-backdrop" aria-hidden="true">
      <picture className="hero-unified-picture">
        <source
          media="(max-width: 767px)"
          srcSet="/assets/reference-preview/homepage-mobile.jpeg"
        />
        <source
          media="(min-width: 768px) and (max-width: 1199px), (min-width: 1024px) and (max-width: 1366px) and (orientation: portrait)"
          srcSet="/assets/reference-preview/homepage-tablet.jpeg"
        />
        <img
          src="/assets/reference-preview/homepage-final.jpeg"
          alt=""
          className="hero-unified-poster"
          loading="eager"
          decoding="async"
        />
      </picture>
    </div>
  );
}
