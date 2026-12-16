import React, { useContext, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import "./CollectionShowcase.css";
import Item from "../Item/Item";
import Skeleton from "../Skeleton/Skeleton";
import { ShopContext } from "../../Context/ShopContext";

const DISPLAY_COUNT = 7;

const CollectionShowcase = () => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);

  const resolvePrice = useCallback((item) => {
    if (!item) return undefined;
    if (item.sizes && typeof item.sizes === "object" && !Array.isArray(item.sizes)) {
      const prices = Object.values(item.sizes)
        .filter((s) => s && typeof s === "object" && s.price !== undefined)
        .map((s) => Number(s.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (prices.length > 0) return Math.min(...prices);
    }
    if (Array.isArray(item.sizes) && item.sizes.length > 0) {
      const prices = item.sizes
        .map((s) => (s && typeof s === "object" ? Number(s.price) : Number(s)))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (prices.length > 0) return Math.min(...prices);
    }
    for (const c of [item.price, item.new_price, item.price_php, item.amount]) {
      const n = Number(c);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return undefined;
  }, []);

  const displayedProducts = useMemo(() => {
    const list = Array.isArray(all_product)
      ? all_product.filter((p) => p && !p.isDeleted)
      : [];
    return list.slice(0, DISPLAY_COUNT);
  }, [all_product]);

  return (
    <section
      id="the-collection"
      className="collection-section"
      aria-labelledby="the-collection-heading"
    >
      <div className="collection-inner">
        <div className="collection-header">
          <div className="collection-heading-group">
            <div className="collection-eyebrow">
              <span className="collection-eyebrow-dash" aria-hidden="true" />
              <span>CURATED CATALOG</span>
            </div>
            <h2 id="the-collection-heading" className="collection-title">
              THE COLLECTION
            </h2>
          </div>

          <Link to="/shoes" className="collection-view-all">
            <span>VIEW ALL</span>
          </Link>
        </div>

        {isLoadingProducts && displayedProducts.length === 0 ? (
          <div className="collection-grid">
            {Array.from({ length: DISPLAY_COUNT }).map((_, i) => (
              <Skeleton key={i} />
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="collection-empty">
            <p className="collection-empty-title">No products in your showcase yet</p>
            <p className="collection-empty-sub">
              Start your backend server to load your existing product showcase.
            </p>
          </div>
        ) : (
          <div className="collection-grid">
            {displayedProducts.map((item, i) => (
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
                price={resolvePrice(item)}
                new_price={item.new_price}
                isNew={Boolean(item.isNew)}
                isJustIn={item.isJustIn}
                isTopSellerInBrand={item.isTopSellerInBrand}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default CollectionShowcase;
