import React from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-10/50 flex items-center justify-center p-gutter-lg"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md max-w-md w-full p-gutter-xl flex flex-col gap-gutter-md shadow-lg">
        <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          {title}
        </h3>
        <div className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {description}
        </div>
        <div className="flex justify-end gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-gutter-lg py-gutter-sm rounded text-label-md hover:opacity-90 disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-error text-light-on-primary'
                : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
