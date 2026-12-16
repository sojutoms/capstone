import React, { useContext, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ShopContext } from "../Context/ShopContext";
import Breadcrum from "../Components/Breadcrums/Breadcrum";
import ProductDisplay from "../Components/ProductDisplay/ProductDisplay";
import RelatedProducts from "../Components/RelatedProducts/RelatedProducts";
import RecentlyViewed from "../Components/RecentlyViewed/RecentlyViewed";

const Product = () => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);
  const { productId } = useParams();
  const product = Array.isArray(all_product)
    ? all_product.find((e) => Number(e.id) === Number(productId))
    : undefined;

  useEffect(() => {
    if (!product) return;
    try {
      const stored = localStorage.getItem("recentlyViewed");
      let viewedList = stored ? JSON.parse(stored) : [];
      if (!Array.isArray(viewedList)) viewedList = [];

      viewedList = viewedList.filter((p) => Number(p.id) !== Number(product.id));
      viewedList.unshift({
        id: product.id,
        name: product.name,
        image: product.image,
        subImages: product.subImages,
        brand: product.brand,
        category: product.category,
        stock: product.stock,
        available: product.available,
        new_price: product.new_price,
        price: product.price,
        sizes: product.sizes,
        isNew: product.isNew,
        isJustIn: product.isJustIn,
        isTopSellerInBrand: product.isTopSellerInBrand,
      });
      localStorage.setItem("recentlyViewed", JSON.stringify(viewedList.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }, [product]);

  if (!product && (isLoadingProducts || all_product.length === 0)) {
    return (
      <main className="product-page">
        <ProductDisplay loading />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="product-page">
        <div className="pd-not-found">
          <p className="pd-not-found-eyebrow">PRODUCT NOT FOUND</p>
          <h1 className="pd-not-found-title">THIS ITEM IS NO LONGER AVAILABLE.</h1>
          <p className="pd-not-found-sub">
            It may have been sold out or removed from our curated catalog.
          </p>
          <Link to="/shoes" className="pd-not-found-btn">
            BROWSE SNEAKERS
          </Link>
        </div>
      </main>
    );
  }

  const primarySubCategory =
    product.subCategory ||
    product.sub_category ||
    (Array.isArray(product.subCategories) ? product.subCategories[0] : undefined);

  return (
    <main className="product-page">
      <Breadcrum product={product} />
      <ProductDisplay product={product} />
      <RelatedProducts
        category={product.category}
        subCategory={primarySubCategory}
        currentProductId={product.id}
      />
      <RecentlyViewed currentProductId={product.id} />
    </main>
  );
};

export default Product;
