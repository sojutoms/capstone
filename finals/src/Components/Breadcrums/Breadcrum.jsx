import React from "react";
import { Link } from "react-router-dom";
import "./Breadcrum.css";

const CATEGORY_LABELS = {
  shoes: "SHOES",
  watch: "WATCHES",
  bags: "BAGS",
  collectibles: "COLLECTIBLES",
};

const Breadcrum = ({ product }) => {
  if (!product) return null;

  const rawCat = String(product.category || "shoes").toLowerCase();
  const catLabel = CATEGORY_LABELS[rawCat] || rawCat.toUpperCase();

  return (
    <nav className="breadcrum" aria-label="Breadcrumb">
      <ol className="breadcrum-list">
        <li>
          <Link to="/" className="breadcrum-link">HOME</Link>
        </li>
        <li aria-hidden="true" className="breadcrum-sep">/</li>
        <li>
          <Link to="/shoes" className="breadcrum-link">SHOP</Link>
        </li>
        <li aria-hidden="true" className="breadcrum-sep">/</li>
        <li>
          <Link to={`/${rawCat}`} className="breadcrum-link">{catLabel}</Link>
        </li>
        <li aria-hidden="true" className="breadcrum-sep">/</li>
        <li className="breadcrum-current" aria-current="page">
          {product.name}
        </li>
      </ol>
    </nav>
  );
};

export default Breadcrum;
