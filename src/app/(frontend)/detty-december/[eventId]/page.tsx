"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  FaArrowLeft,
  FaBus,
  FaClock,
  FaExclamationTriangle,
  FaMapMarkerAlt,
  FaShoppingCart,
  FaUsers,
} from "react-icons/fa";
import { ToastContainer, toast } from "react-toastify";
import { isPhoneOtpRequired, useDettyStore } from "../../../../store/dettyDecember";
import DettyAuthModal from "../../../../components/detty-december/DettyAuthModal";
import DettyCheckoutDrawer from "../../../../components/detty-december/DettyCheckoutDrawer";
import { Button } from "../../../../components/ui/HeroUI.jsx";
import {
  fetchDettyMe,
  fetchEventCategories,
  fetchPublishedEventById,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  isEventDateCutoffPassed,
} from "../../../../lib/api/dettyDecember";

export default function PublicEventDetailPage() {
  const params = useParams();
  const eventId = String(params?.eventId || "");

  const { cartItems, addToCart, openCart, openDirectCheckout, setAuth, openAuthModal } = useDettyStore();

  const { data: eventRes, isLoading, error } = useQuery({
    queryKey: ["detty-public-event", eventId],
    queryFn: () => fetchPublishedEventById(eventId),
    enabled: Boolean(eventId),
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ["detty-public-categories"],
    queryFn: () => fetchEventCategories(),
  });

  const event = eventRes?.data;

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

  const [selectedDateId, setSelectedDateId] = useState<string | number | null>(null);
  const [selectedHubSlotId, setSelectedHubSlotId] = useState<string | number | null>(null);
  const [rideAsGroup, setRideAsGroup] = useState(false);
  const [groupSize, setGroupSize] = useState<4 | 6>(4);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const dId = sp.get("dateId");
    if (dId) setSelectedDateId(dId);
    const incomingToken = sp.get("dettyToken");
    if (incomingToken) {
      fetchDettyMe(incomingToken)
        .then((res) => {
          const u = res?.data ?? res;
          setAuth(incomingToken, u);
          sp.delete("dettyToken");
          const clean = `${window.location.pathname}${sp.toString() ? `?${sp.toString()}` : ""}`;
          window.history.replaceState({}, "", clean);
          if (isPhoneOtpRequired(u)) openAuthModal();
        })
        .catch(() => {});
    }
  }, [setAuth, openAuthModal]);

  const activeDate =
    dates.find((d) => String(d.id) === String(selectedDateId)) ?? dates[0] ?? null;

  const activeHubSlots: any[] = useMemo(
    () => (activeDate?.hubSlots ?? []).filter((h: any) => h.flag !== "cancelled"),
    [activeDate]
  );

  useEffect(() => {
    if (activeHubSlots.length > 0 && !activeHubSlots.some((h) => String(h.id) === String(selectedHubSlotId))) {
      setSelectedHubSlotId(activeHubSlots[0].id);
    }
  }, [activeHubSlots, selectedHubSlotId]);

  const activeHubSlot =
    activeHubSlots.find((h) => String(h.id) === String(selectedHubSlotId)) ??
    activeHubSlots[0] ??
    null;

  const cutoffPassed = isEventDateCutoffPassed(activeDate);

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

  if (isLoading) {
    return (
      <section className="py-12 px-4 md:px-8 max-w-4xl mx-auto space-y-5 animate-pulse">
        <div className="h-64 bg-slate-200 rounded-2xl" />
        <div className="h-6 w-2/3 bg-slate-200 rounded" />
        <div className="h-4 w-full bg-slate-100 rounded" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 bg-slate-100 rounded-xl" />
          <div className="h-24 bg-slate-100 rounded-xl" />
        </div>
      </section>
    );
  }

  if (error || !event) {
    return (
      <section className="py-20 px-4 max-w-lg mx-auto text-center space-y-4">
        <FaExclamationTriangle className="text-amber-500 mx-auto" size={32} />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Event not found</h1>
        <Link
          href="/detty-december"
          className="inline-flex items-center gap-2 rounded-full bg-primary text-white px-5 py-2.5 text-sm font-semibold"
        >
          <FaArrowLeft size={12} /> Back to Detty December
        </Link>
      </section>
    );
  }

  return (
    <section className="py-8 md:py-12 px-4 md:px-8 max-w-4xl mx-auto space-y-6">
      <ToastContainer position="top-right" autoClose={3500} />

      <div className="flex items-center justify-between gap-3">
        <Link
          href="/detty-december"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary"
        >
          <FaArrowLeft size={12} /> All Events
        </Link>

        <Button
          size="md"
          radius="sm"
          color="primary"
          variant={cartItems.length > 0 ? "solid" : "flat"}
          className="h-10 px-4 font-semibold text-sm"
          startContent={<FaShoppingCart size={13} />}
          onPress={openCart}
        >
          My Route{cartItems.length > 0 ? ` (${cartItems.length})` : ""}
        </Button>
      </div>

      {/* Banner */}
      <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 overflow-hidden">
        {event.imageUrl ? (
          <img src={event.imageUrl} alt={event.name} className="w-full h-56 sm:h-72 object-cover" />
        ) : (
          <div className="w-full h-52 bg-slate-100 flex items-center justify-center text-slate-300">
            <FaBus size={44} />
          </div>
        )}

        <div className="p-6 md:p-8 space-y-6">
          <div className="space-y-2">
            {eventCategoryNames.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {eventCategoryNames.map((catName: string) => (
                  <span
                    key={catName}
                    className="rounded-full bg-primary/10 dark:bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:text-accent"
                  >
                    {catName}
                  </span>
                ))}
              </div>
            )}
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
              {event.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {event.description}
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
              <FaMapMarkerAlt className="text-primary shrink-0" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">{event.venueName}</strong> —{" "}
                {event.venueAddress}
              </span>
            </p>
            <p className="text-[11px] text-slate-400">
              Round-trip transport only (event admission is not included).
            </p>
          </div>

          {/* 1. Date selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Choose Event Date
              </p>
              {activeDate?.cutoffAt && (
                <p className="text-xs text-slate-500">
                  Bookings close{" "}
                  <strong className="text-slate-800 dark:text-white">
                    {formatLagosDateTime(activeDate.cutoffAt)}
                  </strong>
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {dates.map((d) => {
                const selected = String(d.id) === String(activeDate?.id);
                const closed = isEventDateCutoffPassed(d);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDateId(d.id)}
                    className={`px-4 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                      selected
                        ? "border-primary bg-surface ring-1 ring-primary"
                        : "border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800"
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatLagosDateTime(d.startsAt)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Est. return: {formatLagosTime(d.estimatedReturnFrom)}–
                      {formatLagosTime(d.estimatedReturnTo)}
                    </p>
                    {closed && (
                      <span className="text-[10px] font-semibold text-red-600">Bookings closed</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Pickup Locations */}
          {activeDate && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Select Pickup Location (Round Trip)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeHubSlots.map((slot) => {
                  const selected = String(slot.id) === String(activeHubSlot?.id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setSelectedHubSlotId(slot.id)}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        selected
                          ? "border-primary bg-surface ring-1 ring-primary"
                          : "border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {slot.hubName}
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">
                            {slot.hubAddress}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-primary shrink-0">
                          {formatKobo(slot.priceKobo)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                        <FaClock size={10} /> Pickup: {formatLagosTime(slot.estimatedPickupFrom)}–
                        {formatLagosTime(slot.estimatedPickupTo)} (Est.)
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Ride as a Group (4 or 6) */}
          <div className="bg-surface dark:bg-slate-800/70 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FaUsers className="text-primary" size={13} /> Ride as a group
                </p>
                <p className="text-xs text-slate-500">
                  4 or 6 friends in one private vehicle with no strangers. Everyone pays their own
                  seat via your shareable link.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={rideAsGroup}
                onClick={() => setRideAsGroup((v) => !v)}
                className={`w-11 h-6 rounded-full transition p-0.5 shrink-0 cursor-pointer ${
                  rideAsGroup ? "bg-primary" : "bg-slate-300"
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    rideAsGroup ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {rideAsGroup && (
              <div className="grid grid-cols-2 gap-2">
                {([4, 6] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setGroupSize(sz)}
                    className={`py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      groupSize === sz
                        ? "border-primary bg-primary text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Group of {sz} friends
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Action Bar: Book + Add to Route */}
          {cutoffPassed && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <FaExclamationTriangle /> Bookings closed 24 hours before event start.
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">
                1 round-trip seat{rideAsGroup ? ` · Group of ${groupSize}` : ""}
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {activeHubSlot ? formatKobo(activeHubSlot.priceKobo) : "—"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={cutoffPassed || !activeHubSlot}
                onClick={() => {
                  const item = buildCartItem();
                  if (!item) return;
                  const res = addToCart(item);
                  toast.success(
                    res.added ? "Added to your route!" : "Already in your route — opening cart."
                  );
                  openCart();
                }}
                className="rounded-full border border-primary text-primary dark:border-white/30 dark:text-white px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition cursor-pointer"
              >
                Add to route
              </button>
              <button
                type="button"
                disabled={cutoffPassed || !activeHubSlot}
                onClick={() => {
                  const item = buildCartItem();
                  if (!item) return;
                  openDirectCheckout(item);
                }}
                className="rounded-full bg-primary dark:bg-[#2D419A] text-white px-7 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-40 transition cursor-pointer"
              >
                Book
              </button>
            </div>
          </div>
        </div>
      </div>

      <DettyAuthModal />
      <DettyCheckoutDrawer standalone />
    </section>
  );
}
