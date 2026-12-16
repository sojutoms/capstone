import React, { useContext, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./ProductDisplay.css";
import { ShopContext } from "../../Context/ShopContext";
import { FavoritesContext } from "../../Context/FavoritesContext";
import API_BASE_URL from "../../services/api";
import Shoe360Viewer from "../Shoe360Viewer/Shoe360Viewer";
import { formatBrandLabel, normalizeSizeEntries } from "../../utils/productMeta";

const SIMPLE_CATEGORIES = ["bags", "collectibles"];
const WATCH_CATEGORIES = ["watch"];
const SIZE_VIEW_STORAGE_KEY = "goodsoles-size-view";

const SIZE_CONVERSIONS = {
  US: ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5", "15"],
  UK: ["5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "13.5", "14", "14.5"],
  EU: ["38.5", "39", "40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "46", "46.5", "47", "48", "48.5", "49", "49.5", "50"],
  JP: ["235", "240", "245", "250", "255", "260", "265", "270", "275", "280", "285", "290", "295", "300", "305", "310", "315", "320", "325"],
};
const SYSTEM_LABELS = { US: "US SIZE", UK: "UK SIZE", EU: "EU SIZE", JP: "JP (MM)" };
const SYSTEMS = ["US", "UK", "EU", "JP"];
const FALLBACK_SIZES = ["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13"];

const toNumber = (v) => {
  if (v === null || v === undefined || v === "") return NaN;
  if (typeof v === "object") return NaN;
  if (typeof v === "string") return Number(v.replace(/[, ₱\s]+/g, ""));
  return Number(v);
};

const extractPrice = (price) => {
  if (price === null || price === undefined) return NaN;
  const prim = toNumber(price);
  if (Number.isFinite(prim) && prim > 0) return prim;
  if (typeof price === "object") {
    if (price.price !== undefined) {
      const p = toNumber(price.price);
      if (Number.isFinite(p) && p > 0) return p;
    }
    const vals = Object.values(price)
      .map((v) => {
        if (v === null || v === undefined) return NaN;
        if (typeof v === "object") return v.price !== undefined ? toNumber(v.price) : NaN;
        return toNumber(v);
      })
      .filter((n) => Number.isFinite(n) && n > 0);
    if (vals.length === 0) return NaN;
    return Math.min(...vals);
  }
  return NaN;
};

const formatPrice = (price) => {
  const num = typeof price === "number" ? price : extractPrice(price);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 }).format(num);
};

const getConvertedSize = (usSize, system) => {
  const clean = String(usSize).trim();
  const idx = SIZE_CONVERSIONS.US.indexOf(clean);
  if (idx !== -1) return SIZE_CONVERSIONS[system][idx];
  const usNum = parseFloat(clean);
  if (!Number.isFinite(usNum)) return clean;
  const lastUS = parseFloat(SIZE_CONVERSIONS.US[SIZE_CONVERSIONS.US.length - 1]);
  const steps = Math.round((usNum - lastUS) / 0.5);
  const lastEU = parseFloat(SIZE_CONVERSIONS.EU[SIZE_CONVERSIONS.EU.length - 1]);
  const lastUK = parseFloat(SIZE_CONVERSIONS.UK[SIZE_CONVERSIONS.UK.length - 1]);
  const lastJP = parseFloat(SIZE_CONVERSIONS.JP[SIZE_CONVERSIONS.JP.length - 1]);
  if (system === "EU") return String(lastEU + steps * 0.5);
  if (system === "UK") return String(lastUK + steps * 0.5);
  if (system === "JP") return String(lastJP + steps * 5);
  return clean;
};

const formatSizeButtonLabel = (usSize, system, isWatch) => {
  if (isWatch) return `${usSize}mm`;
  const val = getConvertedSize(usSize, system);
  if (system === "JP") return `${val}`;
  return val;
};

const formatSizeDropdownLabel = (usSize, system, isWatch) => {
  if (isWatch) return `${usSize}mm`;
  const val = getConvertedSize(usSize, system);
  if (system === "EU") return `EU ${val}`;
  if (system === "JP") return `${val} mm`;
  return `${system} ${val}`;
};

const StarRow = ({ rating = 0, size = 15 }) => {
  const rounded = Math.round(rating || 0);
  return (
    <span className="pd-stars" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          className={i < rounded ? "pd-star pd-star--filled" : "pd-star pd-star--empty"}
        >
          <path
            d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.12 6.5L12 17.3l-5.85 3.07 1.12-6.5-4.72-4.6 6.53-.95L12 2.4z"
            fill="currentColor"
          />
        </svg>
      ))}
    </span>
  );
};

const HeartIcon = ({ filled }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

const ProductSkeleton = () => (
  <section className="pd-section" aria-busy="true" aria-label="Loading product details">
    <div className="pd-layout">
      <div className="pd-gallery">
        <div className="pd-thumbs" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="pd-skel pd-skel-thumb" />
          ))}
        </div>
        <div className="pd-skel pd-skel-main" />
      </div>

      <div className="pd-panel">
        <div className="pd-skel pd-skel-brand" />
        <div className="pd-skel pd-skel-title" />
        <div className="pd-skel pd-skel-title pd-skel-title--short" />
        <div className="pd-skel pd-skel-rating" />
        <div className="pd-skel pd-skel-price" />
        <div className="pd-skel pd-skel-size-grid" />
        <div className="pd-skel pd-skel-btn" />
        <div className="pd-skel pd-skel-btn" />
      </div>
    </div>
  </section>
);

