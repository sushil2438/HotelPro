import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Native <dialog> modal wrapper following modern HTML Dialog semantics.
 * Uses showModal() and avoids redundant role="dialog" or aria-modal attributes.
 */
export default function ModalDialog({
  open,
  onClose,
  title,
  children,
  footer,
  lightDismiss = true,
}) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current?.();
    };

    const handleCancel = (e) => {
      e.preventDefault();
      onCloseRef.current?.();
    };

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e) => {
      if (!lightDismiss || supportsClosedBy) return;
      pressedOutside = isOutside(e);
    };

    const onPointerUp = (e) => {
      if (!lightDismiss || supportsClosedBy) return;
      if (pressedOutside && isOutside(e)) {
        onCloseRef.current?.();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      }
    };
  }, [lightDismiss]);

  return (
    <dialog
      ref={dialogRef}
      className="hp-dialog"
      aria-labelledby={titleId}
      closedby={lightDismiss ? 'any' : 'closerequest'}
    >
      <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom">
        <h1 id={titleId} className="h4 mb-0 fw-bold">
          {title}
        </h1>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center justify-content-center"
          style={{ minWidth: 38, minHeight: 38 }}
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="p-4">{children}</div>
      {footer && (
        <div className="px-4 py-3 border-top bg-light d-flex justify-content-end gap-2 flex-wrap">
          {footer}
        </div>
      )}
    </dialog>
  );
}
