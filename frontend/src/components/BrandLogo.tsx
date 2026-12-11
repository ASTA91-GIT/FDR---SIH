import React from 'react';

interface BrandLogoProps {
  className?: string;
  size?: number;
}

/**
 * FDR360 geometric custody emblem:
 * Deep Violet chamfered vault plate, 360-degree Gold oversight sweep,
 * Regulatory Coral beacon dot, and precision ledger shield core.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '', size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect x="1" y="1" width="30" height="30" rx="7" fill="#330072" />
    <rect
      x="1.75"
      y="1.75"
      width="28.5"
      height="28.5"
      rx="6.25"
      stroke="#8C0DCE"
      strokeOpacity="0.65"
      strokeWidth="1.5"
    />
    {/* 360-degree oversight arc */}
    <path
      d="M23.2 21.6A9.4 9.4 0 1 1 18.6 6.95"
      stroke="#F3B33E"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Discrepancy / alert beacon */}
    <circle cx="22.8" cy="9.2" r="2.1" fill="#EC5F0A" />
    {/* Ledger custody core */}
    <path
      d="M12.2 12.2H19.6M12.2 16H17.2"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M12.2 12.2V20.2M15.4 19.6L17.4 21.4L21.2 16.8"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
