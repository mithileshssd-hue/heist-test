import "../styles/contact.css";

export default function ContactPage() {
  return (
    <main className="contact-page">
      <div className="contact-bg-wrap" aria-hidden="true">
        <img src="/images/schedule-background.png" alt="" className="contact-bg-img" />
        <div className="contact-bg-overlay" />
      </div>

      <div className="contact-container">
        <header className="contact-hero">
          <div className="contact-kicker">// SUPPORT &amp; ASSISTANCE //</div>
          <div className="contact-title-row">
            <span className="contact-headset" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M4 13a8 8 0 0 1 16 0" />
                <rect x="3" y="13" width="4" height="6" rx="1.5" />
                <rect x="17" y="13" width="4" height="6" rx="1.5" />
                <path d="M19 19v1a2 2 0 0 1-2 2h-4" />
              </svg>
            </span>
            <h1 className="display contact-title">CONTACT &amp; HELP DESK</h1>
          </div>
          <div className="contact-brushstroke" aria-hidden="true" />
        </header>

        <section className="contact-cards-grid" aria-label="Contact and help desk channels">
          <article className="contact-card contact-card--red">
            <div className="contact-hex-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
            </div>
            <h2 className="display contact-card-title">EMAIL SUPPORT</h2>
            <div className="contact-card-rule" aria-hidden="true" />
            <a href="mailto:pentafest@kpriet.ac.in" className="contact-link">
              pentafest@kpriet.ac.in
            </a>
          </article>

          <article className="contact-card contact-card--gold contact-card--helpline">
            <div className="contact-hex-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z" />
              </svg>
            </div>
            <h2 className="display contact-card-title">HELP LINE</h2>
            <div className="contact-card-rule" aria-hidden="true" />
            <ul className="contact-helpline-list">
              <li>
                <span>Test</span>
                <a href="tel:+919368103353">0000000000</a>
              </li>
              <li>
                <span>test</span>
                <a href="tel:+917826825822">1234567890</a>
              </li>
              <li>
                <span>test</span>
                <a href="tel:+917208679937">0000000000</a>
              </li>
            </ul>
          </article>

          <article className="contact-card contact-card--red">
            <div className="contact-hex-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2.2" />
              </svg>
            </div>
            <h2 className="display contact-card-title">VENUE</h2>
            <div className="contact-card-rule" aria-hidden="true" />
            <p className="contact-card-text">
              KPR Institute of Engineering and Technology, Coimbatore
            </p>
          </article>

          <article className="contact-card contact-card--gold">
            <div className="contact-hex-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>
            <h2 className="display contact-card-title">SUPPORT HOURS</h2>
            <div className="contact-card-rule" aria-hidden="true" />
            <p className="contact-card-text">Monday – Saturday, 9 AM – 4 PM</p>
          </article>
        </section>

        <section className="contact-cta-strip" aria-label="Send a message">
          <div className="contact-cta-left">
            <span className="contact-cta-script">Get in Touch!</span>
            <span className="contact-cta-underline" aria-hidden="true" />
          </div>
          <div className="contact-cta-sep" aria-hidden="true" />
          <p className="contact-cta-copy">
            Have a query about registration, events, or campus facilities? Our team is here to help
            you!
          </p>
          <div className="contact-cta-sep" aria-hidden="true" />
          <a href="mailto:pentafest@kpriet.ac.in" className="contact-cta-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
              <path d="M22 2 11 13" />
              <path d="m22 2-7 20-4-9-9-4Z" />
            </svg>
            <span>SEND A MESSAGE</span>
            <span className="contact-cta-arrow">→</span>
          </a>
        </section>
      </div>
    </main>
  );
}
