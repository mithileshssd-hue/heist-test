export default function PhotorealProfessorBackdrop() {
  return (
    <div
      className="hero-backdrop hero-professor-backdrop"
      data-asset-source="temporary-supplied-photo"
      data-motion="camera-only"
    >
      <div className="hero-professor-frame poster-center">
        <img
          src="/assets/performers/professor.jpg"
          alt=""
          className="hero-bg hero-professor-photo"
          width={896}
          height={1200}
          loading="eager"
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="hero-professor-light" aria-hidden="true" />
      <div className="hero-professor-vignette" aria-hidden="true" />
      <div className="hero-professor-test-label" role="note">
        TEMPORARY SUPPLIED PHOTO // CAMERA TEST // NO NATURAL MOTION
      </div>
    </div>
  );
}
