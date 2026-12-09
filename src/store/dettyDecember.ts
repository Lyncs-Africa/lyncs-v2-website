"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isEventDateCutoffPassed } from "../lib/api/dettyDecember";

export interface DettyUser {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  phoneVerified?: boolean;
  phoneVerificationRequired?: boolean;
  profile?: {
    name?: string;
    phone?: string | null;
    phoneVerified?: boolean;
    phoneVerificationRequired?: boolean;
  };
  userType?: "individual" | "client_company_staff" | "non_client_staff";
  companyName?: string | null;
  activeQuotaKobo?: number;
  availableQuotaKobo?: number;
  refundBankAccount?: {
    bankName: string;
    bankCode?: string;
    accountNumber: string;
    accountName: string;
  } | null;
}

export const isPhoneOtpRequired = (user?: DettyUser | null): boolean => {
  if (!user) return false;
  const required = Boolean(
    user.phoneVerificationRequired ?? user.profile?.phoneVerificationRequired ?? false
  );
  return required && !user.phoneVerified && !user.profile?.phoneVerified;
};

export interface RouteCartItem {
  eventId: number | string;
  eventName: string;
  eventDateId: number | string;
  startsAt: string;
  cutoffAt?: string | null;
  cutoffProcessedAt?: string | null;
  hubSlotId: number | string;
  hubName: string;
  hubAddress?: string | null;
  priceKobo: number;
  estimatedPickupFrom?: string | null;
  estimatedPickupTo?: string | null;
  groupSize?: 4 | 6;
  joinGroupCode?: string;
}

interface DettyStoreState {
  token: string | null;
  user: DettyUser | null;
  cartItems: RouteCartItem[];
  cartOpen: boolean;
  directItem: RouteCartItem | null;
  authModalOpen: boolean;
  pendingAfterAuth: (() => void) | null;

  // SlideUpModal state (exact mirror of CarStore / DashboardLayout Modal)
  slideUpOpen: boolean;
  activeModal: "event-detail" | "checkout" | null;
  selectedEvent: any | null;
  selectedEventDate: any | null;
  selectedHubSlot: any | null;

  setAuth: (token: string, user: DettyUser) => void;
  updateUser: (patch: Partial<DettyUser>) => void;
  logout: () => void;

  openAuthModal: (afterAuth?: () => void) => void;
  closeAuthModal: () => void;

  openEventModal: (event: any, eventDate?: any, hubSlot?: any) => void;
  closeSlideUp: () => void;

  addToCart: (item: RouteCartItem) => { added: boolean; reason?: string };
  removeFromCart: (hubSlotId: number | string, eventDateId: number | string) => void;
  clearCart: () => void;
  pruneExpired: () => RouteCartItem[];
  openCart: () => void;
  openDirectCheckout: (item: RouteCartItem) => void;
  closeCart: () => void;
}

export const useDettyStore = create<DettyStoreState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      cartItems: [],
      cartOpen: false,
      directItem: null,
      authModalOpen: false,
      pendingAfterAuth: null,

      slideUpOpen: false,
      activeModal: null,
      selectedEvent: null,
      selectedEventDate: null,
      selectedHubSlot: null,

      setAuth: (token, user) => set({ token, user }),
      updateUser: (patch) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : null,
        })),
      logout: () =>
        set({
          token: null,
          user: null,
          cartOpen: false,
          directItem: null,
          slideUpOpen: false,
          activeModal: null,
        }),

      openAuthModal: (afterAuth) =>
        set({ authModalOpen: true, pendingAfterAuth: afterAuth || null }),
      closeAuthModal: () => set({ authModalOpen: false, pendingAfterAuth: null }),

      openEventModal: (event, eventDate = null, hubSlot = null) =>
        set({
          selectedEvent: event,
          selectedEventDate: eventDate,
          selectedHubSlot: hubSlot,
          activeModal: "event-detail",
          slideUpOpen: true,
          cartOpen: false,
          directItem: null,
        }),

      closeSlideUp: () =>
        set({
          slideUpOpen: false,
          activeModal: null,
          cartOpen: false,
          directItem: null,
          selectedEvent: null,
          selectedEventDate: null,
          selectedHubSlot: null,
        }),

      addToCart: (item) => {
        const current = get().cartItems;
        const exists = current.some(
          (x) =>
            String(x.hubSlotId) === String(item.hubSlotId) &&
            String(x.eventDateId) === String(item.eventDateId)
        );
        if (exists) return { added: false, reason: "already_in_cart" };
        set({ cartItems: [...current, item] });
        return { added: true };
      },

      removeFromCart: (hubSlotId, eventDateId) =>
        set((state) => ({
          cartItems: state.cartItems.filter(
            (x) =>
              !(
                String(x.hubSlotId) === String(hubSlotId) &&
                String(x.eventDateId) === String(eventDateId)
              )
          ),
        })),

      clearCart: () => set({ cartItems: [] }),

      pruneExpired: () => {
        const current = get().cartItems;
        const expired: RouteCartItem[] = [];
        const active: RouteCartItem[] = [];
        current.forEach((item) => {
          if (
            isEventDateCutoffPassed({
              cutoffAt: item.cutoffAt,
              cutoffProcessedAt: item.cutoffProcessedAt,
              startsAt: item.startsAt,
            })
          ) {
            expired.push(item);
          } else {
            active.push(item);
          }
        });
        if (expired.length > 0) set({ cartItems: active });
        return expired;
      },

      openCart: () => {
        const { token, user } = get();
        if (!token || isPhoneOtpRequired(user)) {
          set({
            authModalOpen: true,
            pendingAfterAuth: () =>
              set({
                cartOpen: true,
                directItem: null,
                activeModal: "checkout",
                slideUpOpen: true,
              }),
          });
          return;
        }
        set({
          cartOpen: true,
          directItem: null,
          activeModal: "checkout",
          slideUpOpen: true,
        });
      },

      openDirectCheckout: (item) => {
        const { token, user } = get();
        if (!token || isPhoneOtpRequired(user)) {
          set({
            authModalOpen: true,
            pendingAfterAuth: () =>
              set({
                cartOpen: true,
                directItem: item,
                activeModal: "checkout",
                slideUpOpen: true,
              }),
          });
          return;
        }
        set({
          cartOpen: true,
          directItem: item,
          activeModal: "checkout",
          slideUpOpen: true,
        });
      },

      closeCart: () =>
        set({
          cartOpen: false,
          directItem: null,
          slideUpOpen: false,
          activeModal: null,
        }),
    }),
    {
      name: "lyncs-detty-website-store",
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        cartItems: state.cartItems,
      }),
    }
  )
);
