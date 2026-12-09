"use client";

import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FaBan,
  FaBus,
  FaClock,
  FaCopy,
  FaExclamationTriangle,
  FaMapMarkerAlt,
  FaUsers,
  FaWhatsapp,
} from "react-icons/fa";
import { IoIosCloseCircleOutline } from "react-icons/io";
import { toast } from "react-toastify";
import { Button } from "../ui/HeroUI.jsx";
import { useDettyStore } from "../../store/dettyDecember";
import {
  cancelMyBooking,
  computeCancellationPreviewKobo,
  fetchCancelPreview,
  fetchMyBookings,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  isEventDateCutoffPassed,
} from "../../lib/api/dettyDecember";

/**
 * Mirrors StaffBookingsView.jsx right inside the /detty-december "My Trips" tab,
 * using lyncs-v2-website colors, borders, buttons, and dark-mode support.
 */
export default function DettyMyTripsView({ onBrowseEvents }: { onBrowseEvents?: () => void }) {
  const queryClient = useQueryClient();
  const { token, user, openAuthModal, logout } = useDettyStore();
  const [scope, setScope] = useState<"upcoming" | "past">("upcoming");
  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelling, setCancelling] = useState(false);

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

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const u: any[] = [];
    const p: any[] = [];
    allBookings.forEach((b) => {
      const startMs = b.startsAt ? new Date(b.startsAt).getTime() : 0;
      const isPast =
        b.status === "cancelled" ||
        b.status === "refunded" ||
        b.status === "completed" ||
        (startMs > 0 && startMs < now);
      if (isPast) p.push(b);
      else u.push(b);
    });
    return { upcoming: u, past: p };
  }, [allBookings]);

  const rows = scope === "upcoming" ? upcoming : past;
  const activePreview =
    cancelPreviewRes?.data || (cancelTarget ? computeCancellationPreviewKobo(cancelTarget) : null);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !token) return;
    try {
      setCancelling(true);
      await cancelMyBooking(cancelTarget.id, token);
      toast.success("Booking cancelled. Refund initiated to your saved bank account.");
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ["detty-web-my-trips"] });
    } catch (err: any) {
      toast.error(err?.message || "Could not cancel booking");
    } finally {
      setCancelling(false);
    }
  };

  if (!token) {
    return (
      <div className="rounded-3xl bg-eminence dark:bg-slate-900 border border-light dark:border-white/10 p-10 text-center space-y-4">
        <FaBus className="text-slate-300 dark:text-slate-600 mx-auto" size={32} />
        <div className="space-y-1">
          <p className="text-18px font-semibold text-slate-900 dark:text-white">
            Sign in to view your trips
          </p>
          <p className="text-13px text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            See confirmed pickup times, driver &amp; vehicle details, group progress, split-pay
            instalments, and self-service cancellations.
          </p>
        </div>
        <Button color="primary" radius="full" size="md" onPress={() => openAuthModal()}>
          Sign in with Google
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light dark:border-white/10 pb-3">
        <div className="flex items-center gap-6">
          {[
            { key: "upcoming" as const, label: "Upcoming", count: upcoming.length },
            { key: "past" as const, label: "Past", count: past.length },
          ].map((t) => {
            const active = scope === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setScope(t.key)}
                className={`pb-2.5 -mb-[13px] text-14px font-semibold transition border-b-2 cursor-pointer ${
                  active
                    ? "border-primary dark:border-accent text-primary dark:text-accent"
                    : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                {t.label} ({t.count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-12px text-slate-500 dark:text-slate-400">
          <span>
            Signed in as <strong className="text-slate-800 dark:text-white">{user?.email}</strong>
          </span>
          <button
            type="button"
            onClick={logout}
            className="text-red-500 hover:underline font-semibold cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Trip Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-56 bg-surface dark:bg-slate-800/60 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-16 text-center rounded-3xl border border-dashed border-light dark:border-white/15 space-y-3">
          <p className="text-15px font-semibold text-slate-700 dark:text-slate-200">
            No {scope} trips yet
          </p>
          <p className="text-13px text-slate-500 dark:text-slate-400">
            Browse the Detty December calendar to reserve your round-trip seat.
          </p>
          {onBrowseEvents && (
            <Button color="primary" radius="full" size="sm" onPress={onBrowseEvents}>
              Browse Events
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((b) => {
            const cutoffPassed = isEventDateCutoffPassed({
              cutoffAt: b.cutoffAt,
              cutoffProcessedAt: b.cutoffProcessedAt,
              startsAt: b.startsAt,
            });
            const canCancel =
              scope === "upcoming" &&
              !cutoffPassed &&
              b.status !== "cancelled" &&
              b.status !== "refunded";
            const group = b.group
              ? {
                  code: b.group.groupCode || b.group.code || b.groupLinkCode,
                  size: Number(b.group.targetSize ?? b.group.size ?? 4),
                  paidCount: Number(
                    b.group.paidCount ??
                      b.group.memberFirstNames?.length ??
                      b.group.members?.length ??
                      1
                  ),
                  status: String(b.group.status || "forming").toLowerCase(),
                  memberNames: Array.isArray(b.group.memberFirstNames)
                    ? b.group.memberFirstNames.filter(Boolean)
                    : Array.isArray(b.group.members)
                      ? b.group.members
                          .map((m: any) => (typeof m === "string" ? m : m?.firstName || m?.name))
                          .filter(Boolean)
                      : [],
                }
              : null;
            const shareUrl = group?.code
              ? `${typeof window !== "undefined" ? window.location.origin : ""}/detty-december/group/${group.code}`
              : "";
            const instalments: any[] = Array.isArray(b.instalmentSchedule)
              ? b.instalmentSchedule
              : [];
            const overdueInstalments = instalments.filter(
              (inst) => String(inst.status || "").toLowerCase() === "overdue"
            );
            const overdueAmountKobo =
              overdueInstalments.length > 0
                ? overdueInstalments.reduce(
                    (sum, inst) =>
                      sum + Number(inst.amountKobo ?? 0) + Number(inst.lateFeeKobo ?? 0),
                    0
                  )
                : String(b.instalmentStatus || "").toLowerCase() === "overdue"
                  ? Number(b.overdueAmountKobo ?? b.remainingBalanceKobo ?? 0)
                  : 0;
            const confirmedPickup = b.confirmedPickupTime || b.confirmedPickupAt;
            const confirmedReturn = b.confirmedReturnTime || b.confirmedReturnAt;
            const vehicles =
              Array.isArray(b.vehicles) && b.vehicles.length > 0
                ? b.vehicles
                : b.driverName || b.vehicleLabel || b.plateNumber
                  ? [
                      {
                        type: b.vehicleLabel || b.vehicleType || "Vehicle",
                        plateNumber: b.plateNumber || "",
                        driverName: b.driverName || "",
                        driverPhone: b.driverPhone || "",
                      },
                    ]
                  : [];

            return (
              <div
                key={b.id}
                className="bg-surface dark:bg-slate-800/60 border border-light dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-11px font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {b.paymentType === "split_pay" ? "Split Pay" : "Paid in Full"}
                      </p>
                      <h3 className="text-15px font-bold text-slate-900 dark:text-white truncate">
                        {b.eventName}
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize shrink-0 ${
                        b.status === "paid"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : b.status === "cancelled" || b.status === "refunded"
                          ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>

                  {/* Inner White Card */}
                  <div className="bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-xl p-3.5 space-y-1.5 text-12px text-slate-600 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {formatLagosDateTime(b.startsAt)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <FaMapMarkerAlt size={10} className="text-primary dark:text-accent shrink-0" />
                      {b.hubName}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <FaClock size={10} className="text-slate-400 shrink-0" />
                      {confirmedPickup
                        ? `Confirmed pickup: ${formatLagosTime(confirmedPickup)}`
                        : `Est. pickup: ${formatLagosTime(b.estimatedPickupFrom)}–${formatLagosTime(
                            b.estimatedPickupTo
                          )}`}
                    </p>
                    {(confirmedReturn || b.estimatedReturnFrom) && (
                      <p className="flex items-center gap-1.5">
                        <FaClock size={10} className="text-slate-400 shrink-0" />
                        {confirmedReturn
                          ? `Confirmed return: ${formatLagosTime(confirmedReturn)}`
                          : `Est. return: ${formatLagosTime(b.estimatedReturnFrom)}–${formatLagosTime(
                              b.estimatedReturnTo
                            )}`}
                      </p>
                    )}
                    {vehicles.map((v: any, vi: number) => (
                      <p key={vi} className="text-emerald-700 dark:text-emerald-400 font-semibold pt-1">
                        {v.type || v.vehicleLabel}
                        {v.plateNumber ? ` · ${v.plateNumber}` : ""}
                        {v.driverName ? ` · ${v.driverName}` : ""}
                        {v.driverPhone ? ` (${v.driverPhone})` : ""}
                      </p>
                    ))}
                    {b.boardingCode && (
                      <p className="font-mono font-bold text-primary dark:text-accent pt-1">
                        Boarding Code: {b.boardingCode}
                      </p>
                    )}
                  </div>

                  {/* Group Status */}
                  {group && (
                    <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-500/30 rounded-xl p-3 space-y-2 text-12px">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                          <FaUsers size={11} />
                          {group.paidCount} of {group.size} paid
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-indigo-700 dark:text-indigo-300">
                          {group.status}
                        </span>
                      </div>
                      {group.memberNames.length > 0 && (
                        <p className="text-11px text-indigo-800 dark:text-indigo-300">
                          Members: {group.memberNames.join(", ")}
                        </p>
                      )}
                      {shareUrl && (group.status === "forming" || group.status === "open") && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(shareUrl);
                              toast.success("Group link copied!");
                            }}
                            className="flex-1 rounded-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-500/30 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <FaCopy size={10} /> Copy Link
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              window.open(
                                `https://wa.me/?text=${encodeURIComponent(
                                  `Join my Lyncs Detty December group: ${shareUrl}`
                                )}`,
                                "_blank",
                                "noopener"
                              )
                            }
                            className="flex-1 rounded-full bg-emerald-600 text-white py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <FaWhatsapp size={11} /> Share
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Overdue Split Pay Amount Banner */}
                  {overdueAmountKobo > 0 && b.status === "paid" && (
                    <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-xl p-3 flex items-center justify-between gap-2 text-12px">
                      <span className="font-semibold text-red-800 dark:text-red-300 flex items-center gap-1.5">
                        <FaExclamationTriangle className="text-red-600 shrink-0" size={11} />
                        Overdue Amount
                      </span>
                      <span className="font-bold text-red-700 dark:text-red-300">
                        {formatKobo(overdueAmountKobo)}
                      </span>
                    </div>
                  )}

                  {/* Split Pay Instalment Schedule */}
                  {instalments.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-xl p-3 space-y-1.5 text-11px">
                      <p className="font-bold text-slate-700 dark:text-slate-200">
                        Split Pay Schedule
                      </p>
                      {instalments.map((inst: any, i: number) => {
                        const lateFeeKobo = Number(inst.lateFeeKobo ?? 0);
                        return (
                          <div key={i} className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">
                              Instalment #{inst.instalmentNumber ?? i + 1} · {inst.dueDate}
                            </span>
                            <div className="text-right">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {formatKobo(Number(inst.amountKobo ?? 0) + lateFeeKobo)}{" "}
                                <span
                                  className={`text-[10px] capitalize ${
                                    inst.status === "overdue"
                                      ? "text-red-600 font-semibold"
                                      : inst.status === "paid"
                                        ? "text-emerald-600"
                                        : "text-slate-400"
                                  }`}
                                >
                                  ({inst.status})
                                </span>
                              </span>
                              {lateFeeKobo > 0 && (
                                <p className="text-[10px] text-red-600">
                                  incl. {formatKobo(lateFeeKobo)} late fee
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="pt-2 border-t border-light dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-14px font-bold text-slate-900 dark:text-white">
                    {formatKobo(b.fareKobo)}
                  </span>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="inline-flex items-center gap-1 text-12px font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      <FaBan size={10} /> Cancel Trip
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Trip Confirmation Modal */}
      {cancelTarget && activePreview && (
        <div className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-[24px] max-w-md w-full p-4 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 justify-center rounded-[20px] bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 text-center p-4 relative">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="text-black dark:text-white top-3.5 left-3.5 absolute cursor-pointer"
                aria-label="Close cancel modal"
              >
                <IoIosCloseCircleOutline className="text-black dark:text-white" size={26} />
              </button>
              <h3 className="text-18px font-[600] text-black dark:text-white px-7">Cancel Trip</h3>
            </div>

            <div className="px-2 space-y-3 text-13px">
              <p className="text-slate-600 dark:text-slate-300">
                Cancelling <strong>{cancelTarget.eventName}</strong> before the 24-hour cutoff:
              </p>
              <div className="rounded-xl bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 p-3.5 space-y-2 text-12px">
                <div className="flex justify-between">
                  <span className="text-slate-500">Cancellation Fee ({activePreview.feePercent}%)</span>
                  <span className="font-semibold text-red-600">{formatKobo(activePreview.feeKobo)}</span>
                </div>
                {activePreview.quotaRefundKobo > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Company Quota Restored</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatKobo(activePreview.quotaRefundKobo)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-light dark:border-white/10 pt-2 font-bold">
                  <span className="text-slate-700 dark:text-slate-200">Refund to Bank Account</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {formatKobo(activePreview.cashRefundKobo)}
                  </span>
                </div>
              </div>
              {activePreview.cancelsMandate && (
                <p className="text-11px text-amber-700 dark:text-amber-400">
                  Your remaining Split Pay salary-day mandate debits will also be cancelled.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-2 pb-1">
              <Button variant="bordered" radius="full" size="sm" onPress={() => setCancelTarget(null)}>
                Keep Trip
              </Button>
              <Button
                color="primary"
                radius="full"
                size="sm"
                className="bg-red-600 hover:bg-red-700 text-white"
                isLoading={cancelling}
                onPress={handleConfirmCancel}
              >
                Confirm Cancellation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
