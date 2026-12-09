"use client";

import React, { useEffect, useState } from "react";
import { PhoneInput } from "react-international-phone";
import { IoIosCloseCircleOutline } from "react-icons/io";
import { FcGoogle } from "react-icons/fc";
import { FaShieldAlt } from "react-icons/fa";
import { toast } from "react-toastify";
import { isPhoneOtpRequired, useDettyStore } from "../../store/dettyDecember";
import {
  API_ORIGIN,
  PUBLIC_DETTY_BASE,
  sendPhoneOtp,
  signInWithGoogle,
  verifyPhoneOtp,
} from "../../lib/api/dettyDecember";

/**
 * Feature 1: Sign in with Google + First-time Phone OTP verification.
 * Returns the user straight back to their event page, group link, or cart without losing place.
 */
export default function DettyAuthModal() {
  const {
    token,
    user,
    authModalOpen,
    pendingAfterAuth,
    setAuth,
    updateUser,
    closeAuthModal,
  } = useDettyStore();

  const [step, setStep] = useState<"google" | "phone">("google");
  const [phone, setPhone] = useState("+234");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authModalOpen) {
      setOtp("");
      setOtpSent(false);
      return;
    }
    if (token && user && isPhoneOtpRequired(user)) {
      setStep("phone");
      if (user.phone) setPhone(user.phone);
    } else {
      setStep("google");
    }
  }, [authModalOpen, token, user]);

  // Listen for OAuth popup / redirect completion message if backend returns token via postMessage
  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.data?.type === "LYNCS_GOOGLE_AUTH_SUCCESS") {
        const { token: t, user: u, idToken } = event.data;
        if (t && u) {
          setAuth(t, u);
          if (!isPhoneOtpRequired(u)) {
            const cb = pendingAfterAuth;
            closeAuthModal();
            cb?.();
          } else {
            setStep("phone");
          }
        } else if (idToken) {
          try {
            setLoading(true);
            const res = await signInWithGoogle({
              idToken,
              redirectPath: window.location.pathname,
            });
            const data = res?.data ?? res;
            setAuth(data.token, data.user);
            if (!isPhoneOtpRequired(data.user)) {
              const cb = pendingAfterAuth;
              closeAuthModal();
              cb?.();
            } else {
              setStep("phone");
            }
          } catch (err: any) {
            toast.error(err?.message || "Google sign-in failed");
          } finally {
            setLoading(false);
          }
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setAuth, pendingAfterAuth, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleContinueWithGoogle = () => {
    const redirectUri = encodeURIComponent(window.location.href);
    window.location.href = `${API_ORIGIN}${PUBLIC_DETTY_BASE}/auth/google/start?redirect=${redirectUri}`;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error("Please sign in with Google first");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      toast.error("Enter a valid phone number");
      return;
    }
    try {
      setLoading(true);
      await sendPhoneOtp(phone.trim(), token);
      setOtpSent(true);
      toast.success("OTP sent to your phone!");
    } catch (err: any) {
      toast.error(err?.message || "Could not send verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (otp.trim().length < 4) {
      toast.error("Enter the OTP code sent to your phone");
      return;
    }
    try {
      setLoading(true);
      const res = await verifyPhoneOtp(phone.trim(), otp.trim(), token);
      const data = res?.data ?? res;
      updateUser({
        phone: phone.trim(),
        phoneVerified: true,
        userType: data?.userType || user?.userType || "individual",
        companyName: data?.companyName ?? user?.companyName,
      });
      toast.success("Phone verified! Returning you to checkout.");
      const cb = pendingAfterAuth;
      closeAuthModal();
      cb?.();
    } catch (err: any) {
      toast.error(err?.message || "Invalid or expired OTP");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-[24px] max-w-md w-full overflow-hidden shadow-2xl p-4 space-y-5">
        <div className="flex items-center gap-2 justify-center rounded-[20px] bg-eminence dark:bg-slate-800/60 border border-light dark:border-white/10 text-center p-4 relative">
          <button
            type="button"
            onClick={closeAuthModal}
            className="text-black dark:text-white top-3.5 left-3.5 absolute cursor-pointer"
            aria-label="Close sign in"
          >
            <IoIosCloseCircleOutline className="text-black dark:text-white" size={26} />
          </button>
          <h3 className="text-18px font-[600] text-black dark:text-white px-7">
            {step === "google" ? "Sign in to book" : "Verify your phone"}
          </h3>
        </div>

        <div className="px-2 pb-2 space-y-5">
          {step === "google" ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Sign in with Google to reserve seats, access your route cart, or join a group.
                We&apos;ll automatically check if your email or phone is on a Lyncs client-company
                staff list for company quota and split-pay benefits.
              </p>

              <button
                type="button"
                disabled={loading}
                onClick={handleContinueWithGoogle}
                className="w-full flex items-center justify-center gap-3 rounded-full border border-slate-300 dark:border-white/20 bg-white dark:bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <FcGoogle size={20} />
                <span>{loading ? "Signing in..." : "Continue with Google"}</span>
              </button>

              <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
                <FaShieldAlt className="text-emerald-600" />
                You&apos;ll return straight back to this page after signing in.
              </p>
            </>
          ) : (
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                First sign-in only: add and verify your phone number so drivers and customer reps
                can reach you on event day.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phone Number
                </label>
                <PhoneInput
                  defaultCountry="ng"
                  value={phone}
                  onChange={setPhone}
                  disabled={otpSent}
                  inputClassName="!w-full !h-11 !text-sm !rounded-r-xl !border-slate-200 dark:!bg-slate-800 dark:!text-white"
                />
              </div>

              {otpSent && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Verification Code (OTP)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    placeholder="Enter 6-digit code"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:border-primary"
                    required
                  />
                  <div className="flex justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                      }}
                      className="text-slate-500 hover:underline"
                    >
                      Change number
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSendOtp}
                      className="text-primary dark:text-blue-400 font-semibold hover:underline"
                    >
                      Resend OTP
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-primary dark:bg-[#2D419A] text-white py-3 text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
              >
                {loading
                  ? "Please wait..."
                  : otpSent
                  ? "Verify & Continue"
                  : "Send Verification Code"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
