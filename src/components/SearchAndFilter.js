import React, { useState, useEffect } from "react";
import { Drawer, Slider } from "@mui/material";
import { FiSearch, FiSliders, FiX } from "react-icons/fi";
import axios from "axios";
import { API_URL } from "../config/env";

const DEFAULT_FILTERS = {
  category: "",
  minPrice: 0,
  maxPrice: 10000,
  inStock: "",
};

const SearchAndFilter = ({
  searchQuery,
  filters,
  sortBy,
  onSearch,
  onFilterChange,
  onSortChange,
  onClearAll,
  isDesktopSidebarOpen,
  onToggleFilters,
  mobileDrawerOpen,
  onCloseMobileDrawer,
  children,
}) => {
  const [draftQuery, setDraftQuery] = useState(searchQuery || "");
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    setDraftQuery(searchQuery || "");
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    const fetchCategories = async () => {
      try {
        const response = await axios.get(`${API_URL}/products/categories`);
        if (active) {
          setCategories(Array.isArray(response.data?.categories) ? response.data.categories : []);
        }
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };
    fetchCategories();
    return () => {
      active = false;
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    onSearch(draftQuery.trim());
  };

  const handleClearSearch = () => {
    setDraftQuery("");
    onSearch("");
  };

  const handleCategorySelect = (cat) => {
    onFilterChange({ ...filters, category: cat });
  };

  const activeFiltersCount = [
    filters.category,
    filters.minPrice > 0 || filters.maxPrice < 10000,
    filters.inStock,
  ].filter(Boolean).length;

  const hasAnyActiveControl = Boolean(searchQuery || activeFiltersCount > 0 || sortBy);

  const filterBody = (
    <div className="shop-filter-controls">
      <div className="shop-filter-group">
        <label htmlFor="filter-category" className="shop-filter-group__title">
          Category
        </label>
        <select
          id="filter-category"
          className="shop-filter-select"
          value={filters.category}
          onChange={(e) => handleCategorySelect(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="shop-filter-group">
        <div className="shop-filter-group__title">
          <span>Price Range</span>
          <span className="shop-filter-group__value">
            ₹{filters.minPrice} – ₹{filters.maxPrice}
          </span>
        </div>
        <Slider
          aria-label="Price range"
          value={[filters.minPrice, filters.maxPrice]}
          onChange={(_e, newValue) =>
            onFilterChange({
              ...filters,
              minPrice: newValue[0],
              maxPrice: newValue[1],
            })
          }
          valueLabelDisplay="auto"
          min={0}
          max={10000}
          step={100}
          sx={{
            color: "#ff633e",
            "& .MuiSlider-thumb": {
              backgroundColor: "#211d1b",
              "&:hover, &.Mui-focusVisible": {
                boxShadow: "0 0 0 8px rgba(255, 99, 62, 0.16)",
              },
            },
          }}
        />
      </div>

      <div className="shop-filter-group">
        <div className="shop-filter-group__title">Availability</div>
        <div className="shop-stock-options" role="group" aria-label="Availability filter">
          {[
            { value: "", label: "All" },
            { value: "true", label: "In Stock" },
            { value: "false", label: "Sold Out" },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              className={`shop-stock-btn ${filters.inStock === option.value ? "is-active" : ""}`}
              onClick={() => onFilterChange({ ...filters, inStock: option.value })}
              aria-pressed={filters.inStock === option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="shop-filter-reset-btn"
        onClick={() => {
          onClearAll();
          if (onCloseMobileDrawer) onCloseMobileDrawer();
        }}
      >
        Clear All Filters
      </button>
    </div>
  );

  return (
    <>
      <div className="shop-discovery">
        {/* Search, Sort & Filter Bar */}
        <div className="shop-toolbar">
          <form className="shop-search-form" onSubmit={handleSearchSubmit} role="search">
            <div className="shop-search-input-wrap">
              <FiSearch className="shop-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="shop-search-input"
                placeholder="Search products by name or description..."
                aria-label="Search products"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
              />
              {draftQuery && (
                <button
                  type="button"
                  className="shop-search-clear"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                >
                  <FiX size={14} />
                </button>
              )}
            </div>
            <button type="submit" className="shop-search-submit">
              Search
            </button>
          </form>

          <div className="shop-toolbar-controls">
            <div className="shop-sort-wrap">
              <label htmlFor="shop-sort-select" className="shop-sort-label">
                Sort
              </label>
              <select
                id="shop-sort-select"
                className="shop-sort-select"
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
              >
                <option value="">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
                <option value="name_desc">Name: Z to A</option>
                <option value="newest">Newest First</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>

            <button
              type="button"
              className={`shop-filter-toggle ${isDesktopSidebarOpen || mobileDrawerOpen ? "is-active" : ""}`}
              onClick={onToggleFilters}
              aria-expanded={isDesktopSidebarOpen || mobileDrawerOpen}
            >
              <FiSliders aria-hidden="true" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="shop-filter-badge">{activeFiltersCount}</span>
              )}
            </button>
          </div>
        </div>

        {/* Category Navigation Chips (only rendered when backend returns real categories) */}
        {categories.length > 0 && (
          <div className="shop-categories" role="navigation" aria-label="Product categories">
            <button
              type="button"
              className={`shop-category-chip ${filters.category === "" ? "is-active" : ""}`}
              onClick={() => handleCategorySelect("")}
              aria-pressed={filters.category === ""}
            >
              All products
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`shop-category-chip ${filters.category === cat ? "is-active" : ""}`}
                onClick={() => handleCategorySelect(cat)}
                aria-pressed={filters.category === cat}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Active Filters Summary */}
        {hasAnyActiveControl && (
          <div className="shop-active-filters" aria-live="polite">
            <span className="shop-active-filters__label">Active:</span>
            {searchQuery && (
              <button
                type="button"
                className="shop-active-pill"
                onClick={handleClearSearch}
                aria-label={`Remove search filter ${searchQuery}`}
              >
                Search: &ldquo;{searchQuery}&rdquo; <FiX size={12} />
              </button>
            )}
            {filters.category && (
              <button
                type="button"
                className="shop-active-pill"
                onClick={() => handleCategorySelect("")}
                aria-label={`Remove category filter ${filters.category}`}
              >
                {filters.category} <FiX size={12} />
              </button>
            )}
            {(filters.minPrice > 0 || filters.maxPrice < 10000) && (
              <button
                type="button"
                className="shop-active-pill"
                onClick={() =>
                  onFilterChange({
                    ...filters,
                    minPrice: DEFAULT_FILTERS.minPrice,
                    maxPrice: DEFAULT_FILTERS.maxPrice,
                  })
                }
                aria-label="Remove price filter"
              >
                ₹{filters.minPrice} – ₹{filters.maxPrice} <FiX size={12} />
              </button>
            )}
            {filters.inStock && (
              <button
                type="button"
                className="shop-active-pill"
                onClick={() => onFilterChange({ ...filters, inStock: "" })}
                aria-label="Remove availability filter"
              >
                {filters.inStock === "true" ? "In Stock" : "Sold Out"} <FiX size={12} />
              </button>
            )}
            {sortBy && (
              <button
                type="button"
                className="shop-active-pill"
                onClick={() => onSortChange("")}
                aria-label="Reset sorting"
              >
                Sort: {sortBy.replace("_", " ")} <FiX size={12} />
              </button>
            )}
            <button type="button" className="shop-clear-link" onClick={onClearAll}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Desktop Sidebar + Product Grid Workspace */}
      <div className={`shop-workspace ${isDesktopSidebarOpen ? "has-sidebar" : ""}`}>
        {isDesktopSidebarOpen && (
          <aside className="shop-filter-panel" aria-label="Product filters">
            <div className="shop-filter-panel__head">
              <h2>Filters</h2>
              <button
                type="button"
                className="shop-filter-close"
                onClick={onToggleFilters}
                aria-label="Hide filters"
              >
                <FiX size={16} />
              </button>
            </div>
            {filterBody}
          </aside>
        )}
        <div className="shop-results">{children}</div>
      </div>

      {/* Mobile Filter Drawer */}
      <Drawer
        anchor="right"
        open={mobileDrawerOpen}
        onClose={onCloseMobileDrawer}
        PaperProps={{ sx: { backgroundColor: "#fffdfa" } }}
      >
        <div className="shop-drawer-content" role="dialog" aria-label="Filter products">
          <div className="shop-filter-panel__head">
            <h2>Filter products</h2>
            <button
              type="button"
              className="shop-filter-close"
              onClick={onCloseMobileDrawer}
              aria-label="Close filters"
            >
              <FiX size={16} />
            </button>
          </div>
          {filterBody}
        </div>
      </Drawer>
    </>
  );
};

export default SearchAndFilter;
