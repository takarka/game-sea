import { useLayoutEffect, useRef, type ReactNode } from 'react';
import './dialogs.css';

/**
 * Modal paper sheet on a native <dialog>. `className` adds a variant:
 * `dlg-bare` drops the sheet's own paper so a dialog can draw its panel and let a portrait overlap it.
 */
export function GameDialog({ titleId, onDismiss, className, children }: {
  titleId: string;
  onDismiss: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={className ? `mission-dialog ${className}` : 'mission-dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="mission-sheet">{children}</div>
    </dialog>
  );
}
