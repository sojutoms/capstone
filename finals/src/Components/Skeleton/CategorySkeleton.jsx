import React from "react";
import "./CategorySkeleton.css";

const CategorySkeleton = () => {
  return (
    <div className="category-skeleton-item" aria-hidden="true">
      <div className="skeleton-image-wrapper">
        <div className="skeleton-shimmer" />
      </div>
      <div className="skeleton-info">
        <div className="skeleton-line skeleton-brand" />
        <div className="skeleton-line skeleton-title" />
        <div className="skeleton-meta-row">
          <div className="skeleton-line skeleton-price" />
          <div className="skeleton-line skeleton-spec" />
        </div>
      </div>
    </div>
  );
};

export default CategorySkeleton;
