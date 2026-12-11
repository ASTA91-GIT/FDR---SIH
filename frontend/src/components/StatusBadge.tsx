import React from 'react';

interface StatusBadgeProps {
  label: string;
  variant?:
    | 'success'
    | 'bank'
    | 'warning'
    | 'error'
    | 'primary'
    | 'secondary'
    | 'neutral';
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<StatusBadgeProps['variant']>, string> = {
  success:
    'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container',
  bank: 'border border-success text-success',
  warning:
    'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container',
  error:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
  primary:
    'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
  secondary:
    'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container',
  neutral:
    'bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline dark:border-dark-outline',
};

export function inferVerificationVariant(status: string): NonNullable<StatusBadgeProps['variant']> {
  const s = (status || '').toUpperCase();
  if (s === 'BANK_CONFIRMED' || s === 'BANK CONFIRMED') return 'bank';
  if (s === 'OFFICER_REVIEWED' || s === 'OFFICER REVIEWED' || s === 'APPROVED' || s === 'RESOLVED') {
    return 'success';
  }
  if (s === 'INSTITUTION_CONFIRMED' || s === 'INSTITUTION CONFIRMED') return 'primary';
  if (s === 'MACHINE_EXTRACTED' || s === 'MACHINE EXTRACTED') return 'secondary';
  if (
    s === 'DISCREPANCY_FLAGGED' ||
    s === 'DISCREPANCY FLAGGED' ||
    s === 'DISCREPANCY' ||
    s === 'CRITICAL' ||
    s === 'REJECTED' ||
    s === 'OVERDUE'
  ) {
    return 'error';
  }
  if (
    s === 'REQUIRES_VERIFICATION' ||
    s === 'REQUIRES VERIFICATION' ||
    s === 'DISAGREEMENT' ||
    s === 'MEDIUM' ||
    s === 'HIGH' ||
    s === 'CLARIFICATION_REQUESTED' ||
    s === 'CLARIFICATION_SENT' ||
    s === 'PENDING_INSTITUTION'
  ) {
    return 'warning';
  }
  return 'neutral';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant,
  className = '',
}) => {
  const resolved = variant || inferVerificationVariant(label);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-label-sm whitespace-nowrap ${VARIANT_CLASSES[resolved]} ${className}`}
    >
      {label}
    </span>
  );
};
