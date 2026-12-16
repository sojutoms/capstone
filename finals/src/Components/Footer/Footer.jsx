import React from "react";
import { Link } from "react-router-dom";
import "./Footer.css";
import footerLogo from "../Assets/logo.png";
import { STORE_INFO } from "../../config/storeInfo";

const InstagramSvg = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const FacebookSvg = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M24 12.07C24 5.44 18.63 0 12 0S0 5.44 0 12.07c0 5.99 4.39 10.95 10.13 11.85v-8.39H7.08v-3.47h3.05V9.43c0-3 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.52c-1.49 0-1.96.93-1.96 1.87v2.25h3.33l-.53 3.47h-2.8v8.39C19.61 23.02 24 18.06 24 12.07z" />
  </svg>
);

const YouTubeSvg = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.4-1.9.5-3.9.5-5.8 0-1.9-.1-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
  </svg>
);

const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-shell">
        <div className="footer-grid">
          {/* Column 1: Brand */}
          <div className="footer-col footer-brand-col">
            <Link to="/" className="footer-brand-link" onClick={() => window.scrollTo(0, 0)}>
              <img src={footerLogo} alt="" className="footer-logo-mark" aria-hidden="true" />
              <span className="footer-wordmark">{STORE_INFO.brandName}</span>
            </Link>
            <p className="footer-desc">
              Curated sneakers, watches, bags &amp; collectibles — 100% authentic, based in the Philippines.
            </p>
          </div>

          {/* Column 2: Shop */}
          <nav className="footer-col" aria-label="Shop categories">
            <h2 className="footer-col-heading">SHOP</h2>
            <ul className="footer-links">
              <li><Link to="/shoes">Sneakers</Link></li>
              <li><Link to="/watch">Watches</Link></li>
              <li><Link to="/bags">Bags</Link></li>
              <li><Link to="/collectibles">Collectibles</Link></li>
            </ul>
          </nav>

          {/* Column 3: Help */}
          <nav className="footer-col" aria-label="Customer help">
            <h2 className="footer-col-heading">HELP</h2>
            <ul className="footer-links">
              <li><Link to="/contact">Contact Us</Link></li>
              <li><Link to="/shipping">Shipping Info</Link></li>
              <li><Link to="/returns">Returns</Link></li>
              <li><Link to="/size-guide">Size Guide</Link></li>
              <li><Link to="/track-order">Track Order</Link></li>
              <li><Link to="/AboutUs">About Us</Link></li>
            </ul>
          </nav>

          {/* Column 4: Contact */}
          <div className="footer-col">
            <h2 className="footer-col-heading">CONTACT</h2>
            <div className="footer-contact-list">
              <p>
                <span>Email: </span>
                <a href={`mailto:${STORE_INFO.email}`}>{STORE_INFO.email}</a>
              </p>
              <p>
                <span>Phone: </span>
                <a href={`tel:${STORE_INFO.phone.replace(/[^+\d]/g, "")}`}>
                  {STORE_INFO.phone}
                </a>
              </p>
              <p>
                <span>Hours: </span>
                {STORE_INFO.hours}
              </p>
            </div>

            <div className="footer-socials">
              <a
                href={STORE_INFO.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-btn"
                aria-label="Follow GOODSOLES.PH on Instagram"
              >
                <InstagramSvg />
              </a>
              <a
                href={STORE_INFO.facebook.url}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-btn"
                aria-label="Follow GOODSOLES.PH on Facebook"
              >
                <FacebookSvg />
              </a>
              <a
                href={STORE_INFO.youtube.url}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-btn"
                aria-label="Watch GOODSOLES.PH on YouTube"
              >
                <YouTubeSvg />
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-legal">
            <p className="footer-copy">© 2026 {STORE_INFO.brandName}. All rights reserved.</p>
            <div className="footer-legal-links">
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
              <Link to="/cookies">Cookie Policy</Link>
            </div>
          </div>

          <div className="footer-payments" aria-label="Accepted payment methods">
            <span className="footer-payments-label">ACCEPTED PAYMENTS</span>
            <ul className="footer-payments-list">
              {STORE_INFO.paymentMethods.map((method) => (
                <li key={method} className="footer-payment-pill">
                  {method}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
