import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import "./Hero.css";
import heroVideo from "../Assets/hero_video.mp4";
import heroPoster from "../Assets/Editorial/hero_aj1.jpg";

const ShieldCheckIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2.5L4.5 5.8v5.7c0 4.8 3.2 9.1 7.5 10.5 4.3-1.4 7.5-5.7 7.5-10.5V5.8L12 2.5z" />
    <path d="M8.8 12.2l2.1 2.1 4.4-4.5" />
  </svg>
);

const TruckIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="6" width="13" height="10" rx="1" />
    <path d="M15 9h4.2l2.8 3.2V16h-7V9z" />
    <circle cx="6.5" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </svg>
);

const LockIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const MapPinIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 1 1 13 0C18.5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.8" r="2.3" />
  </svg>
);

const TRUST_ITEMS = [
  {
    icon: <ShieldCheckIcon />,
    title: "100% AUTHENTIC",
    subtitle: "Verified products only",
  },
  {
    icon: <TruckIcon />,
    title: "1–3 DAY DELIVERY",
    subtitle: "Fast & reliable shipping",
  },
  {
    icon: <LockIcon />,
    title: "SECURE CHECKOUT",
    subtitle: "Multiple payment options",
  },
  {
    icon: <MapPinIcon />,
    title: "PH BASED",
    subtitle: "Proudly local",
  },
];

const Hero = () => {
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef(null);

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleScrollToNewArrivals = (e) => {
    const el = document.getElementById("new-arrivals");
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section className="hero-editorial">
      <div className="hero-stage">
        <div className="hero-media" aria-hidden="true">
          <video
            className="hero-media-video"
            ref={videoRef}
            autoPlay
            muted={isMuted}
            loop
            playsInline
            poster={heroPoster}
          >
            <source src={heroVideo} type="video/mp4" />
          </video>
          <div className="hero-media-vignette" />
        </div>

        <div className="hero-container">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="hero-eyebrow-dash" aria-hidden="true" />
              <span>AUTHENTIC. CURATED. REAL.</span>
            </div>

            <h1 className="hero-headline">
              <span className="hero-headline-line">STEP INTO</span>
              <span className="hero-headline-line">
                SOMETHING REAL<span className="hero-period" aria-hidden="true" />
              </span>
            </h1>

            <p className="hero-subtext">
              Curated sneakers, collectibles, bags &amp; watches.
              <br />
              Authentic. Always. Based in the Philippines.
            </p>

            <div className="hero-actions">
              <Link to="/shoes" className="hero-cta-primary">
                SHOP NOW
              </Link>
              <a
                href="#new-arrivals"
                onClick={handleScrollToNewArrivals}
                className="hero-cta-secondary"
              >
                NEW ARRIVALS
              </a>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="hero-mute-btn"
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute hero video" : "Mute hero video"}
          title={isMuted ? "Unmute video" : "Mute video"}
        >
          {isMuted ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.09V4z" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
            </svg>
          )}
        </button>
        <div className="hero-trust-bar">
          <div className="hero-trust-inner">
            {TRUST_ITEMS.map((item) => (
              <div className="hero-trust-item" key={item.title}>
                <span className="hero-trust-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <div className="hero-trust-copy">
                  <span className="hero-trust-title">{item.title}</span>
                  <span className="hero-trust-sub">{item.subtitle}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
