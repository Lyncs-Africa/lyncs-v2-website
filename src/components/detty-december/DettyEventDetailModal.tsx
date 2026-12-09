"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IoIosCloseCircleOutline } from "react-icons/io";
import {
  FaBus,
  FaClock,
  FaExclamationTriangle,
  FaImage,
  FaMapMarkerAlt,
  FaUsers,
} from "react-icons/fa";
import { toast } from "react-toastify";
import { Button } from "../ui/HeroUI.jsx";
import { useDettyStore } from "../../store/dettyDecember";
import {
  fetchEventCategories,
  fetchPublishedEventById,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  isEventDateCutoffPassed,
} from "../../lib/api/dettyDecember";

/**
 * Exact mirror of SingleEventView.jsx on /events, rendered inside DettySlideUpModal
 * with lyncs-v2-website colors, borders, dark mode, and HeroUI buttons.
 */
export default function DettyEventDetailModal() {
  const {
    token,
    selectedEvent,
    selectedEventDate,
    selectedHubSlot,
    addToCart,
    openCart,
    openDirectCheckout,
    closeSlideUp,
  } = useDettyStore();

  const { data: fullEventRes, isLoading } = useQuery({
    queryKey: ["detty-public-event", selectedEvent?.id],
    queryFn: () => fetchPublishedEventById(selectedEvent.id, token),
    enabled: Boolean(selectedEvent?.id),
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ["detty-public-categories"],
    queryFn: () => fetchEventCategories(),
  });

  const event = fullEventRes?.data ?? selectedEvent;

  const eventCategoryNames = useMemo(() => {
    if (!event) return [];
    if (Array.isArray(event.categories) && event.categories.length > 0) {
      return event.categories
        .map((c: any) => (typeof c === "string" ? c : c?.name))
        .filter(Boolean);
    }
    const allCats = Array.isArray(categoriesRes?.data?.rows)
      ? categoriesRes.data.rows
      : Array.isArray(categoriesRes?.data)
        ? categoriesRes.data
        : [];
    const ids = Array.isArray(event.categoryIds) ? event.categoryIds.map(String) : [];
    if (ids.length === 0 || allCats.length === 0) return [];
    return allCats
      .filter((c: any) => ids.includes(String(c.id)))
      .map((c: any) => c.name)
      .filter(Boolean);
  }, [event, categoriesRes]);

  const dates: any[] = useMemo(
    () => (event?.dates ?? []).filter((d: any) => d.status !== "cancelled"),
    [event]
  );

  const [selectedDateId, setSelectedDateId] = useState<string | number | null>(
    selectedEventDate?.id ?? dates[0]?.id ?? null
  );
  const [selectedHubSlotId, setSelectedHubSlotId] = useState<string | number | null>(
    selectedHubSlot?.id ?? null
  );
  const [imageFailed, setImageFailed] = useState(false);
  const [rideAsGroup, setRideAsGroup] = useState(false);
  const [groupSize, setGroupSize] = useState<4 | 6>(4);

  useEffect(() => {
    setImageFailed(false);
  }, [event?.imageUrl]);

  useEffect(() => {
    if (selectedEventDate?.id) {
      setSelectedDateId(selectedEventDate.id);
    } else if (!selectedDateId && dates.length > 0) {
      setSelectedDateId(dates[0].id);
    }
  }, [dates, selectedEventDate, selectedDateId]);

  const activeDate =
    dates.find((d) => String(d.id) === String(selectedDateId)) ?? dates[0] ?? null;

  const activeHubSlots: any[] = useMemo(
    () => (activeDate?.hubSlots ?? []).filter((h: any) => h.flag !== "cancelled"),
    [activeDate]
  );

  useEffect(() => {
    if (
      activeHubSlots.length > 0 &&
      !activeHubSlots.some((h) => String(h.id) === String(selectedHubSlotId))
    ) {
      setSelectedHubSlotId(
        selectedHubSlot && activeHubSlots.some((h) => String(h.id) === String(selectedHubSlot.id))
          ? selectedHubSlot.id
          : activeHubSlots[0].id
      );
    }
  }, [activeHubSlots, selectedHubSlot, selectedHubSlotId]);

  const activeHubSlot =
    activeHubSlots.find((h) => String(h.id) === String(selectedHubSlotId)) ??
    activeHubSlots[0] ??
    null;

  const cutoffPassed = isEventDateCutoffPassed(activeDate);

  if (!event) return null;

  const buildCartItem = () => {
    if (!event || !activeDate || !activeHubSlot) return null;
    return {
      eventId: event.id,
      eventName: event.name,
      eventDateId: activeDate.id,
      startsAt: activeDate.startsAt,
      cutoffAt: activeDate.cutoffAt,
      cutoffProcessedAt: activeDate.cutoffProcessedAt,
      hubSlotId: activeHubSlot.id,
      hubName: activeHubSlot.hubName,
      hubAddress: activeHubSlot.hubAddress,
      priceKobo: Number(activeHubSlot.priceKobo ?? 0),
      estimatedPickupFrom: activeHubSlot.estimatedPickupFrom,
      estimatedPickupTo: activeHubSlot.estimatedPickupTo,
      ...(rideAsGroup ? { groupSize } : {}),
    };
  };

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      {/* Exact lyncs-v2-website SlideUp Pill Header */}
      <div className="md:px-6 md:pt-6 px-4 pt-4 flex-shrink-0">
        <div className="flex items-center gap-2 justify-center rounded-[24px] bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 text-center md:p-5 p-4 relative">
          <button
            type="button"
            onClick={closeSlideUp}
            aria-label="Close"
            className="text-black dark:text-white md:top-5 md:left-4 absolute top-3 left-3 cursor-pointer"
          >
            <IoIosCloseCircleOutline className="text-black dark:text-white" size="30px" />
          </button>
          <div className="px-9">
            <p className="md:text-24px text-18px font-[600] text-black dark:text-white leading-snug">
              {event.name}
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-auto no-scrollbar px-4 md:px-6 py-5 space-y-5">
        {isLoading && !event.dates ? (
          <div className="space-y-5 animate-pulse">
            <div className="bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 rounded-xl overflow-hidden">
              <div className="w-full h-48 sm:h-56 bg-slate-200 dark:bg-slate-800" />
              <div className="p-4 space-y-2">
                <div className="h-3.5 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-3.5 w-1/2 bg-slate-100 dark:bg-slate-800 rounded" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-md" />
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-md" />
            </div>
          </div>
        ) : (
          <>
            {/* Event Hero Summary Card */}
            <div className="bg-eminence dark:bg-slate-800/50 border border-light dark:border-white/10 rounded-2xl overflow-hidden">
              {event.imageUrl && !imageFailed ? (
                <img
                  src={event.imageUrl}
                  alt={event.name}
                  onError={() => setImageFailed(true)}
                  className="w-full h-48 sm:h-56 object-cover border-b border-light dark:border-white/10"
                />
              ) : (
                <div className="w-full h-48 sm:h-56 bg-white dark:bg-slate-900 border-b border-light dark:border-white/10 flex flex-col items-center justify-center gap-1.5 text-slate-400">
                  <FaImage size={32} />
                  <span className="text-xs">No event image</span>
                </div>
              )}
              <div className="p-4 space-y-2">
                {eventCategoryNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {eventCategoryNames.map((catName: string) => (
                      <span
                        key={catName}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 dark:bg-accent/15 text-primary dark:text-accent"
                      >
                        {catName}
                      </span>
                    ))}
                  </div>
                )}
                {event.description && (
                  <p className="text-13px text-slate-700 dark:text-slate-300 leading-relaxed">
                    {event.description}
                  </p>
                )}
                <p className="text-12px text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                  <FaMapMarkerAlt size={11} className="text-primary dark:text-accent shrink-0" />
                  <span>
                    <strong className="text-slate-900 dark:text-white">{event.venueName}</strong>
                    {event.venueAddress ? ` — ${event.venueAddress}` : ""}
                  </span>
                </p>
                <p className="text-11px text-amber-700 dark:text-amber-400 font-medium">
                  Transport only (no event admission included) · Pickup Location → Event → Same Location.
                </p>
              </div>
            </div>

            {/* 1. Date Picker */}
            <div className="space-y-2">
              <p className="text-12px font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Select Event Date (Lagos Time)
              </p>
              {activeDate?.cutoffAt && (
                <p className="text-12px text-slate-500 dark:text-slate-400">
                  Bookings close{" "}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {formatLagosDateTime(activeDate.cutoffAt)}
                  </strong>
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {dates.map((d) => {
                  const selected = String(d.id) === String(activeDate?.id);
                  const closed = isEventDateCutoffPassed(d);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDateId(d.id)}
                      className={`px-3.5 py-2.5 rounded-md border text-left transition cursor-pointer ${
                        selected
                          ? "border-primary dark:border-accent bg-primary/5 dark:bg-accent/15 ring-1 ring-primary dark:ring-accent"
                          : "border-light dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/25"
                      }`}
                    >
                      <p className="text-13px font-bold text-slate-900 dark:text-white">
                        {formatLagosDateTime(d.startsAt)}
                      </p>
                      <p className="text-11px text-slate-500 dark:text-slate-400 mt-0.5">
                        Return: {formatLagosTime(d.estimatedReturnFrom)}–
                        {formatLagosTime(d.estimatedReturnTo)}
                        {closed && (
                          <span className="text-red-500 font-semibold ml-1.5">· Bookings closed</span>
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Pickup Location Picker */}
            <div className="space-y-2">
              <p className="text-12px font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Select Pickup Location
              </p>
              {activeHubSlots.length === 0 ? (
                <p className="text-12px text-slate-400 italic">
                  No pickup locations available for this date.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeHubSlots.map((slot) => {
                    const selected = String(slot.id) === String(activeHubSlot?.id);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelectedHubSlotId(slot.id)}
                        className={`p-3.5 rounded-md border text-left transition cursor-pointer ${
                          selected
                            ? "border-primary dark:border-accent bg-primary/5 dark:bg-accent/15 ring-1 ring-primary dark:ring-accent"
                            : "border-light dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-14px font-bold text-slate-900 dark:text-white">
                            {slot.hubName}
                          </p>
                          <span className="text-13px font-bold text-primary dark:text-accent shrink-0">
                            {formatKobo(slot.priceKobo)}
                          </span>
                        </div>
                        {slot.hubAddress && (
                          <p className="text-11px text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {slot.hubAddress}
                          </p>
                        )}
                        <p className="text-11px text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1">
                          <FaClock size={10} />
                          Pickup: {formatLagosTime(slot.estimatedPickupFrom)}–
                          {formatLagosTime(slot.estimatedPickupTo)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Book Seat / Subscribe to Route / Group Toggle */}
            <div className="border-t border-light dark:border-white/10 pt-5 space-y-4">
              {cutoffPassed ? (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/30 rounded-xl p-4 flex items-center gap-3 text-13px text-red-700 dark:text-red-300">
                  <FaExclamationTriangle className="shrink-0" />
                  <span>
                    Bookings closed for this event date (24 hours before event start). Pick another
                    available date if this event recurs.
                  </span>
                </div>
              ) : (
                <div className="rounded-2xl bg-eminence dark:bg-slate-800/50 border border-light dark:border-white/10 p-4 space-y-4">
                  {/* Ride as a group toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-13px font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FaUsers size={13} className="text-primary dark:text-accent" />
                        Ride as a group (4 or 6 friends)
                      </p>
                      <p className="text-11px text-slate-500 dark:text-slate-400 mt-0.5">
                        Get a shareable link after paying so friends book their own seats in your vehicle.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rideAsGroup}
                      onClick={() => setRideAsGroup((v) => !v)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer shrink-0 ${
                        rideAsGroup ? "bg-primary dark:bg-[#2D419A]" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                          rideAsGroup ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  {rideAsGroup && (
                    <div className="flex items-center gap-2 pt-1">
                      {([4, 6] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setGroupSize(sz)}
                          className={`px-3.5 py-2 rounded-md border text-12px font-semibold transition cursor-pointer ${
                            groupSize === sz
                              ? "border-primary dark:border-accent bg-primary/10 dark:bg-accent/15 text-primary dark:text-accent"
                              : "border-light dark:border-white/10 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          Group of {sz} friends
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Summary + Actions */}
                  <div className="border-t border-light dark:border-white/10 pt-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-11px text-slate-500 dark:text-slate-400">
                        Round-trip seat · Bank transfer only
                      </p>
                      <p className="text-18px font-bold text-slate-900 dark:text-white">
                        {activeHubSlot ? formatKobo(activeHubSlot.priceKobo) : "—"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Button
                        color="primary"
                        variant="bordered"
                        radius="full"
                        size="md"
                        isDisabled={cutoffPassed || !activeHubSlot}
                        onPress={() => {
                          const item = buildCartItem();
                          if (!item) return;
                          const res = addToCart(item);
                          if (res.added) {
                            toast.success("Added to your route! Pick more events or open My Route.");
                          } else {
                            toast.info("This event & pickup location is already in your route.");
                          }
                          closeSlideUp();
                        }}
                      >
                        Add to route
                      </Button>
                      <Button
                        color="primary"
                        radius="full"
                        size="md"
                        className="px-6 font-semibold"
                        isDisabled={cutoffPassed || !activeHubSlot}
                        onPress={() => {
                          const item = buildCartItem();
                          if (!item) return;
                          openDirectCheckout(item);
                        }}
                      >
                        Book
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-11px text-slate-500 dark:text-slate-400">
                <FaBus size={11} className="text-primary dark:text-accent shrink-0" />
                <span>
                  1 seat per booking · Need multiple events? Use <strong>Add to route</strong> to
                  combine them into one checkout.
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
