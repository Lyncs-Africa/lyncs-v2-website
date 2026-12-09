"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  FaArrowLeft,
  FaCalendarAlt,
  FaCheck,
  FaClock,
  FaExclamationTriangle,
  FaMapMarkerAlt,
  FaUserPlus,
  FaUsers,
} from "react-icons/fa";
import { ToastContainer } from "react-toastify";
import { Button } from "../../../../../components/ui/HeroUI.jsx";
import { isPhoneOtpRequired, useDettyStore } from "../../../../../store/dettyDecember";
import DettyAuthModal from "../../../../../components/detty-december/DettyAuthModal";
import DettyCheckoutDrawer from "../../../../../components/detty-december/DettyCheckoutDrawer";
import {
  fetchDettyMe,
  fetchPublicGroupDetails,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  isEventDateCutoffPassed,
} from "../../../../../lib/api/dettyDecember";

export default function WebsiteJoinGroupPage() {
  const params = useParams();
  const groupCode = String(params?.code || "");
  const { token, openDirectCheckout, setAuth, openAuthModal } = useDettyStore();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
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

  const { data: groupRes, isLoading, error } = useQuery({
    queryKey: ["detty-web-group", groupCode],
    queryFn: () => fetchPublicGroupDetails(groupCode),
    enabled: Boolean(groupCode),
  });

  const group = groupRes?.data;

  if (isLoading) {
    return (
      <section className="py-16 px-5 max-w-xl mx-auto animate-pulse space-y-5">
        <div className="h-5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="rounded-[24px] border border-light dark:border-white/10 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-6 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-24 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
        </div>
      </section>
    );
  }

  if (error || !group) {
    return (
      <section className="py-20 px-5 max-w-md mx-auto">
        <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-light dark:border-white/10 p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-eminence dark:bg-slate-800 border border-light dark:border-white/10 flex items-center justify-center mx-auto mb-4">
            <FaExclamationTriangle className="text-amber-500" size={20} />
          </div>
          <h1 className="text-lg font-bold text-black dark:text-white">Group invite unavailable</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 max-w-[260px] mx-auto leading-relaxed">
            This invite link may be invalid, already full, or past the 24-hour booking cutoff.
          </p>
          <Link
            href="/detty-december"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-primary text-white px-6 py-2.5 text-xs font-semibold hover:opacity-90 transition"
          >
            Browse Events
          </Link>
        </div>
      </section>
    );
  }

  const event = {
    id: group.event?.id ?? group.eventId,
    name: group.event?.name ?? group.eventName,
    imageUrl: group.event?.imageUrl ?? group.eventImageUrl,
  };
  const eventDate = {
    id: group.eventDate?.id ?? group.eventDateId,
    startsAt: group.eventDate?.startsAt ?? group.startsAt,
    cutoffAt: group.eventDate?.cutoffAt ?? group.cutoffAt,
    cutoffProcessedAt: group.eventDate?.cutoffProcessedAt ?? group.cutoffProcessedAt,
  };
  const hubSlot = {
    id: group.hubSlot?.id ?? group.hubSlotId,
    hubName: group.hubSlot?.hubName ?? group.hubName,
    hubAddress: group.hubSlot?.hubAddress ?? group.hubAddress,
    priceKobo: Number(group.hubSlot?.priceKobo ?? group.priceKobo ?? 0),
    estimatedPickupFrom: group.hubSlot?.estimatedPickupFrom ?? group.estimatedPickupFrom,
    estimatedPickupTo: group.hubSlot?.estimatedPickupTo ?? group.estimatedPickupTo,
  };

  const targetSize = Number(group.targetSize ?? group.size ?? 4);
  const cutoffPassed = isEventDateCutoffPassed(eventDate);
  const memberNames: string[] = Array.isArray(group.memberFirstNames)
    ? group.memberFirstNames.filter(Boolean)
    : Array.isArray(group.members)
      ? group.members
          .map((m: any) => (typeof m === "string" ? m : m?.firstName || m?.name))
          .filter(Boolean)
      : [];
  const paidCount = Math.min(targetSize, Number(group.paidCount ?? memberNames.length ?? 0));
  const spotsLeft = Math.max(0, targetSize - paidCount);
  const fillPct = targetSize > 0 ? Math.round((paidCount / targetSize) * 100) : 0;
  const isComplete = group.status === "complete" || paidCount >= targetSize;
  const isDissolved = group.status === "dissolved";
  const canJoin = group.canJoin !== false && !cutoffPassed && !isComplete && !isDissolved;
  const inviter = group.creatorFirstName || memberNames[0];

  const seatSlots = Array.from({ length: targetSize }, (_, idx) => ({
    index: idx,
    name: memberNames[idx] || (idx < paidCount ? `Member ${idx + 1}` : null),
    filled: idx < paidCount,
  }));

  return (
    <section className="py-8 md:py-12 px-5 max-w-xl mx-auto space-y-5">
      <ToastContainer position="top-right" autoClose={3500} />

      <div>
        <Link
          href="/detty-december"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-primary transition"
        >
          <FaArrowLeft size={10} />
          All Events
        </Link>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-[24px] border border-light dark:border-white/10 overflow-hidden shadow-[0_2px_16px_rgba(15,23,42,0.04)]">
        {event.imageUrl && (
          <img
            src={event.imageUrl}
            alt={event.name}
            className="w-full h-48 object-cover border-b border-light dark:border-white/10"
          />
        )}

        <div className="p-6 md:p-7 space-y-6">
          {/* Title & Eyebrow */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary dark:text-accent bg-primary/10 dark:bg-accent/15 px-3 py-1 rounded-full">
                <FaUsers size={11} />
                {inviter ? `${inviter}'s Group of ${targetSize}` : `Group of ${targetSize}`}
              </span>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  isComplete
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                    : isDissolved || cutoffPassed
                      ? "bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400"
                      : "bg-eminence dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-light dark:border-white/10"
                }`}
              >
                {isComplete
                  ? "Group Full"
                  : isDissolved
                    ? "Dissolved"
                    : cutoffPassed
                      ? "Bookings Closed"
                      : `${spotsLeft} spot${spotsLeft === 1 ? "" : "s"} left`}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">
              {event.name}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Ride together in one private vehicle — everyone books and pays for their own seat.
            </p>
          </div>

          {/* Seat Progress & Member Slots */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-black dark:text-white">
                {paidCount} of {targetSize} seats confirmed
              </span>
              <span className="text-slate-500 dark:text-slate-400">{fillPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${fillPct}%` }}
              />
            </div>

            <div
              className={`grid gap-2 pt-1 ${
                targetSize === 6 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
              }`}
            >
              {seatSlots.map((slot) => (
                <div
                  key={slot.index}
                  className={`rounded-xl px-3 py-2.5 flex items-center gap-2 text-xs ${
                    slot.filled
                      ? "bg-eminence dark:bg-slate-800 border border-light dark:border-white/10"
                      : "bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-white/15 text-slate-400"
                  }`}
                >
                  {slot.filled && slot.name ? (
                    <>
                      <span className="w-6 h-6 rounded-full bg-primary/15 text-primary dark:text-accent font-bold text-[11px] flex items-center justify-center shrink-0">
                        {slot.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="font-semibold text-black dark:text-white truncate flex-1">
                        {slot.name}
                      </span>
                      <FaCheck className="text-emerald-600 shrink-0" size={10} />
                    </>
                  ) : (
                    <>
                      <span className="w-6 h-6 rounded-full bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-200 dark:border-white/15 flex items-center justify-center shrink-0">
                        <FaUserPlus size={9} />
                      </span>
                      <span className="truncate">Open seat</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Locked Trip Details */}
          <div className="border-t border-b border-light dark:border-white/10 divide-y divide-slate-100 dark:divide-white/10 text-xs">
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                <FaCalendarAlt className="text-primary dark:text-accent" size={11} />
                Event Date
              </span>
              <span className="font-semibold text-black dark:text-white text-right">
                {formatLagosDateTime(eventDate.startsAt)}
              </span>
            </div>

            <div className="py-3 flex items-start justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0 pt-0.5">
                <FaMapMarkerAlt className="text-primary dark:text-accent" size={11} />
                Pickup Hub
              </span>
              <div className="text-right">
                <p className="font-semibold text-black dark:text-white">{hubSlot.hubName}</p>
                {hubSlot.hubAddress && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {hubSlot.hubAddress}
                  </p>
                )}
              </div>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                <FaClock className="text-primary dark:text-accent" size={11} />
                Est. Pickup
              </span>
              <span className="font-semibold text-black dark:text-white text-right">
                {formatLagosTime(hubSlot.estimatedPickupFrom)} –{" "}
                {formatLagosTime(hubSlot.estimatedPickupTo)}
              </span>
            </div>
          </div>

          {!canJoin && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              {isComplete
                ? "This group is already full."
                : isDissolved
                  ? "This group dissolved at the 24-hour cutoff."
                  : "Bookings for this event have closed (24h cutoff passed)."}
            </div>
          )}

          {/* Price & CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Your round-trip seat</p>
              <p className="text-2xl font-bold text-black dark:text-white leading-tight">
                {formatKobo(hubSlot.priceKobo)}
              </p>
            </div>
            <Button
              color="primary"
              radius="full"
              size="lg"
              className="font-semibold px-7 sm:w-auto w-full"
              isDisabled={!canJoin}
              onPress={() =>
                openDirectCheckout({
                  eventId: event.id,
                  eventName: event.name,
                  eventDateId: eventDate.id,
                  startsAt: eventDate.startsAt,
                  cutoffAt: eventDate.cutoffAt,
                  cutoffProcessedAt: eventDate.cutoffProcessedAt,
                  hubSlotId: hubSlot.id,
                  hubName: hubSlot.hubName,
                  hubAddress: hubSlot.hubAddress,
                  priceKobo: hubSlot.priceKobo,
                  estimatedPickupFrom: hubSlot.estimatedPickupFrom,
                  estimatedPickupTo: hubSlot.estimatedPickupTo,
                  joinGroupCode: group.groupCode || groupCode,
                })
              }
            >
              {token ? "Book My Seat & Join" : "Sign In to Join"}
            </Button>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
        Round-trip transport only (no event admission included) · Pickup Hub → Event → Same Hub.
      </p>

      <DettyAuthModal />
      <DettyCheckoutDrawer standalone />
    </section>
  );
}
