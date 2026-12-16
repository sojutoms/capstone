import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import "./RelatedProducts.css";
import Item from "../Item/Item";
import Skeleton from "../Skeleton/Skeleton";
import { ShopContext } from "../../Context/ShopContext";

const getSubCategories = (item) => {
  if (Array.isArray(item?.subCategories) && item.subCategories.length > 0)
    return item.subCategories;
  if (item?.subCategory) return [item.subCategory];
  if (item?.sub_category) return [item.sub_category];
  return [];
};

const RelatedProducts = ({ category, subCategory, currentProductId }) => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);

  const relatedProducts = useMemo(() => {
    if (!Array.isArray(all_product) || all_product.length === 0) return [];
    const normalizedSub = subCategory?.toLowerCase().trim();
    const normalizedCat = category?.toLowerCase().trim();

    const active = all_product.filter(
      (item) => item && !item.isDeleted && Number(item.id) !== Number(currentProductId)
    );

    const sameSub = normalizedSub
      ? active.filter((item) =>
          getSubCategories(item).some((s) => String(s).toLowerCase().trim() === normalizedSub)
        )
      : [];

    const sameCat = normalizedCat
      ? active.filter((item) => String(item.category || "").toLowerCase().trim() === normalizedCat)
      : active;

    const merged = [];
    const seen = new Set();
    for (const item of [...sameSub, ...sameCat, ...active]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
      if (merged.length >= 4) break;
    }
    return merged;
  }, [all_product, category, subCategory, currentProductId]);

  const rawCat = String(category || "shoes").toLowerCase();
  const seeAllHref = `/${rawCat}`;

  if (!isLoadingProducts && relatedProducts.length === 0) return null;

  return (
    <section className="relatedproducts" aria-labelledby="you-may-also-like-heading">
      <div className="relatedproducts-header">
        <h2 id="you-may-also-like-heading" className="relatedproducts-title">
          YOU MAY ALSO LIKE
        </h2>
        <Link to={seeAllHref} className="relatedproducts-see-all">
          SEE ALL
        </Link>
      </div>

      <div className="relatedproducts-grid">
        {isLoadingProducts && relatedProducts.length === 0
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} />)
          : relatedProducts.map((item) => (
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

export default RelatedProducts;
