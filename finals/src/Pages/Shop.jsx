import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import "./CSS/Shop.css";
import Hero from "../Components/Hero/Hero";
import CategoryGrid from "../Components/CategoryGrid/CategoryGrid";
import NewCollections from "../Components/NewCollections/NewCollections";
import CollectionShowcase from "../Components/CollectionShowcase/CollectionShowcase";
import Banner from "../Components/Banner/Banner";
import Popular from "../Components/Popular/Popular";
import VisitFollowSection from "../Components/VisitFollow/VisitFollowSection";
import NewsLetter from "../Components/NewsLetter/NewsLetter";

const Shop = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.state?.scrollTo === "store-map") {
      const timer = setTimeout(() => {
        document
          .getElementById("store-map")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [location.state]);

  return (
    <main className="shop-page">
      <Hero />
      <CategoryGrid />
      <NewCollections />
      <CollectionShowcase />
      <Banner />
      <Popular />
      <VisitFollowSection />
      <NewsLetter />
    </main>
  );
};

export default Shop;
