"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FaArrowLeft,
  FaBan,
  FaBus,
  FaClock,
  FaCopy,
  FaMapMarkerAlt,
  FaUsers,
  FaWhatsapp,
} from "react-icons/fa";
import { IoMdClose } from "react-icons/io";
import { ToastContainer, toast } from "react-toastify";
import { useDettyStore } from "../../../../store/dettyDecember";
import DettyAuthModal from "../../../../components/detty-december/DettyAuthModal";
import {
  cancelMyBooking,
  computeCancellationPreviewKobo,
  fetchCancelPreview,
  fetchDettyMe,
  fetchMyBookings,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  isEventDateCutoffPassed,
} from "../../../../lib/api/dettyDecember";

export default function WebsiteMyTripsPage() {
  const queryClient = useQueryClient();
  const { token, user, setAuth, openAuthModal, logout } = useDettyStore();
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");
  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelling, setCancelling] = useState(false);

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
          if (!u?.phoneVerified) openAuthModal();
        })
        .catch(() => {});
    }
  }, [setAuth, openAuthModal]);

  const { data: res, isLoading } = useQuery({
    queryKey: ["detty-web-my-trips", token],
    queryFn: () => fetchMyBookings(token!),
    enabled: Boolean(token),
  });

  const { data: cancelPreviewRes } = useQuery({
    queryKey: ["detty-web-cancel-preview", cancelTarget?.id],
    queryFn: () => fetchCancelPreview(cancelTarget.id, token!),
    enabled: Boolean(cancelTarget?.id && token),
    retry: false,
  });

  const allBookings: any[] = useMemo(
    () =>
      Array.isArray(res?.data?.rows)
        ? res.data.rows
        : Array.isArray(res?.data)
        ? res.data
        : [],
    [res]
  );

  const bookings = useMemo(() => {
    const now = Date.now();
    return allBookings.filter((b) => {
      const start = b.startsAt ? new Date(b.startsAt).getTime() : Infinity;
      return scope === "past" ? start < now : start >= now;
    });
  }, [allBookings, scope]);

  const cancelPreview = useMemo(() => {
    if (!cancelTarget) return null;
    return cancelPreviewRes?.data ?? computeCancellationPreviewKobo(cancelTarget);
  }, [cancelTarget, cancelPreviewRes]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !token) return;
    try {
      setCancelling(true);
      await cancelMyBooking(cancelTarget.id, token);
      toast.success("Trip cancelled. Refund has been queued to your refund account.");
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ["detty-web-my-trips"] });
    } catch (err: any) {
      toast.error(err?.message || "Could not cancel booking");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <section className="py-10 md:py-14 px-4 md:px-8 max-w-5xl mx-auto space-y-6">
      <ToastContainer position="top-right" autoClose={3500} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/detty-december"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary mb-2"
          >
            <FaArrowLeft size={10} /> Back to Detty December
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
            My Trips
          </h1>
        </div>

        {token && user ? (
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">{user.email}</span>
            <button
              type="button"
              onClick={logout}
              className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600"
            >
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="rounded-full bg-primary text-white px-5 py-2 text-sm font-semibold"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {!token ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Sign in to view your Detty December trips
          </p>
          <p className="text-xs text-slate-500">
            Track confirmed pickup times, driver details, group progress, split-pay schedules, and
            cancellations.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="rounded-full bg-primary text-white px-6 py-2.5 text-sm font-semibold"
          >
            Continue with Google
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10">
            {(["upcoming", "past"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setScope(tab)}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition capitalize cursor-pointer ${
                  scope === tab
                    ? "border-primary text-primary dark:text-white"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab} trips
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
              {[0, 1].map((i) => (
                <div key={i} className="h-52 rounded-2xl bg-surface" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
              <p className="text-base font-semibold text-slate-800 dark:text-white">
                No {scope} trips
              </p>
              <Link
                href="/detty-december"
                className="inline-block rounded-full bg-primary text-white px-5 py-2 text-xs font-semibold mt-2"
              >
                Browse Events
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {bookings.map((b) => {
                const cutoffPassed = isEventDateCutoffPassed({
                  cutoffAt: b.cutoffAt,
                  cutoffProcessedAt: b.cutoffProcessedAt,
                  startsAt: b.startsAt,
                });
                const vehicles = Array.isArray(b.vehicles) ? b.vehicles : [];
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-surface dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-5 flex flex-col gap-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                          {String(b.paymentType || "full").replace("_", " ")}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {b.eventName}
                        </h3>
                      </div>
                      <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-semibold capitalize text-slate-700">
                        {b.status}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-white/10 p-3.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatLagosDateTime(b.startsAt)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <FaMapMarkerAlt className="text-primary shrink-0" size={11} />
                        <strong>{b.hubName}</strong> {b.hubAddress ? `· ${b.hubAddress}` : ""}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <FaClock className="text-primary shrink-0" size={11} />
                        Pickup:{" "}
                        {b.confirmedPickupAt
                          ? `${formatLagosTime(b.confirmedPickupAt)} (Confirmed)`
                          : `${formatLagosTime(b.estimatedPickupFrom)}–${formatLagosTime(
                              b.estimatedPickupTo
                            )} (Est.)`}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <FaClock className="text-primary shrink-0" size={11} />
                        Return:{" "}
                        {b.confirmedReturnAt
                          ? `${formatLagosTime(b.confirmedReturnAt)} (Confirmed)`
                          : `${formatLagosTime(b.estimatedReturnFrom)}–${formatLagosTime(
                              b.estimatedReturnTo
                            )} (Est.)`}
                      </p>
                      {b.boardingCode && (
                        <p className="font-mono font-bold text-primary pt-1">
                          Boarding Code: {b.boardingCode}
                        </p>
                      )}
                    </div>

                    {vehicles.length > 0 && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <FaBus size={11} /> Assigned Vehicle &amp; Driver
                        </p>
                        {vehicles.map((v: any, idx: number) => (
                          <p key={idx}>
                            <strong>{v.type}</strong> · {v.plateNumber} · {v.driverName} (
                            {v.driverPhone})
                          </p>
                        ))}
                      </div>
                    )}

                    {b.group && (
                      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs text-indigo-900 space-y-1.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <FaUsers size={11} /> {b.group.paidCount ?? 1} of {b.group.size} paid (
                          {b.group.status})
                        </p>
                        {Array.isArray(b.group.members) && b.group.members.length > 0 && (
                          <p className="text-[11px]">
                            Members: {b.group.members.map((m: any) => m.firstName || m.name).join(", ")}
                          </p>
                        )}
                        {b.group.status === "open" && b.group.code && (
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/detty-december/group/${b.group.code}`;
                                navigator.clipboard.writeText(url);
                                toast.success("Group link copied!");
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-white border border-indigo-200 px-3 py-1 text-[11px] font-semibold"
                            >
                              <FaCopy size={9} /> Copy Link
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/detty-december/group/${b.group.code}`;
                                window.open(
                                  `https://wa.me/?text=${encodeURIComponent(`Join my group for ${b.eventName}: ${url}`)}`,
                                  "_blank",
                                  "noopener"
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-3 py-1 text-[11px] font-semibold"
                            >
                              <FaWhatsapp size={11} /> WhatsApp
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {Array.isArray(b.instalmentSchedule) && b.instalmentSchedule.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                        <p className="font-bold text-slate-700 text-[11px] uppercase">
                          Split Pay Schedule
                        </p>
                        {b.instalmentSchedule.map((inst: any, i: number) => (
                          <div key={i} className="flex justify-between">
                            <span className="text-slate-500">
                              #{inst.instalmentNumber ?? i + 1} ·{" "}
                              {inst.dueDate ? formatLagosDateTime(inst.dueDate) : "Salary day"}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatKobo(inst.amountKobo)} ({inst.status || "upcoming"})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {b.status === "paid" && !cutoffPassed && b.canCancel !== false && (
                      <div className="mt-auto pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setCancelTarget(b)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <FaBan size={10} /> Cancel trip
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Cancel Modal */}
      {cancelTarget && cancelPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Cancel Trip</h3>
              <button type="button" onClick={() => setCancelTarget(null)}>
                <IoMdClose size={20} />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Cancel your seat for <strong>{cancelTarget.eventName}</strong>?
              </p>
              <div className="bg-surface rounded-xl p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Paid so far</span>
                  <span className="font-semibold">{formatKobo(cancelPreview.paidKobo)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Cancellation fee ({cancelPreview.feePercent}%)
                  </span>
                  <span className="font-semibold text-red-600">
                    −{formatKobo(cancelPreview.feeKobo)}
                  </span>
                </div>
                {cancelPreview.quotaRefundKobo > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">Returned to company quota</span>
                    <span className="font-semibold text-purple-700">
                      {formatKobo(cancelPreview.quotaRefundKobo)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 font-bold">
                  <span>Refund to your bank account</span>
                  <span className="text-emerald-700 text-sm">
                    {formatKobo(cancelPreview.cashRefundKobo)}
                  </span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 font-semibold"
                >
                  Keep Trip
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleConfirmCancel}
                  className="rounded-full bg-red-600 text-white px-5 py-2 font-semibold disabled:opacity-50"
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancel"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DettyAuthModal />
    </section>
  );
}