const ProductDisplay = ({ product, loading = false }) => {
  const { addToCart, cartItems } = useContext(ShopContext);
  const { addToFavorites, removeFromFavorites, isFavorite } = useContext(FavoritesContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [dynamicSizes, setDynamicSizes] = useState(FALLBACK_SIZES);
  const [selectedSize, setSelectedSize] = useState(location.state?.initialSize || "");
  const [sizeSystem, setSizeSystem] = useState("US");
  const [sizeError, setSizeError] = useState(false);

  const [userSizeViewPref, setUserSizeViewPref] = useState(() => {
    try {
      const saved = localStorage.getItem(SIZE_VIEW_STORAGE_KEY);
      if (saved === "buttons" || saved === "dropdown") return saved;
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewPage, setReviewPage] = useState(1);
  const REVIEWS_PER_PAGE = 4;

  const [openAccordions, setOpenAccordions] = useState({
    description: true,
    details: false,
    reviews: false,
  });
  const [descExpanded, setDescExpanded] = useState(false);

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [show360, setShow360] = useState(false);
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const [touchZoomed, setTouchZoomed] = useState(false);
  const [touchOrigin, setTouchOrigin] = useState({ x: 50, y: 50 });
  const touchZoomedRef = useRef(false);
  const touchStartRef = useRef({ x: 0, y: 0, moved: false });

  const [favoriteLocal, setFavoriteLocal] = useState(() =>
    product ? Boolean(isFavorite(product.id)) : false
  );
  const [selectedColorway, setSelectedColorway] = useState(null);
  const [childColorways, setChildColorways] = useState([]);
  const [parentProduct, setParentProduct] = useState(null);

  const [addingToCart, setAddingToCart] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSheetAction, setMobileSheetAction] = useState("bag");

  // Restock notification inline panel
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySize, setNotifySize] = useState("");
  const [notifySubmitted, setNotifySubmitted] = useState(false);

  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef({});

  const [sizeDropdownOpen, setSizeDropdownOpen] = useState(false);

  const imageRef = useRef(null);
  const imgContainerRef = useRef(null);
  const sizePickerRef = useRef(null);
  const sizeDropdownRef = useRef(null);
  const reviewsAccordionRef = useRef(null);
  const sizeButtonRefs = useRef([]);

  const addToast = useCallback((type, message, duration = 3400) => {
    const id = ++toastIdRef.current;
    setToasts((t) => [...t, { id, type, message }]);
    if (duration > 0) {
      const timer = setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
        delete toastTimersRef.current[id];
      }, duration);
      toastTimersRef.current[id] = timer;
    }
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!sizeDropdownOpen) return;
    const onOutsideClick = (e) => {
      if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(e.target)) {
        setSizeDropdownOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setSizeDropdownOpen(false);
    };
    document.addEventListener("mousedown", onOutsideClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [sizeDropdownOpen]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/sizes`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.sizes?.length > 0) {
          setDynamicSizes(
            data.sizes.map((s) => String(s.value)).sort((a, b) => parseFloat(a) - parseFloat(b))
          );
        }
      })
      .catch(() => {});
  }, []);

  const isSimpleCategory =
    product && typeof product.category === "string"
      ? SIMPLE_CATEGORIES.includes(product.category.toLowerCase())
      : false;
  const isWatchCategory =
    product && typeof product.category === "string"
      ? WATCH_CATEGORIES.includes(product.category.toLowerCase())
      : false;

  const hasGlb = Boolean(product?.model3d?.glbUrl || product?.model3d?.taskId);
  const has3D =
    product?.model3d?.status === "ready" &&
    (hasGlb || (product.model3d.turntableFrames || []).length > 0);

  const normalizedProductSizes = useMemo(
    () => normalizeSizeEntries(product?.sizes || product?.variants || product?.price_map),
    [product?.sizes, product?.variants, product?.price_map]
  );

  const hasSizes = !isSimpleCategory && normalizedProductSizes.length > 0;

  const sizeMap = useMemo(() => {
    const map = new Map();
    normalizedProductSizes.forEach((entry) => {
      map.set(String(entry.size).trim(), entry);
    });
    return map;
  }, [normalizedProductSizes]);

  const displaySizeList = useMemo(() => {
    if (!hasSizes) return [];
    if (isWatchCategory) {
      return normalizedProductSizes.map((e) => e.size);
    }
    const productKeys = normalizedProductSizes.map((e) => e.size);
    const allNumeric = productKeys.every((k) => Number.isFinite(parseFloat(k)) && !/[a-zA-Z]/.test(k));
    if (!allNumeric) return productKeys;

    const merged = new Set([...dynamicSizes, ...productKeys]);
    return Array.from(merged).sort((a, b) => parseFloat(a) - parseFloat(b));
  }, [hasSizes, isWatchCategory, normalizedProductSizes, dynamicSizes]);

  const getSizeStock = useCallback(
    (size) => {
      const entry = sizeMap.get(String(size).trim());
      return entry ? entry.quantity : 0;
    },
    [sizeMap]
  );

  const getSizePrice = useCallback(
    (size) => {
      const entry = sizeMap.get(String(size).trim());
      if (entry && Number.isFinite(entry.price) && entry.price > 0) return entry.price;
      return extractPrice(product?.new_price ?? product?.price);
    },
    [sizeMap, product?.new_price, product?.price]
  );

  const getRemainingStock = useCallback(
    (size) => {
      if (!product) return 0;
      const total = getSizeStock(size);
      const inCart = cartItems[`${product.id}_${size}`] || 0;
      return Math.max(0, total - inCart);
    },
    [product, getSizeStock, cartItems]
  );

  const getSimpleRemaining = useCallback(() => {
    if (!product) return 0;
    const total = Number.isFinite(toNumber(product.stock))
      ? Math.max(0, Math.floor(toNumber(product.stock)))
      : 0;
    const inCart = cartItems[`${product.id}_null`] || cartItems[`${product.id}_`] || 0;
    return Math.max(0, total - inCart);
  }, [product, cartItems]);

  const inventorySummary = useMemo(() => {
    if (!product) {
      return { totalStock: 0, isSoldOut: true, isLowStock: false };
    }
    if (hasSizes) {
      const total = normalizedProductSizes.reduce((sum, s) => sum + s.quantity, 0);
      const isSoldOut = product.available === false || total <= 0;
      return { totalStock: total, isSoldOut, isLowStock: !isSoldOut && total <= 3 };
    }
    const rawStock = toNumber(product.stock);
    const total = Number.isFinite(rawStock)
      ? Math.max(0, Math.floor(rawStock))
      : product.available === false
        ? 0
        : 1;
    const isSoldOut = product.available === false || total <= 0;
    return { totalStock: total, isSoldOut, isLowStock: !isSoldOut && total <= 3 };
  }, [product, hasSizes, normalizedProductSizes]);

  // Always resolve a real positive price (never empty with "From")
  const resolvedPrice = useMemo(() => {
    if (!product) return NaN;
    if (selectedSize) {
      const sp = getSizePrice(selectedSize);
      if (Number.isFinite(sp) && sp > 0) return sp;
    }
    if (hasSizes) {
      const inStockPrices = normalizedProductSizes
        .filter((s) => s.quantity > 0 && Number.isFinite(s.price) && s.price > 0)
        .map((s) => s.price);
      if (inStockPrices.length > 0) return Math.min(...inStockPrices);

      const allSizePrices = normalizedProductSizes
        .filter((s) => Number.isFinite(s.price) && s.price > 0)
        .map((s) => s.price);
      if (allSizePrices.length > 0) return Math.min(...allSizePrices);
    }
    const fallback = extractPrice(product.new_price ?? product.price);
    return Number.isFinite(fallback) && fallback > 0 ? fallback : NaN;
  }, [product, selectedSize, getSizePrice, hasSizes, normalizedProductSizes]);

  const oldPriceNum = extractPrice(product?.old_price);
  const showOldPrice =
    Number.isFinite(oldPriceNum) &&
    Number.isFinite(resolvedPrice) &&
    oldPriceNum > resolvedPrice;

  // Determine effective size view mode (remembers user choice; defaults to dropdown on mobile or >16 sizes)
  const defaultSizeView =
    isMobileViewport || displaySizeList.length > 16 ? "dropdown" : "buttons";
  const activeSizeView = userSizeViewPref || defaultSizeView;

  const handleSizeViewChange = (mode) => {
    setUserSizeViewPref(mode);
    try {
      localStorage.setItem(SIZE_VIEW_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  const fetchReviews = useCallback(async () => {
    if (!product?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/getreviews/${product.id}`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setReviews(list);
      setReviewPage(1);
      const total = list.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
      setAverageRating(list.length ? total / list.length : 0);
      setReviewCount(list.length);
    } catch (err) {
      console.error("Failed to fetch reviews:", err);
    }
  }, [product?.id]);

  useEffect(() => {
    if (!product?.id) return;
    fetchReviews();
    setActiveImgIndex(0);
    setSelectedSize(location.state?.initialSize || "");
    setSizeError(false);
    setSelectedColorway(null);
    setShow360(false);
    setTouchZoomed(false);
    touchZoomedRef.current = false;
    setNotifyOpen(false);
    setNotifySubmitted(false);
    setDescExpanded(false);
    setOpenAccordions({ description: true, details: false, reviews: false });
    setFavoriteLocal(Boolean(isFavorite(product.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, location.state?.initialSize]);

  useEffect(() => {
    if (!product?.id) return;
    const rootParentId = product.parentId ? product.parentId : product.id;
    let cancelled = false;

    fetch(`${API_BASE_URL}/allproducts`)
      .then((r) => r.json())
      .then((all) => {
        if (cancelled || !Array.isArray(all)) return;
        const children = all.filter(
          (p) => !p.isDeleted && String(p.parentId) === String(rootParentId)
        );
        const parent = all.find(
          (p) => !p.isDeleted && String(p.id) === String(rootParentId)
        );
        setParentProduct(parent || null);
        setChildColorways(
          children.map((child) => ({
            _productId: child.id,
            _isProductColorway: true,
            name: child.name,
            image: child.image || "",
            subImages: Array.isArray(child.subImages) ? child.subImages : [],
            hex: child.hex || "",
          }))
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [product?.id, product?.parentId]);

  useEffect(() => {
    if (!product) return;
    const ctxFav = Boolean(isFavorite(product.id));
    if (ctxFav !== favoriteLocal) setFavoriteLocal(ctxFav);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFavorite(product?.id)]);

  // Lock body scroll when mobile size bottom sheet is open
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setMobileSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileSheetOpen]);

  const embeddedColorways = Array.isArray(product?.colorways) ? product.colorways : [];
  const childNames = new Set(childColorways.map((c) => c.name.toLowerCase()));
  const allColorways = [
    ...embeddedColorways.filter((cw) => !childNames.has((cw.name || "").toLowerCase())),
    ...childColorways,
  ];
  const hasColorways = allColorways.length > 0;

  const galleryImages = useMemo(() => {
    const mainSrc = selectedColorway?.image || product?.image || "";
    const subSrcs =
      selectedColorway?.subImages?.length > 0
        ? selectedColorway.subImages
        : Array.isArray(product?.subImages)
          ? product.subImages
          : [];
    const list = mainSrc
      ? [mainSrc, ...subSrcs.filter((img) => img && img !== mainSrc)]
      : subSrcs.filter(Boolean);
    return list.length > 0 ? list : [product?.image || ""];
  }, [selectedColorway, product?.image, product?.subImages]);

  const currentImage = galleryImages[activeImgIndex] || galleryImages[0] || "";

  // Touch zoom pan + horizontal swipe on mobile gallery
  useEffect(() => {
    const el = imgContainerRef.current;
    if (!el) return;
    const onTouchMove = (e) => {
      if (!touchZoomedRef.current || !imageRef.current) return;
      e.preventDefault();
      touchStartRef.current.moved = true;
      const touch = e.touches[0];
      const { left, top, width, height } = imageRef.current.getBoundingClientRect();
      setTouchOrigin({
        x: Math.max(0, Math.min(100, ((touch.clientX - left) / width) * 100)),
        y: Math.max(0, Math.min(100, ((touch.clientY - top) / height) * 100)),
      });
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, []);

  const handleMouseMove = (e) => {
    if (!imageRef.current || show360) return;
    const { left, top, width, height } = imageRef.current.getBoundingClientRect();
    setZoomPosition({
      x: Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100)),
    });
  };

  const handleGalleryTouchStart = (e) => {
    if (show360 || !e.touches[0]) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, moved: false };
    if (imageRef.current) {
      const { left, top, width, height } = imageRef.current.getBoundingClientRect();
      setTouchOrigin({
        x: Math.max(0, Math.min(100, ((touch.clientX - left) / width) * 100)),
        y: Math.max(0, Math.min(100, ((touch.clientY - top) / height) * 100)),
      });
    }
  };

  const handleGalleryTouchEnd = (e) => {
    if (show360) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    // Horizontal swipe to switch photos when not zoomed
    if (!touchZoomedRef.current && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) && galleryImages.length > 1) {
      setActiveImgIndex((prev) =>
        dx < 0
          ? (prev + 1) % galleryImages.length
          : (prev - 1 + galleryImages.length) % galleryImages.length
      );
      return;
    }

    // Tap to toggle zoom
    if (!touchStartRef.current.moved && Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      const next = !touchZoomedRef.current;
      touchZoomedRef.current = next;
      setTouchZoomed(next);
    }
  };

  const handleSelectSize = (size) => {
    if (getRemainingStock(size) <= 0) return;
    setSelectedSize(size);
    setSizeError(false);
  };

  const handleSizeRadioKeyDown = (e, currentIdx) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const len = displaySizeList.length;
    for (let step = 1; step <= len; step++) {
      const nextIdx = (currentIdx + dir * step + len) % len;
      const candidate = displaySizeList[nextIdx];
      if (getRemainingStock(candidate) > 0) {
        handleSelectSize(candidate);
        sizeButtonRefs.current[nextIdx]?.focus();
        break;
      }
    }
  };

  const promptForSize = () => {
    setSizeError(true);
    sizePickerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const executeAddToCart = async (sizeOverride) => {
    const token = localStorage.getItem("auth-token");
    if (!token) {
      navigate("/login");
      return;
    }
    const chosenSize = sizeOverride !== undefined ? sizeOverride : selectedSize;
    if (hasSizes && !chosenSize) {
      promptForSize();
      return;
    }
    if (isSimpleCategory && getSimpleRemaining() <= 0) {
      addToast("error", "Maximum available quantity is already in your bag.");
      return;
    }
    if (hasSizes && chosenSize && getRemainingStock(chosenSize) <= 0) {
      addToast("error", "Maximum available quantity for this size is already in your bag.");
      return;
    }

    try {
      setAddingToCart(true);
      const result = await addToCart(product.id, chosenSize || null);
      if (result && result.success) {
        addToast("success", "Added to your bag.");
        setMobileSheetOpen(false);
      } else {
        addToast("error", result?.message || "Could not add to bag.");
      }
    } catch (err) {
      console.error("Add to cart error:", err);
      addToast("error", "Failed to add to bag. Please try again.");
    } finally {
      setAddingToCart(false);
    }
  };

  const executeBuyNow = (sizeOverride) => {
    if (!product) return;
    const token = localStorage.getItem("auth-token");
    if (!token) {
      navigate("/login");
      return;
    }
    const chosenSize = sizeOverride !== undefined ? sizeOverride : selectedSize;
    if (hasSizes && !chosenSize) {
      promptForSize();
      return;
    }
    setMobileSheetOpen(false);
    navigate("/place-order", {
      state: { buyNowItem: { id: product.id, size: chosenSize || "", quantity: 1 } },
    });
  };

  const handleMobileBarAction = () => {
    if (inventorySummary.isSoldOut) {
      setNotifyOpen(true);
      sizePickerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (hasSizes && !selectedSize) {
      setMobileSheetAction("bag");
      setMobileSheetOpen(true);
      return;
    }
    executeAddToCart();
  };

  const handleFavoriteClick = async () => {
    if (!product) return;
    const token = localStorage.getItem("auth-token");
    if (!token) {
      navigate("/login");
      return;
    }
    const currentlyFav = isFavorite(product.id);
    setFavoriteLocal(!currentlyFav);
    const result = currentlyFav
      ? await removeFromFavorites(product.id)
      : await addToFavorites(product.id);
    if (!result || !result.success) {
      setFavoriteLocal(Boolean(isFavorite(product.id)));
      addToast("error", "Could not update favorites. Please try again.");
    } else {
      addToast("success", currentlyFav ? "Removed from favorites." : "Saved to favorites.");
    }
  };

  const handleScrollToReviews = () => {
    setOpenAccordions((prev) => ({ ...prev, reviews: true }));
    requestAnimationFrame(() => {
      reviewsAccordionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const toggleAccordion = (key) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNotifySubmit = (e) => {
    e.preventDefault();
    const trimmed = notifyEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      addToast("error", "Please enter a valid email address.");
      return;
    }
    setNotifySubmitted(true);
    addToast(
      "success",
      notifySize
        ? `We'll notify ${trimmed} when size ${notifySize} is back.`
        : `We'll notify ${trimmed} when this item restocks.`
    );
  };

  if (loading || !product) return <ProductSkeleton />;

  const brandLabel = formatBrandLabel(product.brand, product.category);
  const formattedPrice = formatPrice(resolvedPrice);
  const unavailableSizes = hasSizes
    ? displaySizeList.filter((s) => getSizeStock(s) <= 0)
    : [];

  // Stock badge right beside price
  const stockBadge = (() => {
    if (inventorySummary.isSoldOut) return { type: "sold-out", label: "SOLD OUT" };
    if (selectedSize) {
      const rem = getRemainingStock(selectedSize);
      if (rem <= 0) return { type: "sold-out", label: "MAX IN BAG" };
      if (rem <= 3) return { type: "low-stock", label: `LOW STOCK · ${rem} LEFT` };
      return { type: "in-stock", label: "IN STOCK" };
    }
    if (inventorySummary.isLowStock) {
      return { type: "low-stock", label: "LOW STOCK" };
    }
    return { type: "in-stock", label: "IN STOCK" };
  })();

  const subCategoryDisplay = (() => {
    if (product.subCategory) return product.subCategory;
    if (product.sub_category) return product.sub_category;
    if (Array.isArray(product.subCategories) && product.subCategories.length > 0) {
      return product.subCategories.join(", ");
    }
    return "Curated Release";
  })();

  const descriptionText = product.description || "Curated authentic release inspected by the GoodSoles PH team.";
  const isLongDescription = descriptionText.length > 160;
  const displayedDescription =
    isLongDescription && !descExpanded
      ? `${descriptionText.slice(0, 160).trim()}…`
      : descriptionText;

  const totalReviewPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));

  const renderSizeSelectorContent = (inSheet = false) => {
    if (!hasSizes) return null;

    if (activeSizeView === "dropdown" && !inSheet) {
      return (
        <div className="pd-select-wrap" ref={sizeDropdownRef}>
          <span id="pd-size-dropdown-label" className="pd-select-label">
            {isWatchCategory ? "CASE DIAMETER" : SYSTEM_LABELS[sizeSystem]}
          </span>
          <div className="pd-dropdown-wrap">
            <button
              type="button"
              className={`pd-dropdown-trigger${!selectedSize ? " is-placeholder" : ""}${sizeDropdownOpen ? " is-open" : ""}`}
              aria-labelledby="pd-size-dropdown-label"
              aria-haspopup="listbox"
              aria-expanded={sizeDropdownOpen}
              onClick={() => setSizeDropdownOpen((o) => !o)}
            >
              <span className="pd-dropdown-value">
                {selectedSize
                  ? formatSizeDropdownLabel(selectedSize, sizeSystem, isWatchCategory)
                  : "Choose a size"}
              </span>
              <svg
                className={`pd-select-chevron${sizeDropdownOpen ? " is-open" : ""}`}
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {sizeDropdownOpen && (
              <div
                className="pd-dropdown-menu"
                role="listbox"
                aria-labelledby="pd-size-dropdown-label"
              >
                {displaySizeList.map((size) => {
                  const stock = getSizeStock(size);
                  const rem = getRemainingStock(size);
                  const unavailable = stock <= 0 || rem <= 0;
                  const priceVal = formatPrice(getSizePrice(size));
                  const sizeLabel = formatSizeDropdownLabel(size, sizeSystem, isWatchCategory);
                  const crossRef = !isWatchCategory
                    ? sizeSystem === "US"
                      ? `EU ${getConvertedSize(size, "EU")}`
                      : `US ${size}`
                    : "";
                  const isSelected = selectedSize === size;

                  return (
                    <button
                      key={size}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={unavailable}
                      className={`pd-dropdown-option${isSelected ? " is-selected" : ""}${unavailable ? " is-unavailable" : ""}`}
                      onClick={() => {
                        if (!unavailable) {
                          handleSelectSize(size);
                          setSizeDropdownOpen(false);
                        }
                      }}
                    >
                      <span className="pd-dropdown-opt-left">
                        <span className="pd-dropdown-opt-size">{sizeLabel}</span>
                        {crossRef && <span className="pd-dropdown-opt-ref">{crossRef}</span>}
                      </span>
                      <span className="pd-dropdown-opt-right">
                        {stock <= 0 ? (
                          <span className="pd-dropdown-opt-oos">Sold out</span>
                        ) : rem <= 0 ? (
                          <span className="pd-dropdown-opt-oos">Max in bag</span>
                        ) : (
                          <>
                            {priceVal && <span className="pd-dropdown-opt-price">₱{priceVal}</span>}
                            <span className="pd-dropdown-opt-stock">{rem} left</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className="pd-size-grid"
        role="radiogroup"
        aria-label={isWatchCategory ? "Select case size" : `Select size (${sizeSystem})`}
      >
        {displaySizeList.map((size, idx) => {
          const totalStock = getSizeStock(size);
          const remaining = getRemainingStock(size);
          const isUnavailable = totalStock <= 0 || remaining <= 0;
          const isSelected = selectedSize === size;
          const label = formatSizeButtonLabel(size, sizeSystem, isWatchCategory);

          return (
            <button
              key={size}
              ref={(el) => {
                if (!inSheet) sizeButtonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-disabled={isUnavailable}
              disabled={isUnavailable}
              tabIndex={
                isUnavailable
                  ? -1
                  : isSelected || (!selectedSize && idx === displaySizeList.findIndex((s) => getRemainingStock(s) > 0))
                    ? 0
                    : -1
              }
              className={`pd-size-btn${isSelected ? " is-selected" : ""}${isUnavailable ? " is-unavailable" : ""}`}
              onClick={() => handleSelectSize(size)}
              onKeyDown={(e) => !inSheet && handleSizeRadioKeyDown(e, idx)}
            >
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {/* Live toast notifications */}
      <div className="pd-toast-host" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`pd-toast pd-toast--${t.type}`}>
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      <section className="pd-section">
        <div className="pd-layout">
          {/* ── LEFT COLUMN: GALLERY ────────────────────────────── */}
          <div className="pd-gallery">
            {galleryImages.length > 1 && (
              <div className="pd-thumbs" role="tablist" aria-label="Product gallery views">
                {galleryImages.slice(0, 6).map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={!show360 && activeImgIndex === idx}
                    aria-label={`View photo ${idx + 1} of ${product.name}`}
                    className={`pd-thumb-btn${!show360 && activeImgIndex === idx ? " is-active" : ""}`}
                    onClick={() => {
                      setShow360(false);
                      setActiveImgIndex(idx);
                    }}
                  >
                    <img
                      src={img}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="pd-thumb-img"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="pd-stage-wrap">
              <div
                ref={imgContainerRef}
                className={`pd-stage${isZooming || touchZoomed ? " is-zooming" : ""}`}
                onMouseMove={handleMouseMove}
                onMouseEnter={() => !show360 && setIsZooming(true)}
                onMouseLeave={() => setIsZooming(false)}
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
              >
                {/* Studio / 360° Toggle */}
                <div className="pd-view-toggle" role="group" aria-label="Product view mode">
                  <button
                    type="button"
                    className={`pd-view-btn${!show360 ? " is-active" : ""}`}
                    onClick={() => setShow360(false)}
                  >
                    STUDIO
                  </button>
                  <button
                    type="button"
                    className={`pd-view-btn${show360 ? " is-active" : ""}`}
                    onClick={() => has3D && setShow360(true)}
                    disabled={!has3D}
                    title={has3D ? "View interactive 360° model" : "360° view not yet available for this item"}
                  >
                    360°
                  </button>
                </div>

                {show360 ? (
                  <Shoe360Viewer
                    productId={product.id}
                    poster={product.image}
                    hasGlb={hasGlb}
                    frames={product.model3d?.turntableFrames || []}
                  />
                ) : (
                  <img
                    ref={imageRef}
                    src={currentImage}
                    alt={product.name}
                    className="pd-main-img"
                    style={{
                      transform: isZooming || touchZoomed ? "scale(1.55)" : "scale(1)",
                      transformOrigin: touchZoomed
                        ? `${touchOrigin.x}% ${touchOrigin.y}%`
                        : `${zoomPosition.x}% ${zoomPosition.y}%`,
                    }}
                    draggable="false"
                  />
                )}
              </div>

              {/* Mobile swipe dots */}
              {!show360 && galleryImages.length > 1 && (
                <div className="pd-dots" role="tablist" aria-label="Gallery slide dots">
                  {galleryImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`pd-dot${activeImgIndex === idx ? " is-active" : ""}`}
                      onClick={() => setActiveImgIndex(idx)}
                      aria-label={`Show image ${idx + 1}`}
                      aria-current={activeImgIndex === idx ? "true" : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT COLUMN: STICKY PURCHASE PANEL (460px) ─────── */}
          <div className="pd-panel">
            {/* 1. Brand */}
            <p className="pd-brand">{brandLabel}</p>

            {/* 2. Product Name (52px Oswald) */}
            <h1 className="pd-title">{product.name}</h1>

            {/* 3. Rating + Reviews link */}
            <div className="pd-rating-row">
              <StarRow rating={reviewCount > 0 ? averageRating : 0} />
              <button
                type="button"
                className="pd-reviews-link"
                onClick={handleScrollToReviews}
              >
                {reviewCount === 1
                  ? "1 review"
                  : reviewCount > 1
                    ? `${reviewCount} reviews`
                    : "0 reviews"}
              </button>
            </div>

            {/* 4. Price (40px Oswald, always visible) + Stock Note */}
            <div className="pd-price-row">
              <div className="pd-price-group">
                {formattedPrice ? (
                  <span className="pd-price">₱{formattedPrice}</span>
                ) : (
                  <span className="pd-price pd-price--tbd">PRICE ON REQUEST</span>
                )}
                {showOldPrice && (
                  <span className="pd-price-old">₱{formatPrice(oldPriceNum)}</span>
                )}
              </div>
              <span className={`pd-stock-badge pd-stock-badge--${stockBadge.type}`}>
                {stockBadge.label}
              </span>
            </div>

            {/* Optional Colorways */}
            {hasColorways && (
              <div className="pd-colorways">
                <p className="pd-section-label">
                  COLORWAY{" "}
                  <span className="pd-colorway-current">
                    {selectedColorway && !selectedColorway._isProductColorway
                      ? selectedColorway.name
                      : product.parentId
                        ? product.name
                        : "Default"}
                  </span>
                </p>
                <div className="pd-colorway-list">
                  <button
                    type="button"
                    className={`pd-swatch${!product.parentId && !selectedColorway ? " is-active" : ""}`}
                    onClick={() => {
                      if (product.parentId && parentProduct) {
                        navigate(`/product/${parentProduct.id}`);
                      } else {
                        setSelectedColorway(null);
                        setActiveImgIndex(0);
                      }
                    }}
                    aria-label={parentProduct ? `Select ${parentProduct.name}` : "Default colorway"}
                  >
                    <img
                      src={parentProduct ? parentProduct.image : product.image}
                      alt={parentProduct ? parentProduct.name : product.name}
                    />
                  </button>
                  {allColorways.map((cw, i) => {
                    const active = cw._isProductColorway
                      ? String(cw._productId) === String(product.id)
                      : selectedColorway?.name === cw.name;
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`pd-swatch${active ? " is-active" : ""}`}
                        onClick={() => {
                          if (cw._isProductColorway) {
                            navigate(`/product/${cw._productId}`);
                          } else {
                            setSelectedColorway(cw);
                            setActiveImgIndex(0);
                          }
                        }}
                        aria-label={`Select colorway ${cw.name}`}
                      >
                        {cw.image ? (
                          <img src={cw.image} alt={cw.name} />
                        ) : (
                          <span
                            className="pd-swatch-hex"
                            style={{ background: cw.hex || "#888" }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. SELECT SIZE */}
            {hasSizes && (
              <div
                ref={sizePickerRef}
                className={`pd-size-block${sizeError ? " has-error" : ""}`}
              >
                <div className="pd-size-head">
                  <span className="pd-section-label">
                    {isWatchCategory ? "SELECT CASE SIZE" : "SELECT SIZE"}
                  </span>

                  <div className="pd-size-controls">
                    {!isWatchCategory && (
                      <div className="pd-pill-switch" role="group" aria-label="Size unit">
                        {SYSTEMS.map((sys) => (
                          <button
                            key={sys}
                            type="button"
                            className={`pd-pill-switch-btn${sizeSystem === sys ? " is-active" : ""}`}
                            onClick={() => setSizeSystem(sys)}
                          >
                            {sys}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="pd-pill-switch" role="group" aria-label="Size picker layout">
                      <button
                        type="button"
                        className={`pd-pill-switch-btn${activeSizeView === "buttons" ? " is-active" : ""}`}
                        onClick={() => handleSizeViewChange("buttons")}
                      >
                        Buttons
                      </button>
                      <button
                        type="button"
                        className={`pd-pill-switch-btn${activeSizeView === "dropdown" ? " is-active" : ""}`}
                        onClick={() => handleSizeViewChange("dropdown")}
                      >
                        Dropdown
                      </button>
                    </div>

                    <Link to="/size-guide" className="pd-size-guide-link">
                      Size guide
                    </Link>
                  </div>
                </div>

                {renderSizeSelectorContent(false)}

                {sizeError && (
                  <p className="pd-size-error" role="alert">
                    Please select a size
                  </p>
                )}

                {/* Unavailable size Notify Me option */}
                {!inventorySummary.isSoldOut && unavailableSizes.length > 0 && (
                  <div className="pd-notify-trigger-row">
                    <span className="pd-notify-hint">Your size sold out?</span>
                    <button
                      type="button"
                      className="pd-notify-link"
                      onClick={() => {
                        setNotifyOpen((o) => !o);
                        setNotifySubmitted(false);
                        if (!notifySize) setNotifySize(unavailableSizes[0]);
                      }}
                    >
                      {notifyOpen ? "Close" : "Notify me"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Inline Notify Me Form (for sold-out item or sold-out size) */}
            {notifyOpen && (
              <form className="pd-notify-box" onSubmit={handleNotifySubmit}>
                <p className="pd-notify-box-title">
                  RESTOCK NOTIFICATION
                </p>
                {notifySubmitted ? (
                  <p className="pd-notify-success" role="status">
                    You&apos;re on the list. We&apos;ll email you as soon as this restocks.
                  </p>
                ) : (
                  <>
                    {!inventorySummary.isSoldOut && unavailableSizes.length > 0 && (
                      <label className="pd-notify-field">
                        <span>SIZE</span>
                        <select
                          value={notifySize}
                          onChange={(e) => setNotifySize(e.target.value)}
                          className="pd-notify-select"
                        >
                          {unavailableSizes.map((s) => (
                            <option key={s} value={s}>
                              {formatSizeDropdownLabel(s, sizeSystem, isWatchCategory)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="pd-notify-input-row">
                      <label htmlFor="pd-notify-email" className="sr-only">
                        Email address for restock alert
                      </label>
                      <input
                        id="pd-notify-email"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={notifyEmail}
                        onChange={(e) => setNotifyEmail(e.target.value)}
                        className="pd-notify-input"
                      />
                      <button type="submit" className="pd-notify-submit">
                        NOTIFY ME
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* 6. Actions */}
            <div className="pd-actions">
              {inventorySummary.isSoldOut ? (
                <div className="pd-actions-row">
                  <button
                    type="button"
                    className="pd-btn pd-btn--white"
                    onClick={() => {
                      setNotifyOpen(true);
                      setNotifySubmitted(false);
                    }}
                  >
                    NOTIFY ME WHEN AVAILABLE
                  </button>
                  <button
                    type="button"
                    className={`pd-fav-btn${favoriteLocal ? " is-active" : ""}`}
                    onClick={handleFavoriteClick}
                    aria-label={favoriteLocal ? "Remove from favorites" : "Add to favorites"}
                    aria-pressed={favoriteLocal}
                  >
                    <HeartIcon filled={favoriteLocal} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="pd-actions-row">
                    <button
                      type="button"
                      className="pd-btn pd-btn--white"
                      onClick={() => executeAddToCart()}
                      disabled={addingToCart}
                    >
                      {addingToCart ? "ADDING…" : "ADD TO BAG"}
                    </button>
                    <button
                      type="button"
                      className={`pd-fav-btn${favoriteLocal ? " is-active" : ""}`}
                      onClick={handleFavoriteClick}
                      aria-label={favoriteLocal ? "Remove from favorites" : "Add to favorites"}
                      aria-pressed={favoriteLocal}
                    >
                      <HeartIcon filled={favoriteLocal} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="pd-btn pd-btn--red"
                    onClick={() => executeBuyNow()}
                  >
                    BUY NOW
                  </button>
                </>
              )}
            </div>

            {/* 7. Trust Notes (three short hairline-separated lines) */}
            <ul className="pd-trust-list">
              <li className="pd-trust-item">
                <strong>COMPLIMENTARY SHIPPING TO METRO MANILA</strong>
                <span>Rates for other regions at checkout</span>
              </li>
              <li className="pd-trust-item">
                <strong>100% AUTHENTIC, ALWAYS</strong>
              </li>
              <li className="pd-trust-item">
                <strong>SECURE &amp; TRUSTED CHECKOUT</strong>
              </li>
            </ul>

            {/* 8. Accordions (DESCRIPTION, DETAILS, REVIEWS) */}
            <div className="pd-accordions">
              {/* DESCRIPTION */}
              <div className="pd-acc-item">
                <button
                  type="button"
                  className="pd-acc-trigger"
                  aria-expanded={openAccordions.description}
                  onClick={() => toggleAccordion("description")}
                >
                  <span>DESCRIPTION</span>
                  <span className="pd-acc-icon" aria-hidden="true">
                    {openAccordions.description ? "−" : "+"}
                  </span>
                </button>
                {openAccordions.description && (
                  <div className="pd-acc-body">
                    <p className="pd-description-text">{displayedDescription}</p>
                    {isLongDescription && (
                      <button
                        type="button"
                        className="pd-see-more"
                        onClick={() => setDescExpanded((e) => !e)}
                      >
                        {descExpanded ? "See less" : "See more"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* DETAILS */}
              <div className="pd-acc-item">
                <button
                  type="button"
                  className="pd-acc-trigger"
                  aria-expanded={openAccordions.details}
                  onClick={() => toggleAccordion("details")}
                >
                  <span>DETAILS</span>
                  <span className="pd-acc-icon" aria-hidden="true">
                    {openAccordions.details ? "−" : "+"}
                  </span>
                </button>
                {openAccordions.details && (
                  <div className="pd-acc-body">
                    <dl className="pd-details-list">
                      <div className="pd-details-row">
                        <dt>Category</dt>
                        <dd>{String(product.category || "—").toUpperCase()}</dd>
                      </div>
                      <div className="pd-details-row">
                        <dt>Brand</dt>
                        <dd>{brandLabel}</dd>
                      </div>
                      <div className="pd-details-row">
                        <dt>Tags</dt>
                        <dd>{subCategoryDisplay}</dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>

              {/* REVIEWS */}
              <div
                ref={reviewsAccordionRef}
                id="product-reviews-accordion"
                className="pd-acc-item"
              >
                <button
                  type="button"
                  className="pd-acc-trigger"
                  aria-expanded={openAccordions.reviews}
                  onClick={() => toggleAccordion("reviews")}
                >
                  <span>REVIEWS ({reviewCount})</span>
                  <span className="pd-acc-icon" aria-hidden="true">
                    {openAccordions.reviews ? "−" : "+"}
                  </span>
                </button>
                {openAccordions.reviews && (
                  <div className="pd-acc-body">
                    {reviews.length === 0 ? (
                      <div className="pd-reviews-empty">
                        <p>No reviews yet.</p>
                        <span>Verified buyers can leave a review after delivery.</span>
                      </div>
                    ) : (
                      <>
                        <div className="pd-reviews-list">
                          {reviews
                            .slice(
                              (reviewPage - 1) * REVIEWS_PER_PAGE,
                              reviewPage * REVIEWS_PER_PAGE
                            )
                            .map((r, i) => (
                              <article key={r._id || i} className="pd-review-item">
                                <div className="pd-review-top">
                                  <StarRow rating={r.rating} size={13} />
                                  {r.userName && r.userName !== "Anonymous" && (
                                    <span className="pd-review-author">{r.userName}</span>
                                  )}
                                </div>
                                {r.title && <h4 className="pd-review-title">{r.title}</h4>}
                                {r.review && <p className="pd-review-copy">{r.review}</p>}
                                {(r.fit || r.comfort || r.recommend) && (
                                  <p className="pd-review-meta">
                                    {[
                                      r.fit ? `Fit: ${r.fit}` : null,
                                      r.comfort ? `Comfort: ${r.comfort}` : null,
                                      r.recommend ? `Recommends: ${r.recommend}` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </p>
                                )}
                              </article>
                            ))}
                        </div>

                        {totalReviewPages > 1 && (
                          <div className="pd-reviews-pager">
                            <button
                              type="button"
                              className="pd-pager-btn"
                              onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
                              disabled={reviewPage === 1}
                              aria-label="Previous reviews page"
                            >
                              PREV
                            </button>
                            <span className="pd-pager-info">
                              {String(reviewPage).padStart(2, "0")} / {String(totalReviewPages).padStart(2, "0")}
                            </span>
                            <button
                              type="button"
                              className="pd-pager-btn"
                              onClick={() => setReviewPage((p) => Math.min(totalReviewPages, p + 1))}
                              disabled={reviewPage === totalReviewPages}
                              aria-label="Next reviews page"
                            >
                              NEXT
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── MOBILE STICKY BOTTOM BAR ──────────────────────────── */}
      <div className="pd-mobile-bar">
        <div className="pd-mobile-bar-price">
          <span className="pd-mobile-bar-label">
            {selectedSize
              ? formatSizeDropdownLabel(selectedSize, sizeSystem, isWatchCategory)
              : stockBadge.label}
          </span>
          <strong className="pd-mobile-bar-value">
            {formattedPrice ? `₱${formattedPrice}` : "PRICE ON REQUEST"}
          </strong>
        </div>
        <button
          type="button"
          className={`pd-mobile-bar-cta${inventorySummary.isSoldOut ? " is-sold-out" : ""}`}
          onClick={handleMobileBarAction}
          disabled={addingToCart}
        >
          {inventorySummary.isSoldOut
            ? "NOTIFY ME"
            : addingToCart
              ? "ADDING…"
              : "ADD TO BAG"}
        </button>
      </div>

      {/* ── MOBILE SIZE PICKER BOTTOM SHEET ───────────────────── */}
      {mobileSheetOpen && (
        <div
          className="pd-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
        >
          <div
            className="pd-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pd-sheet-title"
          >
            <div className="pd-sheet-header">
              <h2 id="pd-sheet-title" className="pd-sheet-title">
                {isWatchCategory ? "SELECT CASE SIZE" : "SELECT SIZE"}
              </h2>
              <button
                type="button"
                className="pd-sheet-close"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close size picker"
              >
                ✕
              </button>
            </div>

            {!isWatchCategory && (
              <div className="pd-sheet-units">
                <div className="pd-pill-switch" role="group" aria-label="Size unit">
                  {SYSTEMS.map((sys) => (
                    <button
                      key={sys}
                      type="button"
                      className={`pd-pill-switch-btn${sizeSystem === sys ? " is-active" : ""}`}
                      onClick={() => setSizeSystem(sys)}
                    >
                      {sys}
                    </button>
                  ))}
                </div>
                <Link
                  to="/size-guide"
                  className="pd-size-guide-link"
                  onClick={() => setMobileSheetOpen(false)}
                >
                  Size guide
                </Link>
              </div>
            )}

            <div className="pd-sheet-body">{renderSizeSelectorContent(true)}</div>

            <div className="pd-sheet-footer">
              <button
                type="button"
                className="pd-btn pd-btn--white"
                disabled={!selectedSize || addingToCart}
                onClick={() =>
                  mobileSheetAction === "buy"
                    ? executeBuyNow(selectedSize)
                    : executeAddToCart(selectedSize)
                }
              >
                {selectedSize
                  ? `ADD TO BAG — ₱${formatPrice(getSizePrice(selectedSize)) || formattedPrice || ""}`
                  : "SELECT A SIZE"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ProductDisplay;
