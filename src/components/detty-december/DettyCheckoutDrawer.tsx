"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IoIosCloseCircleOutline } from "react-icons/io";
import { Button } from "../ui/HeroUI.jsx";
import {
  FaCheckCircle,
  FaClock,
  FaCopy,
  FaExclamationTriangle,
  FaFileUpload,
  FaShoppingCart,
  FaTrash,
  FaUniversity,
  FaUsers,
  FaWhatsapp,
} from "react-icons/fa";
import { toast } from "react-toastify";
import { useDettyStore } from "../../store/dettyDecember";
import {
  DETTY_ERROR_CODES,
  createDettyCheckout,
  fetchCheckoutStatus,
  fetchDettyMe,
  fetchMySplitVerification,
  formatKobo,
  formatLagosDateTime,
  formatLagosTime,
  generateIdempotencyKey,
  isSplitPayWindowClosed,
  nairaToKobo,
  submitSplitVerification,
} from "../../lib/api/dettyDecember";

const formatOrdinalDay = (day: number): string => {
  if (!Number.isInteger(day) || day < 1 || day > 31) return "";
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
};

export default function DettyCheckoutDrawer({
  standalone = false,
  onDone,
}: {
  standalone?: boolean;
  onDone?: () => void;
} = {}) {
  const {
    token,
    user,
    cartItems,
    cartOpen,
    directItem,
    closeCart,
    removeFromCart,
    clearCart,
    pruneExpired,
    openAuthModal,
  } = useDettyStore();

  const items = useMemo(() => (directItem ? [directItem] : cartItems), [directItem, cartItems]);

  const { data: meRes } = useQuery({
    queryKey: ["detty-web-me", token],
    queryFn: () => fetchDettyMe(token!),
    enabled: Boolean(cartOpen && token),
    retry: false,
  });

  const { data: verifyRes } = useQuery({
    queryKey: ["detty-web-split-verify", token],
    queryFn: () => fetchMySplitVerification(token!),
    enabled: Boolean(cartOpen && token),
    retry: false,
  });

  const me = meRes?.data ?? user ?? {};
  const profile = me?.profile ?? me;
  const userType = me.userType || "individual";
  const availableQuotaKobo = Number(
    me.companyQuota?.availableKobo ?? me.availableQuotaKobo ?? me.activeQuotaKobo ?? 0
  );
  const phoneVerificationRequired = Boolean(
    profile?.phoneVerificationRequired ?? me?.phoneVerificationRequired ?? false
  );
  const verificationStatus =
    verifyRes?.data?.status ||
    me.splitVerificationStatus ||
    me.verificationStatus ||
    (userType === "client_company_staff" ? "approved" : "none");
  const rejectionReason =
    verifyRes?.data?.rejectionReason || me.splitVerificationRejectionReason || "";

  const defaultName = String(profile?.name || me?.name || user?.name || "").trim();
  const defaultPhone = String(profile?.phone || me?.phone || user?.phone || "").trim();

  const [contactName, setContactName] = useState(defaultName);
  const [contactPhone, setContactPhone] = useState(defaultPhone);
  const prefilledContactRef = useRef({ name: Boolean(defaultName), phone: Boolean(defaultPhone) });

  const [expiredRemoved, setExpiredRemoved] = useState<string[]>([]);
  const [paymentType, setPaymentType] = useState<"full" | "split_pay">("full");
  const [quotaNaira, setQuotaNaira] = useState("");
  const [salaryDay, setSalaryDay] = useState("25");

  // Non-client verification state
  const [employerName, setEmployerName] = useState("");
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [statementPdf, setStatementPdf] = useState<File | null>(null);
  const [statementPassword, setStatementPassword] = useState("");
  const [submittingVerify, setSubmittingVerify] = useState(false);
  const [verifySubmitted, setVerifySubmitted] = useState(false);

  // Checkout + Virtual Account state
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [activeCheckout, setActiveCheckout] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const idempotencyRef = useRef({ sig: "", key: "" });

  useEffect(() => {
    if (defaultName && !prefilledContactRef.current.name) {
      setContactName(defaultName);
      prefilledContactRef.current.name = true;
    }
    if (defaultPhone && !prefilledContactRef.current.phone) {
      setContactPhone(defaultPhone);
      prefilledContactRef.current.phone = true;
    }
  }, [defaultName, defaultPhone]);

  useEffect(() => {
    if (!cartOpen) {
      setActiveCheckout(null);
      setConfirming(false);
      setVerifySubmitted(false);
      return;
    }
    if (!directItem) {
      const removed = pruneExpired();
      setExpiredRemoved(removed.map((r) => r.eventName));
    }
  }, [cartOpen, directItem, pruneExpired]);

  useEffect(() => {
    if (!activeCheckout?.holdExpiresAt) return;
    const tick = () =>
      setSecondsLeft(
        Math.max(0, Math.floor((new Date(activeCheckout.holdExpiresAt).getTime() - Date.now()) / 1000))
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeCheckout?.holdExpiresAt]);

  const { data: statusRes, isFetching: checkingStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["detty-web-checkout-status", activeCheckout?.checkoutId || activeCheckout?.id],
    queryFn: () => fetchCheckoutStatus(activeCheckout?.checkoutId || activeCheckout?.id, token!),
    enabled: Boolean(activeCheckout && confirming && token),
    refetchInterval: confirming ? 5000 : false,
  });

  const liveStatus = statusRes?.data ?? activeCheckout;
  const isPaid =
    liveStatus?.status === "paid" || liveStatus?.paymentStatus === "confirmed";

  useEffect(() => {
    if (isPaid && confirming) {
      setConfirming(false);
      if (!directItem) clearCart();
      toast.success("Payment confirmed! Your seats are booked.");
    }
  }, [isPaid, confirming, directItem, clearCart]);

  if (standalone && !cartOpen) return null;

  const grossTotalKobo = items.reduce((s, i) => s + Number(i.priceKobo ?? 0), 0);
  const appliedQuotaKobo = Math.min(
    availableQuotaKobo,
    grossTotalKobo,
    Math.max(0, nairaToKobo(quotaNaira || 0))
  );
  const netAfterQuotaKobo = Math.max(0, grossTotalKobo - appliedQuotaKobo);

  const distinctEvents = new Set(items.map((i) => i.eventId)).size;
  const splitClosed36h = isSplitPayWindowClosed(items.map((i) => i.startsAt));
  const maxSplitEvents = userType === "non_client_staff" ? 1 : 3;
  const canSplitByRole =
    userType === "client_company_staff" || userType === "non_client_staff";
  const canUseSplitPay =
    canSplitByRole &&
    distinctEvents >= 1 &&
    distinctEvents <= maxSplitEvents &&
    !splitClosed36h &&
    grossTotalKobo > 0;

  const needsVerification =
    paymentType === "split_pay" &&
    userType === "non_client_staff" &&
    verificationStatus !== "approved";

  const parsedSalaryDay = Number(salaryDay);
  const isSalaryDayValid =
    salaryDay !== "" &&
    Number.isInteger(parsedSalaryDay) &&
    parsedSalaryDay >= 1 &&
    parsedSalaryDay <= 31;

  const required30Kobo = Math.round(grossTotalKobo * 0.3);
  const splitUpfrontDueKobo = Math.max(0, required30Kobo - appliedQuotaKobo);
  const splitRemainingKobo = Math.max(
    0,
    grossTotalKobo - Math.max(required30Kobo, appliedQuotaKobo)
  );
  const splitInstalments =
    distinctEvents >= 2 && userType === "client_company_staff"
      ? [
          { num: 1, pct: 35, days: 30, amountKobo: Math.round(splitRemainingKobo / 2) },
          {
            num: 2,
            pct: 35,
            days: 60,
            amountKobo: splitRemainingKobo - Math.round(splitRemainingKobo / 2),
          },
        ]
      : [{ num: 1, pct: 70, days: 30, amountKobo: splitRemainingKobo }];

  const amountDueNowKobo = paymentType === "split_pay" ? splitUpfrontDueKobo : netAfterQuotaKobo;

  const handleVerifyUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return openAuthModal();
    if (!employerName.trim() || !idFront || !idBack || !statementPdf) {
      toast.error("Upload ID front, ID back, employer name, and 3-month bank statement PDF");
      return;
    }
    const fd = new FormData();
    fd.append("employerName", employerName.trim());
    fd.append("idFront", idFront);
    fd.append("idBack", idBack);
    fd.append("bankStatement", statementPdf);
    if (statementPassword.trim()) fd.append("statementPassword", statementPassword.trim());

    try {
      setSubmittingVerify(true);
      await submitSplitVerification(fd, token);
      setVerifySubmitted(true);
      toast.success("Submitted! We'll confirm within 12 hours.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit verification");
    } finally {
      setSubmittingVerify(false);
    }
  };

  const handleCreateCheckout = async () => {
    if (!token) return openAuthModal();
    if (items.length === 0) return;
    if (!contactName.trim() || contactPhone.replace(/\D/g, "").length < 10) {
      toast.error("Enter your full name and a valid phone number");
      return;
    }
    if (paymentType === "split_pay") {
      if (!canUseSplitPay) {
        toast.error("Split pay is not available for this route");
        return;
      }
      if (!isSalaryDayValid) {
        toast.error("Enter a valid salary day between 1 and 31");
        return;
      }
    }

    const sig = JSON.stringify({
      ids: items.map((i) => `${i.hubSlotId}:${i.groupSize || ""}:${i.joinGroupCode || ""}`),
      paymentType,
      appliedQuotaKobo,
      salaryDay: paymentType === "split_pay" ? parsedSalaryDay : undefined,
    });
    if (idempotencyRef.current.sig !== sig || !idempotencyRef.current.key) {
      idempotencyRef.current = { sig, key: generateIdempotencyKey("detty-web") };
    }

    try {
      setSubmittingCheckout(true);

      const res = await createDettyCheckout(
        {
          idempotencyKey: idempotencyRef.current.key,
          name: contactName.trim(),
          phone: contactPhone.trim(),
          items: items.map((i) => ({
            hubSlotId: Number(i.hubSlotId),
            ...(i.groupSize ? { groupSize: i.groupSize } : {}),
            ...(i.joinGroupCode ? { joinGroupCode: i.joinGroupCode } : {}),
          })),
          paymentType,
          quotaAppliedKobo: appliedQuotaKobo > 0 ? appliedQuotaKobo : undefined,
          ...(paymentType === "split_pay" ? { salaryDay: parsedSalaryDay } : {}),
        },
        token
      );
      const data = res?.data ?? res;
      setActiveCheckout(data);
      idempotencyRef.current = { sig: "", key: "" };
      if (data?.status === "paid" || data?.paymentStatus === "confirmed") {
        if (!directItem) clearCart();
        toast.success("Booking confirmed!");
      } else {
        toast.info("Seat held for 15 minutes — transfer the exact amount to the virtual account.");
      }
    } catch (err: any) {
      if (err?.code === DETTY_ERROR_CODES.PHONE_REQUIRED && phoneVerificationRequired) {
        openAuthModal(() => handleCreateCheckout());
      } else {
        toast.error(err?.message || "Could not start checkout");
      }
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const va = liveStatus?.virtualAccount || activeCheckout?.virtualAccount;
  const groups = liveStatus?.groups || activeCheckout?.groups || [];
  const bookings = liveStatus?.bookings || activeCheckout?.bookings || [];
  const statusVal = String(liveStatus?.status || liveStatus?.paymentStatus || "").toLowerCase();

  const fieldCls =
    "w-full h-10 px-3 rounded-lg border border-light dark:border-white/15 bg-eminence dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-primary";

  const drawerContent = (
    <div className="w-full h-full flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="md:px-6 md:pt-5 px-4 pt-4 flex-shrink-0">
        <div className="flex items-center gap-2 justify-center rounded-[20px] bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 text-center md:p-4 p-3.5 relative">
          <button
            type="button"
            onClick={closeCart}
            className="text-black dark:text-white top-1/2 -translate-y-1/2 left-4 absolute cursor-pointer"
            aria-label="Close checkout"
          >
            <IoIosCloseCircleOutline className="text-black dark:text-white" size="28px" />
          </button>
          <div className="px-9">
            <h2 className="md:text-[20px] text-[17px] font-semibold text-black dark:text-white leading-snug">
              {directItem ? "Book Round-Trip Seat" : "Subscribe to Route"}
            </h2>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 md:px-6 py-5 flex flex-col gap-5">
        {expiredRemoved.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <FaExclamationTriangle className="text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Removed expired event(s) from your route:</p>
              <p>{expiredRemoved.join(", ")}</p>
            </div>
          </div>
        )}

        {activeCheckout && isPaid ? (
          <div className="space-y-4">
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-5 text-center space-y-2">
              <FaCheckCircle className="text-emerald-600 mx-auto" size={32} />
              <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                Booking Confirmed!
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Your bank transfer is verified. Confirmation emails and boarding passes have been
                sent.
              </p>
            </div>

            {bookings.map((b: any, idx: number) => (
              <div
                key={b.id ?? idx}
                className="border border-light dark:border-white/10 rounded-xl p-3.5 bg-eminence/50 dark:bg-slate-800/50 space-y-0.5"
              >
                <p className="text-sm font-semibold text-black dark:text-white">{b.eventName}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {b.hubName} · {formatLagosDateTime(b.startsAt)}
                </p>
                {b.boardingCode && (
                  <p className="text-xs font-mono font-bold text-primary dark:text-accent pt-1">
                    Boarding Code: {b.boardingCode}
                  </p>
                )}
              </div>
            ))}

            {groups.map((g: any, idx: number) => {
              const gCode = g.groupCode || g.code;
              const gSize = g.targetSize ?? g.size ?? 4;
              const shareUrl =
                g.shareUrl || `${window.location.origin}/detty-december/group/${gCode}`;
              const waText = encodeURIComponent(
                `Join my Lyncs Detty December group (${gSize} friends in one vehicle): ${shareUrl}`
              );
              return (
                <div
                  key={gCode || idx}
                  className="border border-light dark:border-white/10 rounded-xl p-4 space-y-2.5 bg-eminence/40 dark:bg-slate-800/40"
                >
                  <p className="text-sm font-semibold text-black dark:text-white flex items-center gap-1.5">
                    <FaUsers size={13} className="text-primary dark:text-accent" /> Group Created (
                    {g.paidCount ?? 1} of {gSize} paid)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Share this link with friends. Once all {gSize} spots are paid, you&apos;ll ride
                    in one dedicated vehicle.
                  </p>
                  <div className="bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-lg px-3 py-2 text-xs font-mono truncate text-slate-700 dark:text-slate-300">
                    {shareUrl}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(shareUrl);
                        toast.success("Group link copied!");
                      }}
                      className="flex-1 rounded-full bg-primary text-white py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FaCopy size={11} /> Copy Link
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        window.open(`https://wa.me/?text=${waText}`, "_blank", "noopener")
                      }
                      className="flex-1 rounded-full bg-emerald-600 text-white py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FaWhatsapp size={13} /> WhatsApp
                    </button>
                  </div>
                </div>
              );
            })}

            <Button
              color="primary"
              radius="full"
              size="lg"
              className="w-full font-semibold"
              onPress={() => {
                closeCart();
                onDone?.();
              }}
            >
              Done — View in My Trips
            </Button>
          </div>
        ) : activeCheckout ? (
          <div className="space-y-4">
            <div className="border border-light dark:border-white/10 bg-eminence/60 dark:bg-slate-800/60 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-black dark:text-white flex items-center gap-1.5">
                  <FaClock size={12} className="text-primary dark:text-accent" /> Seat Hold Active
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Transfer the exact amount before the timer runs out.
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-black dark:text-white bg-white dark:bg-slate-900 border border-light dark:border-white/10 px-3 py-1 rounded-lg shrink-0">
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>

            {(statusVal === "underpaid" || statusVal === "underpaid_refunded") && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                <strong>Transfer underpaid:</strong> Less than the required amount arrived. The
                received amount is being refunded to your bank account.
              </div>
            )}
            {(statusVal === "expired" || statusVal === "late_refunded") && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                <strong>Hold expired:</strong>{" "}
                {statusVal === "late_refunded"
                  ? "Payment arrived after the hold expired and seats were unavailable. A full refund has been initiated."
                  : "No payment was received before the virtual account expired. Please start a fresh checkout."}
              </div>
            )}

            <div className="border border-light dark:border-white/10 rounded-xl p-4 space-y-3.5">
              <p className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                <FaUniversity className="text-primary dark:text-accent" size={14} /> Transfer Details
              </p>
              <div className="divide-y divide-slate-100 dark:divide-white/10 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">Amount</span>
                  <span className="text-base font-bold text-primary dark:text-accent">
                    {formatKobo(
                      va?.amountKobo ??
                        activeCheckout.amountDueNowKobo ??
                        activeCheckout.amountDueKobo ??
                        amountDueNowKobo
                    )}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Bank</span>
                  <span className="font-semibold text-black dark:text-white">
                    {va?.bankName || "Lyncs Virtual Account Bank"}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">Account Number</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-black dark:text-white">
                      {va?.accountNumber || "Generating..."}
                    </span>
                    {va?.accountNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(va.accountNumber);
                          toast.success("Account number copied!");
                        }}
                        className="p-1.5 rounded-lg bg-eminence dark:bg-slate-800 text-primary dark:text-accent cursor-pointer"
                      >
                        <FaCopy size={11} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Account Name</span>
                  <span className="font-semibold text-black dark:text-white">
                    {va?.accountName || "Lyncs Detty December"}
                  </span>
                </div>
              </div>

              {confirming ? (
                <div className="bg-eminence dark:bg-slate-800 rounded-xl p-3.5 text-center space-y-2">
                  <p className="text-sm font-semibold text-black dark:text-white">
                    Confirming your payment…
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Checking automatically every few seconds — please do not transfer twice.
                  </p>
                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => refetchStatus()}
                    className="rounded-full bg-white dark:bg-slate-900 border border-light dark:border-white/15 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {checkingStatus ? "Checking..." : "Check Status"}
                  </button>
                </div>
              ) : (
                <Button
                  color="primary"
                  radius="full"
                  className="w-full font-semibold"
                  onPress={() => {
                    setConfirming(true);
                    refetchStatus();
                  }}
                >
                  I have paid
                </Button>
              )}
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10">
            <div className="w-16 h-16 rounded-full bg-eminence dark:bg-slate-800 border border-light dark:border-white/10 flex items-center justify-center mb-4">
              <FaShoppingCart className="text-primary dark:text-accent" size={24} />
            </div>
            <p className="text-base font-semibold text-black dark:text-white">Your route is empty</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 max-w-[260px] leading-relaxed">
              Pick an event on the calendar and click{" "}
              <strong className="text-black dark:text-white">Add to route</strong> or{" "}
              <strong className="text-black dark:text-white">Book</strong> to get started.
            </p>
            <Button
              color="primary"
              radius="full"
              size="sm"
              className="mt-5 px-6 font-semibold"
              onPress={closeCart}
            >
              Browse Events
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Selected Events */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Your Route ({items.length} seat{items.length === 1 ? "" : "s"})
              </p>
              <div className="divide-y divide-slate-100 dark:divide-white/10 border border-light dark:border-white/10 rounded-xl overflow-hidden">
                {items.map((item) => (
                  <div
                    key={`${item.eventDateId}-${item.hubSlotId}`}
                    className="px-3.5 py-3 flex items-start justify-between gap-3 bg-white dark:bg-slate-900"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-black dark:text-white">
                          {item.eventName}
                        </p>
                        {item.groupSize && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-eminence dark:bg-slate-800 text-primary dark:text-accent">
                            Group of {item.groupSize}
                          </span>
                        )}
                        {item.joinGroupCode && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-eminence dark:bg-slate-800 text-primary dark:text-accent">
                            Joining {item.joinGroupCode}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {formatLagosDateTime(item.startsAt)} · {item.hubName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Pickup {formatLagosTime(item.estimatedPickupFrom)}–
                        {formatLagosTime(item.estimatedPickupTo)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-black dark:text-white">
                        {formatKobo(item.priceKobo)}
                      </span>
                      {!directItem && (
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.hubSlotId, item.eventDateId)}
                          className="p-1.5 rounded-lg text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          title="Remove from route"
                        >
                          <FaTrash size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Passenger Details (Pre-filled and directly editable) */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Passenger Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    placeholder="Your full name"
                    value={contactName}
                    onChange={(e) => {
                      prefilledContactRef.current.name = true;
                      setContactName(e.target.value);
                    }}
                    className={fieldCls}
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+2348012345678"
                    value={contactPhone}
                    onChange={(e) => {
                      prefilledContactRef.current.phone = true;
                      setContactPhone(e.target.value);
                    }}
                    className={fieldCls}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Company Quota */}
            {userType === "client_company_staff" && availableQuotaKobo > 0 && (
              <div className="border border-light dark:border-white/10 rounded-xl p-3.5 space-y-2 bg-eminence/40 dark:bg-slate-800/40">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-black dark:text-white">
                    Company Quota · Available {formatKobo(availableQuotaKobo)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuotaNaira(
                        String(Math.floor(Math.min(availableQuotaKobo, grossTotalKobo) / 100))
                      )
                    }
                    className="font-semibold text-primary dark:text-accent hover:underline cursor-pointer"
                  >
                    Use Max
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={Math.floor(Math.min(availableQuotaKobo, grossTotalKobo) / 100)}
                  value={quotaNaira}
                  onChange={(e) => setQuotaNaira(e.target.value)}
                  placeholder="Amount in ₦ to apply"
                  className={fieldCls}
                />
              </div>
            )}

            {/* Payment Option */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Payment Option
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentType("full")}
                  className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                    paymentType === "full"
                      ? "border-primary bg-eminence dark:bg-slate-800 ring-1 ring-primary"
                      : "border-light dark:border-white/10 bg-white dark:bg-slate-900"
                  }`}
                >
                  <p className="text-sm font-semibold text-black dark:text-white">Pay in Full</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {formatKobo(netAfterQuotaKobo)} now
                  </p>
                </button>

                {canSplitByRole && (
                  <button
                    type="button"
                    disabled={!canUseSplitPay}
                    onClick={() => setPaymentType("split_pay")}
                    className={`p-3.5 rounded-xl border text-left transition ${
                      paymentType === "split_pay"
                        ? "border-primary bg-eminence dark:bg-slate-800 ring-1 ring-primary"
                        : "border-light dark:border-white/10 bg-white dark:bg-slate-900"
                    } ${!canUseSplitPay ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <p className="text-sm font-semibold text-black dark:text-white">
                      Split Pay (30% now)
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {splitClosed36h
                        ? "Closed within 36h of event"
                        : distinctEvents > maxSplitEvents
                          ? `Max ${maxSplitEvents} event(s)`
                          : `${formatKobo(splitUpfrontDueKobo)} now · ${
                              splitInstalments.length === 2 ? "2 × 35%" : "70%"
                            } on salary day`}
                    </p>
                  </button>
                )}
              </div>
            </div>

            {/* Non-client Verification */}
            {needsVerification && (
              <div className="border border-light dark:border-white/10 rounded-xl p-4 space-y-3 bg-eminence/40 dark:bg-slate-800/40">
                {verificationStatus === "pending" || verifySubmitted ? (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-black dark:text-white">
                      Verification Under Review
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">
                      We&apos;ll confirm within 12 hours by email. You can switch to Pay in Full
                      anytime.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyUpload} className="space-y-3 text-xs">
                    <p className="font-semibold text-black dark:text-white">
                      Quick Split Pay Verification
                    </p>
                    {verificationStatus === "rejected" && rejectionReason && (
                      <p className="text-red-600">Rejected: {rejectionReason}</p>
                    )}
                    <input
                      type="text"
                      placeholder="Employer name"
                      value={employerName}
                      onChange={(e) => setEmployerName(e.target.value)}
                      className={fieldCls}
                      required
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="border border-dashed border-light dark:border-white/20 bg-white dark:bg-slate-900 rounded-lg p-2.5 cursor-pointer flex items-center gap-2">
                        <FaFileUpload className="text-primary shrink-0" />
                        <span className="truncate">{idFront?.name || "ID Front"}</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => setIdFront(e.target.files?.[0] || null)}
                        />
                      </label>
                      <label className="border border-dashed border-light dark:border-white/20 bg-white dark:bg-slate-900 rounded-lg p-2.5 cursor-pointer flex items-center gap-2">
                        <FaFileUpload className="text-primary shrink-0" />
                        <span className="truncate">{idBack?.name || "ID Back"}</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => setIdBack(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                    <label className="border border-dashed border-light dark:border-white/20 bg-white dark:bg-slate-900 rounded-lg p-2.5 cursor-pointer flex items-center gap-2">
                      <FaFileUpload className="text-primary shrink-0" />
                      <span className="truncate">
                        {statementPdf?.name || "3-Month Bank Statement (PDF)"}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) => setStatementPdf(e.target.files?.[0] || null)}
                      />
                    </label>
                    <input
                      type="password"
                      placeholder="PDF password (optional)"
                      value={statementPassword}
                      onChange={(e) => setStatementPassword(e.target.value)}
                      className={fieldCls}
                    />
                    <Button
                      type="submit"
                      size="sm"
                      color="primary"
                      radius="full"
                      isLoading={submittingVerify}
                    >
                      Submit Verification
                    </Button>
                  </form>
                )}
              </div>
            )}

            {/* Simple Split Pay Salary Day Verification */}
            {paymentType === "split_pay" && canUseSplitPay && !needsVerification && (
              <div className="border border-light dark:border-white/10 rounded-xl p-4 space-y-3 bg-eminence/30 dark:bg-slate-800/30">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-black dark:text-white">Split Pay Schedule</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    Balance:{" "}
                    <strong className="text-black dark:text-white">
                      {formatKobo(splitRemainingKobo)}
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {splitInstalments.map((inst) => (
                    <div
                      key={inst.num}
                      className="flex-1 min-w-[130px] bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-lg px-3 py-2"
                    >
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Instalment {inst.num} ({inst.pct}% · {inst.days}d)
                      </p>
                      <p className="font-semibold text-black dark:text-white">
                        {formatKobo(inst.amountKobo)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                    Salary Day of Month (1–31)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      placeholder="e.g. 25"
                      value={salaryDay}
                      onChange={(e) => setSalaryDay(e.target.value.replace(/\D/g, "").slice(0, 2))}
                      className={`${fieldCls} pr-9 ${!isSalaryDayValid ? "!border-red-400" : ""}`}
                      required
                    />
                    {isSalaryDayValid && (
                      <FaCheckCircle
                        size={14}
                        className="text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2"
                      />
                    )}
                  </div>
                  {isSalaryDayValid ? (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      Verified: {formatOrdinalDay(parsedSalaryDay)} of the month
                      {parsedSalaryDay >= 29 ? " (or last day on shorter months)" : ""}
                    </p>
                  ) : (
                    <p className="text-[11px] text-red-600">Enter a valid day between 1 and 31</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {!activeCheckout && items.length > 0 && (
        <div className="px-5 md:px-6 py-4 border-t border-light dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 flex-shrink-0">
          <div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {paymentType === "split_pay" ? "30% Upfront Due Now" : "Total Due Now"}
            </p>
            <p className="text-lg font-bold text-black dark:text-white">
              {formatKobo(amountDueNowKobo)}
            </p>
          </div>
          <Button
            color="primary"
            radius="full"
            size="md"
            className="px-6 font-semibold"
            isLoading={submittingCheckout}
            isDisabled={needsVerification || (paymentType === "split_pay" && !isSalaryDayValid)}
            onPress={handleCreateCheckout}
          >
            Continue to Payment
          </Button>
        </div>
      )}
    </div>
  );

  if (!standalone) return drawerContent;

  return (
    <div className="relative z-[80]">
      <div onClick={closeCart} className="main-overlay block" />
      <div
        style={{ overscrollBehavior: "contain" }}
        className="slideUp no-scrollbar bg-white dark:bg-slate-900 border-l border-transparent dark:border-white/10 h-full max-h-full rounded-t-lg md:rounded-r-none md:rounded-tl-[24px] md:rounded-bl-[24px] block translate-y-0 md:translate-x-0 transition duration-300 ease-in-out overflow-hidden overscroll-contain"
      >
        {drawerContent}
      </div>
    </div>
  );
}
