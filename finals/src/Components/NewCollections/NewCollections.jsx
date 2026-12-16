import React, { useEffect, useState, useCallback, useRef, useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import "./NewCollections.css";
import Item from "../Item/Item";
import Skeleton from "../Skeleton/Skeleton";
import API_BASE_URL from "../../services/api";
import { ShopContext } from "../../Context/ShopContext";

const ChevronLeftIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const useNumericPrice = () =>
  useCallback((item) => {
    if (!item) return undefined;

    if (item.sizes && typeof item.sizes === "object" && !Array.isArray(item.sizes)) {
      const sizeValues = Object.values(item.sizes);
      if (sizeValues.length > 0) {
        const prices = sizeValues
          .filter((s) => s && typeof s === "object" && s.price !== undefined)
          .map((s) => Number(s.price))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (prices.length > 0) return Math.min(...prices);
      }
    }

    if (Array.isArray(item.sizes) && item.sizes.length > 0) {
      const prices = item.sizes
        .map((s) => (s && typeof s === "object" ? Number(s.price) : Number(s)))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (prices.length > 0) return Math.min(...prices);
    }

    const candidates = [item.price, item.new_price, item.price_php, item.amount];
    for (const c of candidates) {
      const n = Number(c);
      if (Number.isFinite(n) && n > 0) return n;
    }

    if (item.priceRange && typeof item.priceRange === "object") {
      if (Number.isFinite(item.priceRange.min) && item.priceRange.min > 0) {
        return item.priceRange.min;
      }
    }

    return undefined;
  }, []);

const NewCollections = () => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);
  const [newCollection, setNewCollection] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retryTick, setRetryTick] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const trackRef = useRef(null);
  const resolvePrice = useNumericPrice();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`${API_BASE_URL}/newcollections`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setNewCollection(Array.isArray(data) ? data : []);
        }
      })
      .catch((err) => {
        console.error("Error fetching collections:", err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retryTick]);

  // Combine live /newcollections with existing showcase products from ShopContext
  // (sorted newest first, deduplicated by id) so the 5-column carousel always displays real products.
  const displayProducts = useMemo(() => {
    const merged = [];
    const seen = new Set();

    const pushUnique = (list) => {
      if (!Array.isArray(list)) return;
      for (const item of list) {
        if (!item || item.isDeleted) continue;
        const key = item.id ?? item._id;
        if (key !== undefined && seen.has(key)) continue;
        if (key !== undefined) seen.add(key);
        merged.push(item);
      }
    };

    pushUnique(newCollection);

    if (Array.isArray(all_product) && all_product.length > 0) {
      const newestFromCatalog = [...all_product].sort((a, b) => {
        const da = a.date ? new Date(a.date).getTime() : 0;
        const db = b.date ? new Date(b.date).getTime() : 0;
        if (db !== da) return db - da;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      });
      pushUnique(newestFromCatalog);
    }

    return merged.slice(0, 14);
  }, [newCollection, all_product]);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const timer = setTimeout(updateScrollButtons, 120);
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [displayProducts.length, updateScrollButtons]);

  const scrollCarousel = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.82, 280);
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const isStillLoading = (loading || isLoadingProducts) && displayProducts.length === 0;

  return (
    <section id="new-arrivals" className="new-arrivals-section" aria-labelledby="new-arrivals-heading">
      <div className="new-arrivals-inner">
        <div className="new-arrivals-header">
          <h2 id="new-arrivals-heading" className="new-arrivals-title">
            NEW ARRIVALS
          </h2>

          <div className="new-arrivals-controls">
            <Link to="/shoes?sort=newest" className="new-arrivals-view-all">
              VIEW ALL
            </Link>
            <div className="new-arrivals-header-arrows">
              <button
                type="button"
                className="carousel-circle-btn"
                onClick={() => scrollCarousel(-1)}
                disabled={!canScrollLeft}
                aria-label="Scroll new arrivals left"
              >
                <ChevronLeftIcon />
              </button>
              <button
                type="button"
                className="carousel-circle-btn"
                onClick={() => scrollCarousel(1)}
                disabled={!canScrollRight}
                aria-label="Scroll new arrivals right"
              >
                <ChevronRightIcon />
              </button>
            </div>
          </div>
        </div>

        {!isStillLoading && displayProducts.length === 0 ? (
          <div className="new-arrivals-empty">
            <p className="new-arrivals-empty-title">No products loaded yet</p>
            <p className="new-arrivals-empty-sub">
              Make sure your backend server is running to display your live showcase products.
            </p>
            <button
              type="button"
              className="new-arrivals-retry-btn"
              onClick={() => setRetryTick((t) => t + 1)}
            >
              RETRY
            </button>
          </div>
        ) : (
          <div className="new-arrivals-carousel-wrap">
            <button
              type="button"
              className="carousel-edge-btn carousel-edge-btn--left"
              onClick={() => scrollCarousel(-1)}
              disabled={!canScrollLeft}
              aria-label="Previous new arrivals"
            >
              <ChevronLeftIcon />
            </button>

            <div
              className="new-arrivals-track"
              ref={trackRef}
              onScroll={updateScrollButtons}
            >
              {isStillLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div className="new-arrivals-slide" key={i}>
                      <Skeleton />
                    </div>
                  ))
                : displayProducts.map((item, i) => {
                    const resolvedPrice = resolvePrice(item);
                    return (
                      <div className="new-arrivals-slide" key={item.id ?? i}>
                        <Item
                          id={item.id}
                          name={item.name}
                          image={item.image}
                          subImages={item.subImages}
                          brand={item.brand}
                          category={item.category}
                          stock={item.stock}
                          available={item.available}
                          sizes={item.sizes || item.variants || item.price_map}
                          price={resolvedPrice}
                          new_price={item.new_price}
                          isNew={Boolean(item.isNew)}
                        />
                      </div>
                    );
                  })}
            </div>

            <button
              type="button"
              className="carousel-edge-btn carousel-edge-btn--right"
              onClick={() => scrollCarousel(1)}
              disabled={!canScrollRight}
              aria-label="Next new arrivals"
            >
              <ChevronRightIcon />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default NewCollections;
