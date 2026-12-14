export default function AboutOperationArtwork() {
  return (
    <div className="about-gold-artwork-col">
      <div className="about-gold-frame">
        <div className="about-gold-frame-diagonals" aria-hidden="true" />

        {/* Outer Clockwise Ring */}
        <svg
          className="about-gold-ring about-gold-ring--outer"
          viewBox="0 0 400 400"
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="186"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="1.5"
            strokeDasharray="24 8 6 8"
          />
          <circle
            cx="200"
            cy="200"
            r="174"
            fill="none"
            stroke="#FFF1B8"
            strokeWidth="2.2"
            strokeDasharray="68 42 18 42"
          />
        </svg>

        {/* Inner Anticlockwise Ring */}
        <svg
          className="about-gold-ring about-gold-ring--inner"
          viewBox="0 0 400 400"
          aria-hidden="true"
        >
          <circle
            cx="200"
            cy="200"
            r="158"
            fill="none"
            stroke="#FFC107"
            strokeWidth="1.4"
            strokeDasharray="10 6 2 6"
          />
          <circle
            cx="200"
            cy="200"
            r="146"
            fill="none"
            stroke="#A66A00"
            strokeWidth="1.2"
            strokeDasharray="40 20"
          />
        </svg>

        {/* Stationary Centered Red-Hooded Theatrical Mask */}
        <div className="about-gold-mask-wrap">
          <img
            src="/assets/reference-preview/about-mask.png"
            alt="Pentafest theatrical mask emblem"
            className="about-gold-mask-img"
            width={512}
            height={512}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </div>
  );
}
