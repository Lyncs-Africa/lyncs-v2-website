"use client";

import React, { useEffect } from "react";
import classNames from "classnames";
import { useDettyStore } from "../../store/dettyDecember";
import DettyEventDetailModal from "./DettyEventDetailModal";
import DettyCheckoutDrawer from "./DettyCheckoutDrawer";

/**
 * Exact mirror of CarPageView's SlideUpModal (.main-overlay + .slideUp 750px right-side drawer)
 * so Detty December event details and route checkout match lyncs-v2-website's modal system identically.
 */
export default function DettySlideUpModal({ onSuccessViewTrips }: { onSuccessViewTrips?: () => void }) {
  const { slideUpOpen, activeModal, closeSlideUp } = useDettyStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && slideUpOpen) {
        closeSlideUp();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slideUpOpen, closeSlideUp]);

  useEffect(() => {
    if (slideUpOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [slideUpOpen]);

  return (
    <div className="relative z-[80]">
      <div
        onClick={closeSlideUp}
        className={`main-overlay ${slideUpOpen ? "block" : "hidden"}`}
      />

      <div
        style={{ overscrollBehavior: "contain" }}
        className={classNames(
          "slideUp no-scrollbar bg-white dark:bg-slate-900 border-l border-transparent dark:border-white/10 max-h-full rounded-t-lg md:rounded-r-none md:rounded-tl-[24px] md:rounded-bl-[24px] block transition duration-300 ease-in-out overflow-hidden overscroll-contain",
          {
            "h-full": true,
            "translate-y-0 md:translate-x-0": slideUpOpen,
            "translate-y-[1000px] md:translate-y-0 md:translate-x-[750px]": !slideUpOpen,
          }
        )}
      >
        {activeModal === "event-detail" && <DettyEventDetailModal />}
        {activeModal === "checkout" && (
          <DettyCheckoutDrawer onDone={onSuccessViewTrips} />
        )}
      </div>
    </div>
  );
}
