import React, { useEffect, useState, useCallback, useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import "./Popular.css";
import Item from "../Item/Item";
import Skeleton from "../Skeleton/Skeleton";
import API_BASE_URL from "../../services/api";
import { ShopContext } from "../../Context/ShopContext";

const DISPLAY_COUNT = 7;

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

const Popular = () => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);
  const [popularProducts, setPopularProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const resolvePrice = useNumericPrice();

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/featured`)
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) setPopularProducts(Array.isArray(data) ? data : []);
      })
      .catch((error) => console.error("Error fetching featured products:", error))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

    pushUnique(popularProducts);

    if (Array.isArray(all_product) && all_product.length > 0) {
      const topFromCatalog = [...all_product].sort(
        (a, b) => (Number(b.salesCount) || 0) - (Number(a.salesCount) || 0)
      );
      pushUnique(topFromCatalog);
    }

    return merged.slice(0, DISPLAY_COUNT);
  }, [popularProducts, all_product]);

  const isStillLoading = (loading || isLoadingProducts) && displayProducts.length === 0;
  if (!isStillLoading && displayProducts.length === 0) return null;

  return (
    <section className="popular-section" aria-labelledby="featured-heading">
      <div className="popular-inner">
        <div className="popular-header">
          <div className="popular-heading-group">
            <div className="popular-eyebrow">
              <span className="popular-eyebrow-dash" aria-hidden="true" />
              <span>HAND PICKED</span>
            </div>
            <h2 id="featured-heading" className="popular-title">
              FEATURED
            </h2>
          </div>

          <Link to="/shoes" className="popular-view-all">
            <span>VIEW ALL</span>
          </Link>
        </div>

        <div className="popular-grid">
          {isStillLoading
            ? Array.from({ length: DISPLAY_COUNT }).map((_, i) => (
                <Skeleton key={i} />
              ))
            : displayProducts.map((item, i) => {
                const resolvedPrice = resolvePrice(item);
                return (
                  <Item
                    key={item.id ?? i}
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
                );
              })}
        </div>
      </div>
    </section>
  );
};

export default Popular;
