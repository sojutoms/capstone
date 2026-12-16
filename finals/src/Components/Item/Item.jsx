import React, { useContext, useState } from "react";
import PropTypes from "prop-types";
import "./Item.css";
import { Link, useNavigate } from "react-router-dom";
import { getDisplayPrice } from "../../utils/price";
import { formatBrandLabel, getProductInventory } from "../../utils/productMeta";
import { ShopContext } from "../../Context/ShopContext";
import { showToast } from "../../utils/toast";

const formatPriceNumber = (num) => {
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(num);
};

const Item = (props) => {
  const { addToCart } = useContext(ShopContext) || {};
  const lowest = getDisplayPrice(props);
  const formattedLowest = formatPriceNumber(lowest);

  const [isHovered, setIsHovered] = useState(false);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [addingSize, setAddingSize] = useState(null);
  const navigate = useNavigate();

  const inventory = getProductInventory(props);
  const brandLabel = formatBrandLabel(props.brand, props.category);

  const handleMouseLeave = () => {
    setIsHovered(false);
    setSizePickerOpen(false);
  };

  const handleQuickAddTrigger = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inventory.isSoldOut) return;

    if (inventory.hasSizedVariants && inventory.inStockSizes.length > 0) {
      setSizePickerOpen(true);
      return;
    }

    if (!localStorage.getItem("auth-token")) {
      navigate("/login");
      return;
    }

    if (typeof addToCart === "function") {
      setAddingSize("one");
      const res = await addToCart(props.id, null);
      setAddingSize(null);
      if (res?.success) {
        showToast("success", `Added ${props.name} to your bag.`);
      }
    }
  };

  const handlePickSize = async (e, size) => {
    e.preventDefault();
    e.stopPropagation();

    if (!localStorage.getItem("auth-token")) {
      window.scrollTo(0, 0);
      navigate(`/product/${props.id}`, { state: { initialSize: size } });
      return;
    }

    if (typeof addToCart === "function") {
      setAddingSize(size);
      const res = await addToCart(props.id, size);
      setAddingSize(null);
      if (res?.success) {
        showToast("success", `Added ${props.name} (Size ${size}) to your bag.`);
        setSizePickerOpen(false);
      }
    }
  };

  const activeImage =
    isHovered && props.subImages && props.subImages.length > 0
      ? props.subImages[0]
      : props.image;

  return (
    <article
      className={`item ${isHovered ? "is-hovered" : ""} ${
        inventory.isSoldOut ? "is-sold-out" : ""
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      <Link
        to={`/product/${props.id}`}
        className="item-link"
        onClick={() => window.scrollTo(0, 0)}
      >
        <div className="item-image-wrapper">
          {inventory.badge && (
            <span className={`item-badge item-badge--${inventory.badge.type}`}>
              {inventory.badge.label}
            </span>
          )}

          <img
            src={activeImage}
            alt={props.name || "Product photo"}
            className={`item-image ${
              isHovered && props.subImages?.length > 0 ? "item-image--alt" : ""
            }`}
            loading="lazy"
          />

          {!inventory.isSoldOut && !sizePickerOpen && (
            <div className="item-quick-add-bar">
              <button
                type="button"
                className="item-quick-add-btn"
                onClick={handleQuickAddTrigger}
                disabled={addingSize === "one"}
              >
                {addingSize === "one"
                  ? "ADDING..."
                  : inventory.hasSizedVariants && inventory.inStockSizes.length > 0
                  ? "QUICK ADD · PICK SIZE"
                  : "QUICK ADD"}
              </button>
            </div>
          )}

          {sizePickerOpen && inventory.inStockSizes.length > 0 && (
            <div
              className="item-size-picker"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <div className="item-size-picker-head">
                <span className="size-overlay-title">SELECT SIZE</span>
                <button
                  type="button"
                  className="item-size-close"
                  aria-label="Close size picker"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSizePickerOpen(false);
                  }}
                >
                  ×
                </button>
              </div>
              <div className="size-list-mini">
                {inventory.inStockSizes.slice(0, 8).map((s) => (
                  <button
                    type="button"
                    key={s.size}
                    className="mini-size-item"
                    disabled={addingSize === s.size}
                    onClick={(e) => handlePickSize(e, s.size)}
                  >
                    {addingSize === s.size ? "…" : s.size}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="item-info">
          <div className="item-info-top">
            <span className="item-brand">{brandLabel}</span>
            <h3 className="item-name">{props.name}</h3>
          </div>
          <div className="item-meta-row">
            <div className="item-price-new">
              {formattedLowest ? (
                formattedLowest
              ) : (
                <span className="price-unavailable">Price TBD</span>
              )}
            </div>
            {inventory.specHint && (
              <span className="item-spec-hint">{inventory.specHint}</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
};

Item.propTypes = {
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  name: PropTypes.string,
  image: PropTypes.string,
  brand: PropTypes.string,
  category: PropTypes.string,
  stock: PropTypes.number,
  available: PropTypes.bool,
  sizes: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  new_price: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.object]),
  price: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.object]),
  isNew: PropTypes.bool,
  isJustIn: PropTypes.bool,
  isTopSellerInBrand: PropTypes.bool,
};

Item.defaultProps = {
  name: "",
  image: "",
  brand: "",
  category: "",
  stock: undefined,
  available: true,
  sizes: {},
  new_price: undefined,
  price: undefined,
  isNew: false,
  isJustIn: false,
  isTopSellerInBrand: false,
};

export default Item;
