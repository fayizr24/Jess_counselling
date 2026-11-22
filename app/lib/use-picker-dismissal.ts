"use client";

import {useEffect, type MouseEvent, type RefObject} from "react";

const compactBookingLayout = "(max-width: 900px)";

export function usePickerDismissal(root: RefObject<HTMLElement | null>, open: boolean, dismiss: () => void) {
  useEffect(() => {
    if (!open) return;

    const capture = window.matchMedia(compactBookingLayout).matches;
    const outside = (event: Event) => {
      const picker = root.current;
      if (picker && !event.composedPath().includes(picker)) dismiss();
    };

    // Capture touches before any form or navigation handler can stop propagation.
    document.addEventListener("pointerdown", outside, capture);
    if (capture) document.addEventListener("click", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, capture);
      if (capture) document.removeEventListener("click", outside, true);
    };
  }, [root, open, dismiss]);
}

export function preventPickerLabelActivation(event: MouseEvent<HTMLLabelElement>) {
  if (!window.matchMedia(compactBookingLayout).matches) return;
  const target = event.target;
  if (target instanceof Element && !target.closest(".date-wrap, .custom-time-picker, a, button, input, select")) {
    // An outside tap on the label must not synthesize a click on its picker.
    event.preventDefault();
  }
}
