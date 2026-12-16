import React from "react";
import { Link } from "react-router-dom";
import "./CategoryGrid.css";
import sneakersImg from "../Assets/Editorial/cat_sneakers.jpg";
import watchesImg from "../Assets/Editorial/cat_watches.jpg";
import bagsImg from "../Assets/Editorial/cat_bags.jpg";
import collectiblesImg from "../Assets/Editorial/cat_collectibles.jpg";

const CATEGORY_CARDS = [
  {
    slug: "shoes",
    title: "SNEAKERS",
    tagline: "Heat. Hype. Handpicked.",
    image: sneakersImg,
  },
  {
    slug: "watch",
    title: "WATCHES",
    tagline: "Timeless pieces.",
    image: watchesImg,
  },
  {
    slug: "bags",
    title: "BAGS",
    tagline: "Carry with style.",
    image: bagsImg,
  },
  {
    slug: "collectibles",
    title: "COLLECTIBLES",
    tagline: "Rare finds. Real value.",
    image: collectiblesImg,
  },
];

const CategoryGrid = () => {
  return (
    <section className="category-section" aria-labelledby="shop-by-category-heading">
      <div className="category-section-inner">
        <div className="category-section-header">
          <h2 id="shop-by-category-heading" className="category-section-title">
            SHOP BY CATEGORY
          </h2>
          <Link to="/shoes" className="category-view-all">
            <span>VIEW ALL CATEGORIES</span>
          </Link>
        </div>

        <div className="category-cards-grid">
          {CATEGORY_CARDS.map((cat) => (
            <Link
              key={cat.slug}
              to={`/${cat.slug}`}
              className="category-card"
              onClick={() => window.scrollTo(0, 0)}
            >
              <div className="category-card-media">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="category-card-img"
                  loading="lazy"
                />
                <div className="category-card-scrim" />
              </div>

              <div className="category-card-footer">
                <div className="category-card-meta">
                  <h3 className="category-card-title">{cat.title}</h3>
                  <p className="category-card-tagline">{cat.tagline}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategoryGrid;
