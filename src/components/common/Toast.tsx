import React, { useEffect, useRef } from 'react';
import { cx } from '../../ui/components';

const topLayer = typeof HTMLElement.prototype.showPopover === 'function';

export const Toast: React.FC<{ message: string; visible: boolean }> = ({ message, visible }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const toast = ref.current!;
    if (!topLayer) return;
    // Re-entering the top layer puts the toast above a modal dialog that reopened after a save.
    if (visible && toast.matches(':popover-open')) toast.hidePopover();
    if (!toast.matches(':popover-open')) toast.showPopover();
  }, [visible, message]);

  return (
    <div
      ref={ref}
      id="toast"
      popover={topLayer ? 'manual' : undefined}
      className={cx(
        'fixed inset-auto bottom-[calc(var(--campus-dock-offset)+1rem)] left-1/2 z-100 m-0 max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-visible rounded-xl bg-popover px-4 py-3 text-sm text-popover-foreground ring-1 ring-foreground/10 transition duration-100',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
      )}
      role="status"
    >
      {message}
    </div>
  );
};
