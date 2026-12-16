import React, { useRef, useState } from "react";
import "./NewsLetter.css";
import { subscribeNewsletter } from "../../services/api";

const ATTEMPT_WINDOW_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const NewsLetter = () => {
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const attemptTimesRef = useRef([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (subscribing) return;

    const now = Date.now();
    attemptTimesRef.current = attemptTimesRef.current.filter(
      (t) => now - t < ATTEMPT_WINDOW_MS
    );
    if (attemptTimesRef.current.length >= MAX_ATTEMPTS) {
      setFeedback({
        type: "error",
        message: "Too many attempts. Please wait a minute and try again.",
      });
      return;
    }
    attemptTimesRef.current.push(now);

    if (!trimmed) {
      setFeedback({ type: "error", message: "Please enter your email address." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFeedback({ type: "error", message: "Please enter a valid email address." });
      return;
    }

    setSubscribing(true);
    setFeedback({ type: "", message: "" });
    try {
      const data = await subscribeNewsletter(trimmed);
      if (data.success) {
        setFeedback({
          type: "success",
          message: data.message || "You're in. Welcome to the GoodSoles PH Collective.",
        });
        setEmail("");
      } else {
        setFeedback({
          type: "error",
          message: data.error || "Could not complete registration. Please try again.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error. Please check your connection and try again.",
      });
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <section className="nl-section" aria-labelledby="collective-heading">
      <div className="nl-shell">
        <div className="nl-card">
          <div className="nl-left">
            <div className="nl-eyebrow">
              <span className="nl-eyebrow-dash" aria-hidden="true" />
              <span>PRIORITY ACCESS</span>
            </div>
            <h2 id="collective-heading" className="nl-headline">
              JOIN THE COLLECTIVE
            </h2>
            <p className="nl-copy">
              Gain priority access to limited drops, curated collections, and private in-store events.
            </p>
          </div>

          <div className="nl-right">
            <form className="nl-form" onSubmit={handleSubmit} noValidate>
              <label htmlFor="newsletter-email" className="nl-label">
                EMAIL ADDRESS
              </label>
              <div className="nl-input-row">
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="nl-input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (feedback.message) setFeedback({ type: "", message: "" });
                  }}
                  disabled={subscribing}
                  aria-invalid={feedback.type === "error"}
                  aria-describedby={feedback.message ? "nl-feedback" : undefined}
                />
                <button
                  type="submit"
                  className="nl-submit"
                  disabled={subscribing}
                >
                  {subscribing ? "REGISTERING…" : "REGISTER"}
                </button>
              </div>

              {feedback.message && (
                <p
                  id="nl-feedback"
                  role={feedback.type === "error" ? "alert" : "status"}
                  className={`nl-feedback nl-feedback--${feedback.type}`}
                >
                  {feedback.message}
                </p>
              )}
            </form>

            <ul className="nl-trust-list">
              <li className="nl-trust-item">
                <span className="nl-trust-icon"><CheckIcon /></span>
                <span>Authenticity certified</span>
              </li>
              <li className="nl-trust-item">
                <span className="nl-trust-icon"><CheckIcon /></span>
                <span>Secure transactions</span>
              </li>
              <li className="nl-trust-item">
                <span className="nl-trust-icon"><CheckIcon /></span>
                <span>Expert curation</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NewsLetter;
