import React, { useContext, useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { ShopContext } from "../Context/ShopContext";
import Item from "../Components/Item/Item";
import CategorySkeleton from "../Components/Skeleton/CategorySkeleton";
import "./CSS/ShopCategory.css";
import API_BASE_URL from "../services/api";
import { getDisplayPrice } from "../utils/price";
import { getProductInventory } from "../utils/productMeta";

const CATEGORY_META = {
  shoes: {
    label: "SNEAKERS",
    tagline: "Step into the culture. Curated kicks, every drop.",
    defaultStyles: [
      { slug: "basketball", label: "Basketball" },
      { slug: "football", label: "Football" },
      { slug: "lifestyle", label: "Lifestyle" },
      { slug: "running", label: "Running" },
      { slug: "volleyball", label: "Volleyball" },
    ],
  },
  watch: {
    label: "WATCHES",
    tagline: "Timepieces worth wearing. Every second counts.",
    defaultStyles: [
      { slug: "dress", label: "Dress" },
      { slug: "sport", label: "Sport" },
      { slug: "digital", label: "Digital" },
      { slug: "smart", label: "Smart" },
    ],
  },
  bags: {
    label: "BAGS",
    tagline: "Carry what matters. Style that travels with you.",
    defaultStyles: [
      { slug: "backpack", label: "Backpack" },
      { slug: "tote", label: "Tote" },
      { slug: "crossbody", label: "Crossbody" },
      { slug: "duffel", label: "Duffel" },
    ],
  },
  collectibles: {
    label: "COLLECTIBLES",
    tagline: "Rare finds. Limited runs. Own a piece of culture.",
    defaultStyles: [
      { slug: "figures", label: "Figures" },
      { slug: "cards", label: "Cards" },
      { slug: "art-toys", label: "Art Toys" },
      { slug: "apparel", label: "Apparel" },
    ],
  },
};

const SLIDER_MIN = 0;
const SLIDER_MAX = 30000;
const PAGE_SIZE = 8;

const PRICE_PILLS = [
  { id: "all", label: "All", min: 0, max: Infinity },
  { id: "under-1k", label: "Under ₱1k", min: 0, max: 1000 },
  { id: "1k-5k", label: "₱1k–5k", min: 1000, max: 5000 },
  { id: "5k-10k", label: "₱5k–10k", min: 5000, max: 10000 },
  { id: "over-10k", label: "Over ₱10k", min: 10000, max: Infinity },
];

const SORT_OPTIONS = [
  { value: "featured", label: "Best Seller" },
  { value: "newest", label: "Newest" },
  { value: "price-low", label: "Price: Low → High" },
  { value: "price-high", label: "Price: High → Low" },
  { value: "name-asc", label: "Name: A–Z" },
  { value: "name-desc", label: "Name: Z–A" },
];

const capitalizeLabel = (str) =>
  String(str || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

const rangeToSlider = (range) => {
  if (!range || range.id === "all") return [SLIDER_MIN, SLIDER_MAX];
  return [range.min, range.max === Infinity ? SLIDER_MAX : range.max];
};

const sliderToRange = (low, high) => {
  if (low === SLIDER_MIN && high === SLIDER_MAX) return PRICE_PILLS[0];
  for (const r of PRICE_PILLS) {
    if (r.id === "all") continue;
    const rMax = r.max === Infinity ? SLIDER_MAX : r.max;
    if (low === r.min && high === rMax) return r;
  }
  return {
    id: "custom",
    label: `₱${low.toLocaleString()}–${high === SLIDER_MAX ? "30k+" : high.toLocaleString()}`,
    min: low,
    max: high === SLIDER_MAX ? Infinity : high,
  };
};

const formatSliderLabel = (val) => {
  if (val >= SLIDER_MAX) return "₱30k+";
  if (val >= 1000) return `₱${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
  return `₱${val}`;
};

const ShopCategory = (props) => {
  const { all_product, isLoadingProducts } = useContext(ShopContext);
  const lockedBrand = props.brand || null;
  const catKey = String(props.category || "").toLowerCase();
  const meta = CATEGORY_META[catKey] || {
    label: String(props.category || "SHOP").toUpperCase(),
    tagline: "Authentic. Curated. Real.",
    defaultStyles: [],
  };

  const [searchParams] = useSearchParams();
  const validSortValues = SORT_OPTIONS.map((o) => o.value);
  const initialSort = validSortValues.includes(searchParams.get("sort"))
    ? searchParams.get("sort")
    : "featured";

  const [priceRange, setPriceRange] = useState(PRICE_PILLS[0]);
  const [sliderValues, setSliderValues] = useState([SLIDER_MIN, SLIDER_MAX]);
  const [selectedStyle, setSelectedStyle] = useState("all");
  const [quickFilters, setQuickFilters] = useState({
    newOnly: false,
    under3k: false,
    inStock: false,
  });
  const [sortOption, setSortOption] = useState(initialSort);
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [apiSubcats, setApiSubcats] = useState([]);

  const sortWrapperRef = useRef(null);
  const gridTopRef = useRef(null);

  // Reset filters when navigating between categories/brands
  useEffect(() => {
    setPriceRange(PRICE_PILLS[0]);
    setSliderValues([SLIDER_MIN, SLIDER_MAX]);
    setSelectedStyle("all");
    setQuickFilters({ newOnly: false, under3k: false, inStock: false });
    setCurrentPage(1);
    setDrawerOpen(false);
  }, [props.category, props.brand]);

  // Fetch category subcategories from backend
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/subcategories${props.category ? `?category=${props.category}` : ""}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setApiSubcats(data.subcategories || []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [props.category]);

  // Close sort dropdown on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortWrapperRef.current && !sortWrapperRef.current.contains(e.target)) {
        setShowSortMenu(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowSortMenu(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Lock body scroll when mobile filter drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  // Reset to page 1 when filters or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [priceRange, selectedStyle, quickFilters, sortOption]);

  const getNumericPrice = useCallback((product) => getDisplayPrice(product), []);

  // Base products in this category (and brand if locked)
  const categoryProducts = useMemo(() => {
    let products = (Array.isArray(all_product) ? all_product : []).filter(
      (item) => item && !item.isDeleted && String(item.category || "").toLowerCase() === catKey
    );
    if (lockedBrand) {
      products = products.filter(
        (item) => String(item.brand || "").toLowerCase() === lockedBrand.toLowerCase()
      );
    }
    return products;
  }, [all_product, catKey, lockedBrand]);

  // Build style pills with real product counts
  const styleOptions = useMemo(() => {
    const countMap = new Map();
    const labelMap = new Map();

    // Seed category defaults first
    (meta.defaultStyles || []).forEach(({ slug, label }) => {
      const key = slug.toLowerCase();
      labelMap.set(key, label);
      countMap.set(key, 0);
    });

    // Merge API subcategories for this category
    apiSubcats
      .filter((sc) => !sc.parentCategory || String(sc.parentCategory).toLowerCase() === catKey)
      .forEach((sc) => {
        const key = String(sc.slug || "").toLowerCase();
        if (!key) return;
        labelMap.set(key, capitalizeLabel(sc.name || sc.slug));
        if (!countMap.has(key)) countMap.set(key, 0);
      });

    // Count real matches from category products
    categoryProducts.forEach((item) => {
      if (!Array.isArray(item.subCategories)) return;
      const seenOnItem = new Set();
      item.subCategories.forEach((sc) => {
        const key = String(sc || "").trim().toLowerCase();
        if (!key || seenOnItem.has(key)) return;
        seenOnItem.add(key);
        if (!labelMap.has(key)) labelMap.set(key, capitalizeLabel(key));
        countMap.set(key, (countMap.get(key) || 0) + 1);
      });
    });

    const items = Array.from(labelMap.entries())
      .map(([slug, label]) => ({
        slug,
        label,
        count: countMap.get(slug) || 0,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return [{ slug: "all", label: "All", count: categoryProducts.length }, ...items];
  }, [meta.defaultStyles, apiSubcats, catKey, categoryProducts]);

  // Apply sidebar + quick toolbar filters
  const filteredProducts = useMemo(() => {
    return categoryProducts.filter((item) => {
      const numericPrice = getNumericPrice(item);

      if (priceRange.id !== "all") {
        if (!Number.isFinite(numericPrice)) return false;
        if (numericPrice < priceRange.min || numericPrice > priceRange.max) return false;
      }

      if (selectedStyle !== "all") {
        const subs = Array.isArray(item.subCategories)
          ? item.subCategories.map((s) => String(s || "").toLowerCase())
          : [];
        if (!subs.includes(selectedStyle)) return false;
      }

      if (quickFilters.newOnly && !item.isNew) {
        return false;
      }

      if (quickFilters.under3k) {
        if (!Number.isFinite(numericPrice) || numericPrice > 3000) return false;
      }

      if (quickFilters.inStock) {
        const inv = getProductInventory(item);
        if (inv.isSoldOut) return false;
      }

      return true;
    });
  }, [categoryProducts, priceRange, selectedStyle, quickFilters, getNumericPrice]);

  // Sort filtered products
  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts];
    switch (sortOption) {
      case "newest":
        return list.sort((a, b) => {
          const da = a.date ? new Date(a.date).getTime() : 0;
          const db = b.date ? new Date(b.date).getTime() : 0;
          if (db !== da) return db - da;
          return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
      case "price-high":
        return list.sort((a, b) => (getNumericPrice(b) || 0) - (getNumericPrice(a) || 0));
      case "price-low":
        return list.sort((a, b) => (getNumericPrice(a) || Infinity) - (getNumericPrice(b) || Infinity));
      case "name-asc":
        return list.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
      case "name-desc":
        return list.sort((a, b) => String(b.name || "").localeCompare(String(a.name || "")));
      case "featured":
      default:
        return list.sort((a, b) => (Number(b.salesCount) || 0) - (Number(a.salesCount) || 0));
    }
  }, [filteredProducts, sortOption, getNumericPrice]);

  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const currentItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedProducts.slice(start, start + PAGE_SIZE);
  }, [sortedProducts, safePage]);

  const handlePricePillClick = (range) => {
    setPriceRange(range);
    setSliderValues(rangeToSlider(range));
  };

  const handleSliderMin = (e) => {
    const val = Math.min(Number(e.target.value), sliderValues[1] - 500);
    const next = [val, sliderValues[1]];
    setSliderValues(next);
    setPriceRange(sliderToRange(next[0], next[1]));
  };

  const handleSliderMax = (e) => {
    const val = Math.max(Number(e.target.value), sliderValues[0] + 500);
    const next = [sliderValues[0], val];
    setSliderValues(next);
    setPriceRange(sliderToRange(next[0], next[1]));
  };

  const toggleQuickFilter = (key) => {
    setQuickFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const clearAllFilters = () => {
    setPriceRange(PRICE_PILLS[0]);
    setSliderValues([SLIDER_MIN, SLIDER_MAX]);
    setSelectedStyle("all");
    setQuickFilters({ newOnly: false, under3k: false, inStock: false });
    setCurrentPage(1);
  };

  const activeFilterCount =
    (priceRange.id !== "all" ? 1 : 0) +
    (selectedStyle !== "all" ? 1 : 0) +
    (quickFilters.newOnly ? 1 : 0) +
    (quickFilters.under3k ? 1 : 0) +
    (quickFilters.inStock ? 1 : 0);

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === safePage) return;
    setCurrentPage(nextPage);
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const leftPct = ((sliderValues[0] - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;
  const rightPct = ((sliderValues[1] - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;
  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.value === sortOption)?.label || "Best Seller";

  const heroTitle = lockedBrand ? lockedBrand.toUpperCase() : meta.label;

  const filterSidebarContent = (
    <div className="sc-sidebar-inner">
      <section className="sc-filter-group" aria-labelledby="filter-price-heading">
        <h2 id="filter-price-heading" className="sc-filter-heading">
          PRICE RANGE
        </h2>
        <div className="sc-pill-group">
          {PRICE_PILLS.map((range) => {
            const isActive = priceRange.id === range.id;
            return (
              <button
                key={range.id}
                type="button"
                className={`sc-pill ${isActive ? "active" : ""}`}
                aria-pressed={isActive}
                onClick={() => handlePricePillClick(range)}
              >
                {range.label}
              </button>
            );
          })}
        </div>

        <div className="sc-slider-wrap">
          <div className="sc-slider-labels">
            <span>{formatSliderLabel(sliderValues[0])}</span>
            <span>{formatSliderLabel(sliderValues[1])}</span>
          </div>
          <div className="sc-slider-track-wrap">
            <div className="sc-slider-track" />
            <div
              className="sc-slider-fill"
              style={{ left: `${leftPct}%`, width: `${rightPct - leftPct}%` }}
            />
            <input
              type="range"
              aria-label="Minimum price"
              className="sc-slider-input"
              min={SLIDER_MIN}
              max={SLIDER_MAX}
              step={500}
              value={sliderValues[0]}
              onChange={handleSliderMin}
            />
            <input
              type="range"
              aria-label="Maximum price"
              className="sc-slider-input"
              min={SLIDER_MIN}
              max={SLIDER_MAX}
              step={500}
              value={sliderValues[1]}
              onChange={handleSliderMax}
            />
          </div>
        </div>
      </section>

      {styleOptions.length > 1 && (
        <section className="sc-filter-group" aria-labelledby="filter-style-heading">
          <h2 id="filter-style-heading" className="sc-filter-heading">
            STYLE
          </h2>
          <div className="sc-pill-group">
            {styleOptions.map(({ slug, label, count }) => {
              const isActive = selectedStyle === slug;
              return (
                <button
                  key={slug}
                  type="button"
                  className={`sc-pill ${isActive ? "active" : ""} ${
                    count === 0 && slug !== "all" ? "is-empty" : ""
                  }`}
                  aria-pressed={isActive}
                  onClick={() => setSelectedStyle(slug)}
                >
                  <span>{label}</span>
                  <span className="sc-pill-count">{count}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <main className="shopcategory-page">
      <div className="sc-shell">
        <header className="sc-hero">
          <h1 className="sc-hero-title">{heroTitle}</h1>
          <div className="sc-hero-right">
            <span className="sc-hero-eyebrow">FRESH DROP</span>
            <p className="sc-hero-tagline">{meta.tagline}</p>
          </div>
        </header>

        <div className="sc-layout" ref={gridTopRef}>
          <aside className="sc-sidebar" aria-label="Product filters">
            {filterSidebarContent}
          </aside>

          <section className="sc-content" aria-label={`${heroTitle} product listing`}>
            <div className="sc-toolbar">
              <div className="sc-toolbar-left">
                <button
                  type="button"
                  className="sc-mobile-filter-btn"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open filters"
                >
                  <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M2 4h16M5 10h10M8 16h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                  <span>FILTERS</span>
                  {activeFilterCount > 0 && (
                    <span className="sc-filter-badge">{activeFilterCount}</span>
                  )}
                </button>

                <span className="sc-results-count">
                  {sortedProducts.length} {sortedProducts.length === 1 ? "RESULT" : "RESULTS"}
                </span>

                <div className="sc-quick-pills" role="group" aria-label="Quick filters">
                  <button
                    type="button"
                    className={`sc-quick-pill ${quickFilters.newOnly ? "active" : ""}`}
                    aria-pressed={quickFilters.newOnly}
                    onClick={() => toggleQuickFilter("newOnly")}
                  >
                    NEW
                  </button>
                  <button
                    type="button"
                    className={`sc-quick-pill ${quickFilters.under3k ? "active" : ""}`}
                    aria-pressed={quickFilters.under3k}
                    onClick={() => toggleQuickFilter("under3k")}
                  >
                    UNDER ₱3,000
                  </button>
                  <button
                    type="button"
                    className={`sc-quick-pill ${quickFilters.inStock ? "active" : ""}`}
                    aria-pressed={quickFilters.inStock}
                    onClick={() => toggleQuickFilter("inStock")}
                  >
                    IN STOCK
                  </button>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      className="sc-clear-inline"
                      onClick={clearAllFilters}
                    >
                      CLEAR
                    </button>
                  )}
                </div>
              </div>

              <div className="sc-toolbar-right" ref={sortWrapperRef}>
                <button
                  type="button"
                  className="sc-sort-btn"
                  onClick={() => setShowSortMenu((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={showSortMenu}
                >
                  <span>SORT: {activeSortLabel.toUpperCase()}</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className={showSortMenu ? "open" : ""}
                  >
                    <path
                      d="M4 6L8 10L12 6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {showSortMenu && (
                  <div className="sc-sort-menu" role="listbox" aria-label="Sort products">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={sortOption === opt.value}
                        className={`sc-sort-option ${sortOption === opt.value ? "active" : ""}`}
                        onClick={() => {
                          setSortOption(opt.value);
                          setShowSortMenu(false);
                        }}
                      >
                        <span>{opt.label}</span>
                        {sortOption === opt.value && (
                          <span className="sc-sort-check" aria-hidden="true">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {isLoadingProducts ? (
              <div className="sc-grid" aria-busy="true" aria-label="Loading products">
                {Array.from({ length: PAGE_SIZE }).map((_, i) => (
                  <CategorySkeleton key={i} />
                ))}
              </div>
            ) : currentItems.length === 0 ? (
              <div className="sc-empty-state">
                <div className="sc-empty-icon" aria-hidden="true">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7.5" />
                    <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
                    <line x1="8.5" y1="11" x2="13.5" y2="11" />
                  </svg>
                </div>
                <h2 className="sc-empty-title">NO PRODUCTS FOUND</h2>
                <p className="sc-empty-copy">
                  No items match your active filters. Try widening your price range or clearing your style selection.
                </p>
                <button
                  type="button"
                  className="sc-empty-clear-btn"
                  onClick={clearAllFilters}
                >
                  CLEAR ALL FILTERS
                </button>
              </div>
            ) : (
              <>
                <div className="sc-grid">
                  {currentItems.map((item) => {
                    const numericPrice = getNumericPrice(item);
                    return (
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
                        price={Number.isFinite(numericPrice) ? numericPrice : undefined}
                        new_price={item.new_price}
                        isNew={Boolean(item.isNew)}
                        isTopSellerInBrand={Boolean(item.isTopSellerInBrand)}
                      />
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <nav className="sc-pagination" aria-label="Pagination">
                    <button
                      type="button"
                      className="sc-page-btn sc-page-btn--prev"
                      onClick={() => goToPage(safePage - 1)}
                      disabled={safePage <= 1}
                    >
                      ← PREV
                    </button>

                    <div className="sc-page-status" aria-live="polite">
                      <span className="sc-page-current">
                        {String(safePage).padStart(2, "0")}
                      </span>
                      <span className="sc-page-slash">/</span>
                      <span className="sc-page-total">
                        {String(totalPages).padStart(2, "0")}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="sc-page-btn sc-page-btn--next"
                      onClick={() => goToPage(safePage + 1)}
                      disabled={safePage >= totalPages}
                    >
                      NEXT →
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {/* Responsive Mobile/Tablet Filter Drawer */}
      <div
        className={`sc-drawer-backdrop ${drawerOpen ? "open" : ""}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`sc-drawer ${drawerOpen ? "open" : ""}`}
        aria-label="Filter drawer"
        aria-hidden={!drawerOpen}
      >
        <div className="sc-drawer-head">
          <h2>FILTERS</h2>
          <button
            type="button"
            className="sc-drawer-close"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close filters"
          >
            ×
          </button>
        </div>
        <div className="sc-drawer-body">{filterSidebarContent}</div>
        <div className="sc-drawer-foot">
          {activeFilterCount > 0 && (
            <button
              type="button"
              className="sc-drawer-clear"
              onClick={clearAllFilters}
            >
              CLEAR ALL
            </button>
          )}
          <button
            type="button"
            className="sc-drawer-apply"
            onClick={() => setDrawerOpen(false)}
          >
            SHOW {sortedProducts.length} RESULTS
          </button>
        </div>
      </aside>
    </main>
  );
};

export default ShopCategory;
