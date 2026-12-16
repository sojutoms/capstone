import React, { useContext, useEffect, useState } from "react";
import "./RecentlyViewed.css";
import Item from "../Item/Item";
import { ShopContext } from "../../Context/ShopContext";

const RecentlyViewed = ({ currentProductId }) => {
  const { all_product } = useContext(ShopContext);
  const [recentProducts, setRecentProducts] = useState([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("recentlyViewed");
      let viewedList = stored ? JSON.parse(stored) : [];
      if (!Array.isArray(viewedList)) viewedList = [];

      if (currentProductId) {
        viewedList = viewedList.filter((p) => Number(p.id) !== Number(currentProductId));
      }

      const fresh = viewedList
        .map((entry) => {
          const live = Array.isArray(all_product)
            ? all_product.find((p) => Number(p.id) === Number(entry.id) && !p.isDeleted)
            : null;
          return live || (entry && entry.id ? entry : null);
        })
        .filter(Boolean);

      setRecentProducts(fresh.slice(0, 4));
    } catch {
      setRecentProducts([]);
    }
  }, [currentProductId, all_product]);

  if (recentProducts.length === 0) return null;

  return (
    <section className="recently-viewed" aria-labelledby="recently-viewed-heading">
      <div className="recently-viewed-header">
        <p className="recently-viewed-eyebrow">YOUR HISTORY</p>
        <h2 id="recently-viewed-heading" className="recently-viewed-title">
          RECENTLY VIEWED
        </h2>
      </div>

      <div className="recently-viewed-grid">
        {recentProducts.map((item) => (
          <Item
            key={item.id}
            id={item.id}
            name={item.name}
            image={item.image}
            subImages={item.subImages}
            brand={item.brand}
            category={item.category}
            stock={item.stock}
            available={item.available}
            sizes={item.sizes || item.variants || item.price_map}
            price={item.price}
            new_price={item.new_price}
            isNew={Boolean(item.isNew)}
            isJustIn={item.isJustIn}
            isTopSellerInBrand={item.isTopSellerInBrand}
          />
        ))}
      </div>
    </section>
  );
};

export default RecentlyViewed;
