import React from "react";
const BrandLogo = ({ compact = false, light = false }) => (
  <span className={"brand-lockup" + (light ? " brand-lockup--light" : "") + (compact ? " brand-lockup--compact" : "")}>
    <svg className="brand-mark" viewBox="0 0 52 52" role="img" aria-label="ShopXpress">
      <defs><linearGradient id="shopxpress-mark" x1="5" y1="4" x2="46" y2="48" gradientUnits="userSpaceOnUse"><stop stopColor="#FFB547" /><stop offset="1" stopColor="#FF5A36" /></linearGradient></defs>
      <path d="M11 16.5h30l-2.7 25H13.7L11 16.5Z" fill="url(#shopxpress-mark)" />
      <path d="M18 18v-3.2a8 8 0 0 1 16 0V18" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      <path d="m20 29 5 5 9-11" fill="none" stroke="#241A16" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m8 11 2.5 2.5M44 8l-2 3M45 29l3 1" stroke="#FFB547" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
    {!compact && <span className="brand-wordmark">Shop<span>Xpress</span></span>}
  </span>
);
export default BrandLogo;
