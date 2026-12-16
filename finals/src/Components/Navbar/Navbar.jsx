import React, { useContext, useState, useEffect, useRef, useCallback } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import "./Navbar.css";
import { ShopContext } from "../../Context/ShopContext";
import { useTheme } from "../../Context/ThemeContext";
import API_BASE_URL from "../../services/api";
import { showToast } from "../../utils/toast";
import { getAvailableStock } from "../../utils/stock";
import brandLogo from "../Assets/logo.png";

const DEFAULT_CATEGORIES = [
  { slug: "shoes", name: "Sneakers" },
  { slug: "watch", name: "Watches" },
  { slug: "bags", name: "Bags" },
  { slug: "collectibles", name: "Collectibles" },
];

const formatCategoryLabel = (cat) => {
  const slug = String(cat.slug || "").toLowerCase();
  if (slug === "shoes" || slug === "sneakers") return "SNEAKERS";
  if (slug === "watch" || slug === "watches") return "WATCHES";
  if (slug === "bags") return "BAGS";
  if (slug === "collectibles") return "COLLECTIBLES";
  return String(cat.name || cat.slug || "").toUpperCase();
};

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="7.5" />
    <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
  </svg>
);

const CartIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="21" r="1.2" />
    <circle cx="19.5" cy="21" r="1.2" />
    <path d="M1.5 2h3.4l2.45 12.45a2 2 0 0 0 1.96 1.55h9.44a2 2 0 0 0 1.95-1.56L22.5 6.5H6" />
  </svg>
);

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const SunIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4.5" />
    <line x1="12" y1="2" x2="12" y2="4" />
    <line x1="12" y1="20" x2="12" y2="22" />
    <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
    <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
    <line x1="2" y1="12" x2="4" y2="12" />
    <line x1="20" y1="12" x2="22" y2="12" />
    <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
    <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
  </svg>
);

const MoonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const Navbar = () => {
  const {
    getTotalCartItems,
    all_product,
    cartItems,
    addToCart,
    removeFromCart,
  } = useContext(ShopContext);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileOpenDropdown, setMobileOpenDropdown] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [trendingItems, setTrendingItems] = useState([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem("auth-token"));
  const [userName, setUserName] = useState("");
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [hoverDropdown, setHoverDropdown] = useState(null);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [brands, setBrands] = useState([]);
  const [isScrolled, setIsScrolled] = useState(false);

  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const activeProductCategory = (() => {
    const match = path.match(/^\/product\/(\d+)/);
    if (!match || !Array.isArray(all_product)) return "";
    const prod = all_product.find((p) => String(p.id) === match[1]);
    return String(prod?.category || "").toLowerCase();
  })();

  const searchInputRef = useRef(null);
  const userDropdownRef = useRef(null);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const fetchCategoriesAndBrands = useCallback(async () => {
    try {
      const [catRes, brandRes] = await Promise.all([
        fetch(`${API_BASE_URL}/categories`),
        fetch(`${API_BASE_URL}/brands`),
      ]);
      const catData = await catRes.json();
      const brandData = await brandRes.json();
      if (catData.success && Array.isArray(catData.categories) && catData.categories.length > 0) {
        setCategories(catData.categories);
      }
      if (brandData.success) setBrands(brandData.brands || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchCategoriesAndBrands();
  }, [fetchCategoriesAndBrands]);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem("auth-token"));
    if (localStorage.getItem("auth-token")) {
      fetch(`${API_BASE_URL}/user/profile`, {
        headers: { "auth-token": localStorage.getItem("auth-token") },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success) {
            const name = data.user.name?.split(" ")[0] || "Account";
            setUserName(name);
            localStorage.setItem("user-name", data.user.name);
          }
        })
        .catch(() => {});
    }
  }, [path]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setCartDrawerOpen(false);
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (all_product?.length > 0) {
      setTrendingItems([...all_product].sort(() => Math.random() - 0.5).slice(0, 6));
    }
  }, [all_product]);

  const openSearch = () => {
    setSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 60);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
    setSuggestions([]);
  };

  const handleSearchInput = (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (!q.trim()) {
      setSuggestions([]);
      return;
    }
    const matched = all_product
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q.toLowerCase()) ||
          p.brand?.toLowerCase().includes(q.toLowerCase())
      )
      .slice(0, 6);
    setSuggestions(matched);
  };

  const handleSuggestionClick = (product) => {
    closeSearch();
    navigate(`/product/${product.id}`);
    window.scrollTo(0, 0);
  };

  const handleLogout = () => {
    localStorage.removeItem("auth-token");
    localStorage.removeItem("cartItems");
    localStorage.removeItem("cartSizes");
    localStorage.removeItem("user-name");
    window.location.replace("/");
  };

  const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen);
  const toggleMobileDropdown = (slug) =>
    setMobileOpenDropdown(mobileOpenDropdown === slug ? null : slug);
  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setMobileOpenDropdown(null);
  };

  const getBrandsForCategory = (catSlug) =>
    brands.filter((b) => b.parentCategory === catSlug);

  const getSizePrice = (p, size) => {
    if (!p) return 0;
    if (!size) return p.new_price || p.price || 0;
    const sData = Array.isArray(p.sizes)
      ? p.sizes.find((s) => s.size === size)
      : p.sizes?.[size];
    return sData?.price || p.new_price || p.price || 0;
  };

  const calculateCartTotal = () => {
    let total = 0;
    Object.entries(cartItems).forEach(([key, qty]) => {
      if (qty <= 0) return;
      const [id, size] = key.split("_");
      const p = all_product.find((x) => x.id === Number(id));
      if (p) {
        const sz = size === "null" ? null : size;
        total += getSizePrice(p, sz) * qty;
      }
    });
    return total;
  };

  const cartItemsArray = Object.entries(cartItems).filter(([_, q]) => q > 0);

  const handleDrawerCheckout = async () => {
    const token = localStorage.getItem("auth-token");
    if (!token) {
      setCartDrawerOpen(false);
      navigate("/login");
      return;
    }
    try {
      const items = cartItemsArray.map(([key, quantity]) => {
        const [id, sizeToken] = key.split("_");
        const size = sizeToken === "null" || sizeToken === "undefined" ? "" : sizeToken;
        return { id: Number(id), size, quantity };
      });
      const res = await fetch(`${API_BASE_URL}/validate-cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      setCartDrawerOpen(false);
      if (data.success && !data.allAvailable) {
        navigate("/cart");
        return;
      }
      navigate("/place-order");
    } catch (err) {
      console.error("Drawer checkout validation failed:", err);
      setCartDrawerOpen(false);
      navigate("/place-order");
    }
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  };
  const startCloseTimer = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setHoverDropdown(null), 260);
  };

  const displayItems = searchQuery.trim() ? suggestions : trendingItems;
  const panelLabel = searchQuery.trim() ? "Search Results" : "Trending Now";

  const getProductDisplayPrice = (p) => {
    if (p.new_price) return p.new_price;
    if (p.price) return p.price;
    if (Array.isArray(p.sizes) && p.sizes.length > 0) {
      const prices = p.sizes.map((s) => Number(s.price)).filter((pr) => pr > 0);
      if (prices.length > 0) return Math.min(...prices);
    } else if (p.sizes && typeof p.sizes === "object") {
      const prices = Object.values(p.sizes)
        .map((s) => Number(s?.price))
        .filter((pr) => pr > 0);
      if (prices.length > 0) return Math.min(...prices);
    }
    return 0;
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <>
      <header
        className={`navbar ${isScrolled ? "is-scrolled" : ""} ${
          searchOpen ? "search-active" : ""
        } ${mobileMenuOpen ? "mobile-menu-active" : ""}`}
      >
        <div className="navbar-inner">
          <button
            className="nav-toggle"
            onClick={toggleMobileMenu}
            aria-label="Toggle navigation menu"
          >
            <span />
            <span />
            <span />
          </button>

          <div className="nav-left desktop-only">
            <Link to="/" className="nav-logo" aria-label="GoodSoles PH Home">
              <img src={brandLogo} alt="GoodSoles PH" className="nav-logo-img" />
            </Link>
          </div>

          <div className="nav-brand-mobile mobile-only">
            <Link to="/" className="nav-logo" aria-label="GoodSoles PH Home" onClick={closeMobileMenu}>
              <img src={brandLogo} alt="GoodSoles PH" className="nav-logo-img" />
            </Link>
          </div>

          <nav
            className={`nav-center ${mobileMenuOpen ? "open" : ""} ${
              searchOpen ? "nav-center--hidden" : ""
            }`}
          >
            <ul className="nav-menu">
              <li className="nav-item">
                <NavLink to="/" className="nav-link" end onClick={closeMobileMenu}>
                  HOME
                </NavLink>
              </li>
              {categories.map((cat) => {
                const catBrands = getBrandsForCategory(cat.slug);
                const hasBrands = catBrands.length > 0;
                const isMobileOpen = mobileOpenDropdown === cat.slug;

                return (
                  <li
                    key={cat.slug}
                    className={`nav-item ${hasBrands ? "has-mega" : ""} ${
                      (hoverDropdown === cat.slug && window.innerWidth > 900) ||
                      mobileOpenDropdown === cat.slug
                        ? "open"
                        : ""
                    }`}
                    onMouseEnter={() => {
                      if (hasBrands && window.innerWidth > 900) {
                        clearCloseTimer();
                        setHoverDropdown(cat.slug);
                      }
                    }}
                    onMouseLeave={() => {
                      if (window.innerWidth > 900) startCloseTimer();
                    }}
                  >
                    <NavLink
                      to={`/${cat.slug}`}
                      className={({ isActive }) =>
                        `nav-link${isActive || activeProductCategory === String(cat.slug).toLowerCase() ? " active" : ""}`
                      }
                      onClick={() => {
                        if (!hasBrands) closeMobileMenu();
                      }}
                    >
                      {formatCategoryLabel(cat)}
                    </NavLink>
                    {hasBrands && (
                      <button
                        className="nav-dropdown-toggle"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleMobileDropdown(cat.slug);
                        }}
                        aria-label={`Toggle ${cat.name} brands`}
                      >
                        {isMobileOpen ? "▲" : "▼"}
                      </button>
                    )}
                    {hasBrands && (
                      <div className="mega-dropdown">
                        <div className="mega-row">
                          <div className="mega-col">
                            <h4>BRANDS</h4>
                            <ul>
                              {catBrands.map((b) => (
                                <li key={b.slug}>
                                  <Link to={`/${b.slug}`} onClick={closeMobileMenu}>
                                    {b.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="nav-right">
            <button
              className="nav-icon-btn"
              onClick={openSearch}
              aria-label="Search products"
              title="Search"
            >
              <SearchIcon />
            </button>

            <button
              className="nav-icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <MoonIcon /> : <SunIcon />}
            </button>

            {isLoggedIn ? (
              <div className="user-menu" ref={userDropdownRef}>
                <button
                  className="nav-login-btn"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                >
                  {userName ? userName.toUpperCase() : "ACCOUNT"}
                  <span className="nav-caret">▾</span>
                </button>
                {userDropdownOpen && (
                  <div className="user-dropdown">
                    <div className="user-dropdown-header">
                      <span className="user-dropdown-name">{userName || "Member"}</span>
                    </div>
                    <Link to="/profile" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>MY PROFILE</Link>
                    <Link to="/orderhistory" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>MY ORDERS</Link>
                    <Link to="/my-vouchers" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>MY VOUCHERS</Link>
                    <Link to="/favorites" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>FAVORITES</Link>
                    <Link to="/my-reviews" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>MY REVIEWS</Link>
                    <Link to="/settings" className="user-dropdown-item" onClick={() => setUserDropdownOpen(false)}>ACCOUNT SETTINGS</Link>
                    <div className="user-dropdown-divider" />
                    <button className="user-dropdown-item logout" onClick={handleLogout}>LOGOUT</button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="nav-login-btn">
                LOGIN
              </Link>
            )}

            <div
              className="nav-cart-wrapper"
              role="button"
              tabIndex={0}
              aria-label={`Open bag, ${getTotalCartItems()} items`}
              onClick={() => {
                if (!localStorage.getItem("auth-token")) {
                  navigate("/login");
                } else {
                  setCartDrawerOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (!localStorage.getItem("auth-token")) {
                    navigate("/login");
                  } else {
                    setCartDrawerOpen(true);
                  }
                }
              }}
            >
              <span className="nav-cart-icon" aria-hidden="true">
                <CartIcon />
              </span>
              {getTotalCartItems() > 0 && (
                <span className="nav-cart-count">{getTotalCartItems()}</span>
              )}
            </div>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="nav-mobile-backdrop" onClick={closeMobileMenu} />
      )}

      <div className={`search-vault-overlay ${searchOpen ? "active" : ""}`}>
        <div className="vault-container">
          <div className="vault-header">
            <div className="vault-input-box">
              <span className="vault-icon">
                <SearchIcon />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="SEARCH THE VAULT..."
                value={searchQuery}
                onChange={handleSearchInput}
                autoComplete="off"
              />
              <button className="vault-close-btn" onClick={closeSearch}>
                CLOSE
              </button>
            </div>
          </div>
          <div className="vault-content">
            <div className="vault-main">
              <h3 className="vault-label">{panelLabel}</h3>
              <div className="vault-results-grid">
                {displayItems.map((p) => {
                  const price = getProductDisplayPrice(p);
                  return (
                    <div
                      key={p.id}
                      className="vault-item-card"
                      onClick={() => handleSuggestionClick(p)}
                    >
                      <div className="vault-item-img">
                        <img src={p.image} alt={p.name} />
                      </div>
                      <div className="vault-item-info">
                        <p className="vault-item-name">{p.name}</p>
                        <p className="vault-item-price">
                          {price > 0 ? `₱${Number(price).toLocaleString()}` : "Price TBD"}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {displayItems.length === 0 && searchQuery && (
                  <div className="vault-no-results">
                    No products found for "{searchQuery}"
                  </div>
                )}
              </div>
            </div>
            {!searchQuery && (
              <div className="vault-sidebar">
                <div className="vault-sidebar-group">
                  <h4>TOP BRANDS</h4>
                  <div className="vault-sidebar-links">
                    {brands.slice(0, 10).map((b) => (
                      <Link key={b.slug} to={`/${b.slug}`} onClick={closeSearch}>
                        {b.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="vault-sidebar-group">
                  <h4>CATEGORIES</h4>
                  <div className="vault-sidebar-links">
                    {categories.map((c) => (
                      <Link key={c.slug} to={`/${c.slug}`} onClick={closeSearch}>
                        {formatCategoryLabel(c)}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className={`cart-drawer-overlay ${cartDrawerOpen ? "open" : ""}`}
        onClick={() => setCartDrawerOpen(false)}
      />
      <div className={`cart-drawer ${cartDrawerOpen ? "open" : ""}`}>
        <div className="cart-drawer-header">
          <h3>BAG ({getTotalCartItems()})</h3>
          <button
            className="close-drawer"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close bag"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="cart-drawer-content">
          {cartItemsArray.length > 0 && (
            <div className="drawer-shipping-promo">
              <p>COMPLIMENTARY SHIPPING TO METRO MANILA · Rates vary by region at checkout</p>
            </div>
          )}
          {cartItemsArray.length > 0 ? (
            <div className="drawer-items">
              {cartItemsArray.map(([key, qty]) => {
                const [id, size] = key.split("_");
                const p = all_product.find((x) => x.id === Number(id));
                if (!p) return null;
                const sz = size === "null" ? "" : size;
                return (
                  <div key={key} className="drawer-item">
                    <img src={p.image} alt={p.name} />
                    <div className="drawer-item-info">
                      <h4>{p.name}</h4>
                      {sz && <p className="drawer-item-size">Size: {sz}</p>}
                      <div className="drawer-item-controls">
                        <button onClick={() => removeFromCart(key)}>-</button>
                        <span>{qty}</span>
                        <button
                          onClick={() => {
                            const availableStock = getAvailableStock(p, sz);
                            if (availableStock <= 0) {
                              showToast("error", "Out of stock.");
                              return;
                            }
                            if (qty >= availableStock) {
                              showToast("error", "Max stock reached.");
                              return;
                            }
                            addToCart(p.id, sz || null);
                          }}
                        >
                          +
                        </button>
                        <span className="price">
                          ₱{(getSizePrice(p, sz) * qty).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="drawer-empty">
              <p>Your bag is empty</p>
              <button
                className="drawer-shop-btn"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate("/shoes");
                }}
              >
                SHOP NOW
              </button>
            </div>
          )}
        </div>
        {cartItemsArray.length > 0 && (
          <div className="cart-drawer-footer">
            <div className="drawer-total">
              <span>Total</span>
              <span>₱{calculateCartTotal().toLocaleString()}</span>
            </div>
            <div className="drawer-footer-actions">
              <button className="drawer-checkout-btn" onClick={handleDrawerCheckout}>
                CHECKOUT
              </button>
              <button
                className="drawer-view-cart-btn"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate("/cart");
                }}
              >
                VIEW FULL BAG
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Navbar;
