import React, { useEffect, useRef, useState } from "react";
import "./VisitFollowSection.css";
import { STORE_INFO } from "../../config/storeInfo";

const FB_PAGE_URL = "https://www.facebook.com/goodsoles.ph";
const IG_PROFILE_URL = "https://www.instagram.com/goodsolesph/?hl=en";
const IG_EMBED_URL = "https://www.instagram.com/goodsolesph/embed";

let leafletLoaded = false;

const loadFacebookSdk = () => {
  if (!document.getElementById("fb-root")) {
    const root = document.createElement("div");
    root.id = "fb-root";
    document.body.appendChild(root);
  }
  if (window.FB) {
    window.FB.XFBML.parse();
    return;
  }
  if (document.getElementById("facebook-jssdk")) return;
  const script = document.createElement("script");
  script.id = "facebook-jssdk";
  script.src = "https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v19.0";
  script.async = true;
  script.defer = true;
  script.crossOrigin = "anonymous";
  document.body.appendChild(script);
};

const PinIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const ClockIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const PhoneIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

const InstagramIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const FacebookIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M24 12.07C24 5.44 18.63 0 12 0S0 5.44 0 12.07c0 5.99 4.39 10.95 10.13 11.85v-8.39H7.08v-3.47h3.05V9.43c0-3 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.52c-1.49 0-1.96.93-1.96 1.87v2.25h3.33l-.53 3.47h-2.8v8.39C19.61 23.02 24 18.06 24 12.07z" />
  </svg>
);

const VisitFollowSection = () => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const fbContainerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);

  // Load Leaflet assets once
  useEffect(() => {
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    if (leafletLoaded && window.L) {
      setMapReady(true);
      return;
    }

    const existing = document.getElementById("leaflet-js");
    if (existing) {
      const onLoad = () => {
        leafletLoaded = true;
        setMapReady(true);
      };
      existing.addEventListener("load", onLoad);
      return () => existing.removeEventListener("load", onLoad);
    }

    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => {
      leafletLoaded = true;
      setMapReady(true);
    };
    document.head.appendChild(script);
  }, []);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapReady || !mapRef.current || mapInstanceRef.current) return;
    const L = window.L;
    if (!L) return;

    const map = L.map(mapRef.current, {
      center: [STORE_INFO.lat, STORE_INFO.lng],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
      dragging: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const customIcon = L.divIcon({
      className: "",
      html: `
        <div style="
          width: 34px; height: 34px;
          background: #F5F5F7;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          border: 3px solid #F5F5F7;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
          display: flex; align-items: center; justify-content: center;
        ">
          <div style="
            width: 10px; height: 10px;
            background: #0B0B0C;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });

    L.marker([STORE_INFO.lat, STORE_INFO.lng], {
      icon: customIcon,
      title: STORE_INFO.brandName,
    }).addTo(map);

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [mapReady]);

  // Load original live Facebook Page plugin
  useEffect(() => {
    loadFacebookSdk();
    const timer = setTimeout(() => {
      if (window.FB && fbContainerRef.current) {
        window.FB.XFBML.parse(fbContainerRef.current);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    STORE_INFO.mapsQuery
  )}`;

  return (
    <section
      id="store-map"
      className="vf-section"
      aria-labelledby="visit-follow-heading"
    >
      <div className="vf-shell">
        <div className="vf-header">
          <div className="vf-eyebrow">
            <span className="vf-eyebrow-dash" aria-hidden="true" />
            <span>FLAGSHIP &amp; COMMUNITY</span>
          </div>
          <h2 id="visit-follow-heading" className="vf-title">
            VISIT THE STORE. JOIN THE FEED.
          </h2>
        </div>

        <div className="vf-grid">
          {/* Card 1: Physical Store */}
          <article className="vf-card">
            <div className="vf-card-head">
              <div className="vf-card-identity">
                <span className="vf-icon-badge vf-icon-badge--store" aria-hidden="true">
                  <PinIcon />
                </span>
                <div>
                  <h3 className="vf-card-title">FLAGSHIP STORE</h3>
                  <p className="vf-card-sub">Robinsons Galleria, QC</p>
                </div>
              </div>
              <span className="vf-live-pill">OPEN DAILY</span>
            </div>

            <div className="vf-map-wrap">
              {!mapReady && (
                <div className="vf-map-loading" aria-hidden="true">
                  Loading map…
                </div>
              )}
              <div ref={mapRef} className="vf-map-canvas" />
            </div>

            <div className="vf-store-details">
              <div className="vf-store-row">
                <span className="vf-store-icon"><PinIcon /></span>
                <span>{STORE_INFO.address}</span>
              </div>
              <div className="vf-store-row">
                <span className="vf-store-icon"><ClockIcon /></span>
                <span>{STORE_INFO.hours}</span>
              </div>
              <div className="vf-store-row">
                <span className="vf-store-icon"><PhoneIcon /></span>
                <a href={`tel:${STORE_INFO.phone.replace(/[^+\d]/g, "")}`}>
                  {STORE_INFO.phone}
                </a>
              </div>
            </div>

            <div className="vf-card-foot">
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="vf-btn-primary"
              >
                Get directions
              </a>
            </div>
          </article>

          {/* Card 2: Original Live Instagram Account Embed (@goodsolesph) */}
          <article className="vf-card">
            <div className="vf-card-head">
              <div className="vf-card-identity">
                <span className="vf-icon-badge" aria-hidden="true">
                  <InstagramIcon />
                </span>
                <div>
                  <h3 className="vf-card-title">@GOODSOLESPH</h3>
                  <p className="vf-card-sub">Official Instagram</p>
                </div>
              </div>
              <a
                href={IG_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vf-follow-chip"
              >
                FOLLOW
              </a>
            </div>

            <div className="vf-embed-wrap vf-embed-wrap--ig">
              <iframe
                src={IG_EMBED_URL}
                title="GoodSoles PH Official Instagram"
                className="vf-ig-iframe"
                frameBorder="0"
                scrolling="yes"
                allow="encrypted-media"
              />
            </div>

            <div className="vf-card-foot">
              <a
                href={IG_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vf-btn-outline"
              >
                View all posts
              </a>
            </div>
          </article>

          {/* Card 3: Original Live Facebook Page Timeline (GoodSoles PH) */}
          <article className="vf-card">
            <div className="vf-card-head">
              <div className="vf-card-identity">
                <span className="vf-icon-badge" aria-hidden="true">
                  <FacebookIcon />
                </span>
                <div>
                  <h3 className="vf-card-title">GOODSOLES PH</h3>
                  <p className="vf-card-sub">@goodsoles.ph</p>
                </div>
              </div>
              <a
                href={FB_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vf-follow-chip"
              >
                FOLLOW
              </a>
            </div>

            <div className="vf-embed-wrap vf-embed-wrap--fb" ref={fbContainerRef}>
              <div
                className="fb-page"
                data-href={FB_PAGE_URL}
                data-tabs="timeline"
                data-width="400"
                data-height="420"
                data-small-header="false"
                data-adapt-container-width="true"
                data-hide-cover="false"
                data-show-facepile="true"
              >
                <blockquote cite={FB_PAGE_URL} className="fb-xfbml-parse-ignore">
                  <a href={FB_PAGE_URL}>GoodSoles PH</a>
                </blockquote>
              </div>
            </div>

            <div className="vf-card-foot">
              <a
                href={FB_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vf-btn-outline"
              >
                Follow on Facebook
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};

export default VisitFollowSection;
