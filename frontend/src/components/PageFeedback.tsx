import React from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

/** Inline recoverable error alert matching the Stitch surface system. */
export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded border border-error/40 bg-error-container text-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container text-body-sm"
  >
    <div className="flex items-center gap-gutter-sm">
      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-current/30 text-label-sm hover:opacity-80"
      >
        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Retry</span>
      </button>
    )}
  </div>
);

interface TableSkeletonRowsProps {
  columns: number;
  rows?: number;
}

/** Animated table skeleton rows used exclusively during active data loading. */
export const TableSkeletonRows: React.FC<TableSkeletonRowsProps> = ({ columns, rows = 4 }) => (
  <>
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <tr key={rowIdx} data-testid="table-loading-skeleton">
        {Array.from({ length: columns }).map((__, colIdx) => (
          <td key={colIdx} className="px-gutter-md py-3">
            <div className="h-3.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high skeleton animate-pulse" />
          </td>
        ))}
      </tr>
    ))}
  </>
);
