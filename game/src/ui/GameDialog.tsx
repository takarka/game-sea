import { useLayoutEffect, useRef, type ReactNode } from 'react';

export function GameDialog({ titleId, onDismiss, children }: { titleId: string; onDismiss: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="mission-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="mission-sheet">{children}</div>
    </dialog>
  );
}
