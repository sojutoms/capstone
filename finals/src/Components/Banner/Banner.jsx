import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import "./Banner.css";
import watchHero from "../Assets/Editorial/cat_watches.jpg";
import sneakerHero from "../Assets/Editorial/hero_aj1.jpg";
import collectibleHero from "../Assets/Editorial/cat_collectibles.jpg";

const SLIDE_DURATION_MS = 6000;

const SLIDES = [
  {
    num: "01",
    tabLabel: "WATCHES",
    category: "WATCHES",
    headline: ["FRESH DROPS.", "EVERY WEEK."],
    copy: "The latest watches, sneakers & more — curated for the culture.",
    ctaLabel: "Shop Watches",
    ctaTo: "/watch",
    image: watchHero,
    alt: "Matte black luxury diver watch in dark studio lighting",
  },
  {
    num: "02",
    tabLabel: "SNEAKERS",
    category: "SNEAKERS",
    headline: ["STEP INTO", "SOMETHING REAL."],
    copy: "Curated kicks and rare pairs — 100% authentic, based in the Philippines.",
    ctaLabel: "Shop Sneakers",
    ctaTo: "/shoes",
    image: sneakerHero,
    alt: "Red, white, and black Air Jordan 1 High sneaker in dark studio lighting",
  },
  {
    num: "03",
    tabLabel: "COLLECTIBLES",
    category: "COLLECTIBLES",
    headline: ["OWN A PIECE", "OF CULTURE."],
    copy: "Limited figures, rare finds, and statement pieces for collectors.",
    ctaLabel: "Shop Collectibles",
    ctaTo: "/collectibles",
    image: collectibleHero,
    alt: "Glossy black collectible figure in dark studio lighting",
  },
];

const ChevronLeft = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRight = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const Banner = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const touchStartXRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  // Preload the next slide image
  useEffect(() => {
    const nextIdx = (currentSlide + 1) % SLIDES.length;
    const img = new Image();
    img.src = SLIDES[nextIdx].image;
  }, [currentSlide]);

  // Auto-advance every 6s unless paused or reduced motion
  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [isPaused, prefersReducedMotion, currentSlide]);

  const handleKeyDown = (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      nextSlide();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prevSlide();
    }
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    touchStartXRef.current = null;
    if (diff > 50) nextSlide();
    else if (diff < -50) prevSlide();
  };

  const handleBlur = (e) => {
    if (containerRef.current && !containerRef.current.contains(e.relatedTarget)) {
      setIsPaused(false);
    }
  };

  const handleScrollNewArrivals = (e) => {
    const target = document.getElementById("new-arrivals");
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  const active = SLIDES[currentSlide];

  return (
    <section
      ref={containerRef}
      className={`gs-hero-slideshow ${isPaused ? "is-paused" : ""} ${
        prefersReducedMotion ? "reduced-motion" : ""
      }`}
      aria-roledescription="carousel"
      aria-label="Featured drops slideshow"
      tabIndex={0}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Crossfade photo layers */}
      <div className="gs-hero-slides" aria-hidden="true">
        {SLIDES.map((slide, idx) => (
          <div
            key={slide.num}
            className={`gs-hero-slide-layer ${idx === currentSlide ? "is-active" : ""}`}
          >
            <img
              src={slide.image}
              alt={slide.alt}
              className="gs-hero-slide-img"
              draggable="false"
            />
          </div>
        ))}
        <div className="gs-hero-scrim" />
      </div>

      {/* Main content shell (1320px) */}
      <div className="gs-hero-shell">
        <div className="gs-hero-copy" aria-live="polite">
          <div className="gs-hero-category">
            <span className="gs-hero-red-line" aria-hidden="true" />
            <span>{active.category}</span>
          </div>

          <h2 className="gs-hero-headline">
            {active.headline.map((line, i) => (
              <span key={i} className="gs-hero-headline-line">
                {line}
              </span>
            ))}
          </h2>

          <p className="gs-hero-subcopy">{active.copy}</p>

          <div className="gs-hero-actions">
            <Link to={active.ctaTo} className="gs-hero-btn-primary">
              {active.ctaLabel}
            </Link>
            <a
              href="#new-arrivals"
              onClick={handleScrollNewArrivals}
              className="gs-hero-btn-outline"
            >
              All new arrivals
            </a>
          </div>
        </div>

        {/* Bottom-right round prev/next controls */}
        <div className="gs-hero-footer">
          <div className="gs-hero-controls">
            <div className="gs-hero-nav-btns">
              <button
                type="button"
                className="gs-hero-round-btn"
                onClick={prevSlide}
                aria-label="Previous slide"
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                className="gs-hero-round-btn"
                onClick={nextSlide}
                aria-label="Next slide"
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Banner;
