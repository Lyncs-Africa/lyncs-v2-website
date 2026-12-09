"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FaBus,
  FaCalendarAlt,
  FaChevronLeft,
  FaChevronRight,
  FaList,
  FaMapMarkerAlt,
  FaRegClock,
  FaShoppingCart,
} from "react-icons/fa";
import { ToastContainer } from "react-toastify";
import { Button, Tabs, Tab } from "../../../components/ui/HeroUI.jsx";
import { isPhoneOtpRequired, useDettyStore } from "../../../store/dettyDecember";
import DettyAuthModal from "../../../components/detty-december/DettyAuthModal";
import DettySlideUpModal from "../../../components/detty-december/DettySlideUpModal";
import DettyMyTripsView from "../../../components/detty-december/DettyMyTripsView";
import {
  fetchDettyMe,
  fetchEventCategories,
  fetchPublishedEvents,
  formatKobo,
  formatLagosTime,
  isEventDateCutoffPassed,
  isoToLagosDate,
} from "../../../lib/api/dettyDecember";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EVENT_COLORS = [
  { bg: "bg-pink-50 dark:bg-pink-950/30", text: "text-pink-700 dark:text-pink-300", border: "border-pink-200 dark:border-pink-500/30", dot: "bg-pink-400", leftBorder: "border-l-pink-400" },
  { bg: "bg-green-50 dark:bg-green-950/30", text: "text-green-700 dark:text-green-300", border: "border-green-200 dark:border-green-500/30", dot: "bg-green-400", leftBorder: "border-l-green-400" },
  { bg: "bg-purple-50 dark:bg-purple-950/30", text: "text-purple-700 dark:text-purple-300", border: "border-purple-200 dark:border-purple-500/30", dot: "bg-purple-400", leftBorder: "border-l-purple-400" },
  { bg: "bg-orange-50 dark:bg-orange-950/30", text: "text-orange-700 dark:text-orange-300", border: "border-orange-200 dark:border-orange-500/30", dot: "bg-orange-400", leftBorder: "border-l-orange-400" },
  { bg: "bg-blue-50 dark:bg-blue-950/30", text: "text-blue-700 dark:text-blue-300", border: "border-blue-200 dark:border-blue-500/30", dot: "bg-blue-400", leftBorder: "border-l-blue-400" },
  { bg: "bg-teal-50 dark:bg-teal-950/30", text: "text-teal-700 dark:text-teal-300", border: "border-teal-200 dark:border-teal-500/30", dot: "bg-teal-400", leftBorder: "border-l-teal-400" },
];

const addDays = (dateStr: string, n: number) => {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};

const getLowestPriceKobo = (eventDate: any) => {
  const prices = (eventDate?.hubSlots ?? [])
    .filter((h: any) => h.flag !== "cancelled")
    .map((h: any) => Number(h.priceKobo ?? 0))
    .filter((p: number) => p > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
};

// ---------------------------------------------------------------------------
// Single calendar cell (exact mirror of Event.jsx CalendarCell)
// ---------------------------------------------------------------------------
function CalendarCell({
  day,
  dateStr,
  dayEntries,
  isPast,
  isToday,
  colorMap,
  onEventClick,
  onMoreClick,
}: {
  day: number;
  dateStr: string;
  dayEntries: any[];
  isPast: boolean;
  isToday: boolean;
  colorMap: Record<string, (typeof EVENT_COLORS)[number]>;
  onEventClick: (event: any, eventDate: any, hubSlot: any) => void;
  onMoreClick: (dateStr: string) => void;
}) {
  return (
    <div
      className={`relative border-b border-r border-light dark:border-white/10 min-h-[110px] p-1.5 transition-colors ${isPast ? "bg-eminence/70 dark:bg-slate-900/60" : "bg-white dark:bg-slate-950"
        }`}
    >
      <div className="mb-1">
        {isToday ? (
          <span className="w-5 h-5 bg-primary dark:bg-[#2D419A] text-white rounded-full inline-flex items-center justify-center text-[10px] font-bold">
            {day}
          </span>
        ) : (
          <span
            className={`text-12px font-medium ${isPast ? "text-slate-300 dark:text-slate-600" : "text-slate-500 dark:text-slate-400"
              }`}
          >
            {day}
          </span>
        )}
      </div>

      {/* Desktop event chips (lists every hub slot just like /events) */}
      <div className="space-y-0.5 hidden md:block">
        {dayEntries.slice(0, 2).map((entry, i) => {
          const { entryKey, event, eventDate, hubSlot, timeLabel } = entry;
          const closed = isEventDateCutoffPassed(eventDate);
          const color =
            colorMap[entryKey] ?? colorMap[event.id] ?? EVENT_COLORS[i % EVENT_COLORS.length];
          const subtitle = closed
            ? "Bookings closed"
            : hubSlot
              ? `${timeLabel} · ${hubSlot.hubName} · ${formatKobo(hubSlot.priceKobo)}`
              : `${timeLabel} · ${(event.venueName || "").split(",")[0]}`;
          return (
            <button
              key={entryKey ?? `${event.id}-${eventDate.id}-${i}`}
              type="button"
              onClick={() => onEventClick(event, eventDate, hubSlot)}
              className={`w-full text-left rounded-md border px-1.5 py-1 transition hover:opacity-75 cursor-pointer ${closed
                ? "bg-eminence dark:bg-slate-900 border-light dark:border-white/10 opacity-70"
                : `${color.bg} ${color.border}`
                }`}
            >
              <p
                className={`text-[11px] font-semibold truncate leading-tight ${closed ? "text-slate-500" : color.text
                  }`}
              >
                {event.name}
              </p>
              <p
                className={`text-[10px] truncate leading-tight ${closed ? "text-red-500 font-medium" : `opacity-80 ${color.text}`
                  }`}
              >
                {subtitle}
              </p>
            </button>
          );
        })}
        {dayEntries.length > 2 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoreClick(dateStr);
            }}
            className="text-[10px] text-primary dark:text-accent font-semibold pl-1 hover:underline cursor-pointer"
          >
            +{dayEntries.length - 2} more
          </button>
        )}
      </div>

      {/* Mobile dots */}
      <div className="flex flex-wrap gap-0.5 md:hidden">
        {dayEntries.slice(0, 3).map((entry, i) => {
          const { entryKey, event, eventDate, hubSlot } = entry;
          const color =
            colorMap[entryKey] ?? colorMap[event.id] ?? EVENT_COLORS[i % EVENT_COLORS.length];
          return (
            <span
              key={entryKey ?? `${event.id}-${eventDate.id}-${i}`}
              onClick={() => onEventClick(event, eventDate, hubSlot)}
              className={`w-2 h-2 rounded-full cursor-pointer ${color.dot}`}
            />
          );
        })}
        {dayEntries.length > 3 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoreClick(dateStr);
            }}
            className="text-[9px] text-primary dark:text-accent font-semibold"
          >
            +{dayEntries.length - 3}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Horizontal 7-day strip (exact mirror of Event.jsx DayStrip)
// ---------------------------------------------------------------------------
function DayStrip({
  stripAnchor,
  selectedDate,
  onSelectDate,
  onShift,
  eventsByDate,
}: {
  stripAnchor: string;
  selectedDate: string;
  onSelectDate: (d: string) => void;
  onShift: (days: number) => void;
  eventsByDate: Record<string, any[]>;
}) {
  const todayStr = new Date().toISOString().split("T")[0];
  const days = Array.from({ length: 7 }, (_, i) => addDays(stripAnchor, i));

  return (
    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-light dark:border-white/10 rounded-xl px-1 py-2">
      <button
        type="button"
        onClick={() => onShift(-7)}
        className="p-2 rounded-lg hover:bg-eminence dark:hover:bg-white/5 transition text-slate-400 shrink-0 cursor-pointer"
      >
        <FaChevronLeft size={11} />
      </button>

      <div className="flex-1 flex justify-between">
        {days.map((dateStr) => {
          const d = new Date(dateStr + "T00:00:00");
          const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
          const dayNum = d.getDate();
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayStr;
          const hasEvts = (eventsByDate[dateStr]?.length ?? 0) > 0;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className="flex flex-col items-center gap-1 py-1 px-1.5 rounded-xl transition flex-1 hover:bg-eminence dark:hover:bg-white/5 cursor-pointer"
            >
              <span
                className={`text-[9px] font-semibold uppercase tracking-wide ${isSelected ? "text-primary dark:text-accent" : "text-slate-400"
                  }`}
              >
                {dayName}
              </span>
              <span
                className={`w-7 h-7 flex items-center justify-center rounded-full text-14px font-bold transition ${isSelected
                  ? "bg-primary dark:bg-[#2D419A] text-white"
                  : isToday
                    ? "text-primary dark:text-accent"
                    : "text-slate-800 dark:text-slate-200"
                  }`}
              >
                {dayNum}
              </span>
              <span
                className={`w-1 h-1 rounded-full ${hasEvts
                  ? isSelected
                    ? "bg-primary dark:bg-accent"
                    : "bg-slate-300 dark:bg-slate-600"
                  : "bg-transparent"
                  }`}
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onShift(7)}
        className="p-2 rounded-lg hover:bg-eminence dark:hover:bg-white/5 transition text-slate-400 shrink-0 cursor-pointer"
      >
        <FaChevronRight size={11} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule View: 7-day strip + 3-column grid of cards (exact mirror of Event.jsx)
// ---------------------------------------------------------------------------
function ScheduleView({
  scheduleDate,
  stripAnchor,
  eventsByDate,
  colorMap,
  onBack,
  onSelectDate,
  onShift,
  onEventClick,
}: {
  scheduleDate: string;
  stripAnchor: string;
  eventsByDate: Record<string, any[]>;
  colorMap: Record<string, (typeof EVENT_COLORS)[number]>;
  onBack: () => void;
  onSelectDate: (d: string) => void;
  onShift: (days: number) => void;
  onEventClick: (event: any, eventDate: any, hubSlot: any) => void;
}) {
  const dayEntries = eventsByDate[scheduleDate] ?? [];

  const monthLabel = new Date(scheduleDate + "T00:00:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const fullDateLabel = new Date(scheduleDate + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-14px text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition font-medium cursor-pointer"
        >
          <FaChevronLeft size={10} />
          Month
        </button>
        <span className="text-14px font-bold text-slate-900 dark:text-white">{monthLabel}</span>
        <div className="w-12" />
      </div>

      <DayStrip
        stripAnchor={stripAnchor}
        selectedDate={scheduleDate}
        onSelectDate={onSelectDate}
        onShift={onShift}
        eventsByDate={eventsByDate}
      />

      <div className="flex items-center justify-between pt-1">
        <p className="text-14px font-semibold text-slate-900 dark:text-white">{fullDateLabel}</p>
        {dayEntries.length > 0 && (
          <span className="text-12px text-slate-400">
            {dayEntries.length} event{dayEntries.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {dayEntries.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-light dark:border-white/15 rounded-xl space-y-2">
          <p className="text-14px text-slate-400">No events on this day</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {dayEntries.map((entry, idx) => {
            const { entryKey, event, eventDate, hubSlot, timeLabel, eventStartLabel } = entry;
            const color =
              colorMap[entryKey] ?? colorMap[event.id] ?? EVENT_COLORS[idx % EVENT_COLORS.length];
            const activeHubs = (eventDate.hubSlots ?? []).filter((h: any) => h.flag !== "cancelled");
            const lowestKobo = hubSlot
              ? Number(hubSlot.priceKobo ?? 0)
              : getLowestPriceKobo(eventDate);
            const cutoffPassed = isEventDateCutoffPassed(eventDate);

            return (
              <button
                key={entryKey ?? `${event.id}-${eventDate.id}-${idx}`}
                type="button"
                onClick={() => onEventClick(event, eventDate, hubSlot)}
                className={`text-left rounded-xl bg-white dark:bg-slate-900 border border-light dark:border-white/10 border-l-4 shadow-xs hover:shadow-md transition cursor-pointer ${color.leftBorder}`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <p className="text-14px font-bold text-slate-900 dark:text-white leading-snug flex-1 min-w-0">
                      {event.name}
                    </p>
                    <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-eminence dark:bg-slate-800 text-slate-500 dark:text-slate-300 border border-light dark:border-white/10">
                      {(event.dates?.length ?? 1) > 1 ? "Recurring" : "One-time"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-12px text-slate-500 dark:text-slate-400">
                      <FaRegClock size={10} className="shrink-0 text-slate-400" />
                      {hubSlot ? `Pickup ${timeLabel} · Event ${eventStartLabel}` : timeLabel}
                    </span>
                    <span className="flex items-center gap-1.5 text-12px text-slate-500 dark:text-slate-400">
                      <FaMapMarkerAlt size={10} className="shrink-0 text-slate-400" />
                      <span className="truncate">{(event.venueName || "").split(",")[0]}</span>
                    </span>
                  </div>
                </div>

                <div className="border-t border-light dark:border-white/10 px-4 py-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-12px text-slate-400 truncate">
                    <FaBus size={10} className="shrink-0" />
                    <span className="truncate">
                      {hubSlot
                        ? hubSlot.hubName
                        : activeHubs.length === 0
                          ? "No locations"
                          : `${activeHubs.length} location${activeHubs.length !== 1 ? "s" : ""}`}
                    </span>
                  </span>
                  {cutoffPassed ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/50 text-red-500 shrink-0">
                      Closed
                    </span>
                  ) : lowestKobo !== null ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-50 dark:bg-emerald-950/50 text-green-600 dark:text-emerald-400 shrink-0">
                      {hubSlot ? formatKobo(lowestKobo) : `From ${formatKobo(lowestKobo)}`}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Public Detty December Page (exact mirror of EventPageView + Event.jsx)
// ---------------------------------------------------------------------------
export default function DettyDecemberEventsPage() {
  const {
    token,
    cartItems,
    setAuth,
    openCart,
    openAuthModal,
    openEventModal,
  } = useDettyStore();

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const [activeTab, setActiveTab] = useState<"event" | "my-trips">("event");
  const [month, setMonth] = useState(today.getMonth());
  const [year, setYear] = useState(today.getFullYear());
  const [view, setView] = useState<"month" | "schedule">("month");
  const [scheduleDate, setScheduleDate] = useState(todayStr);
  const [stripAnchor, setStripAnchor] = useState(addDays(todayStr, -3));
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  // Complete Google OAuth redirect handoff if ?dettyToken=... is present
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const incomingToken = params.get("dettyToken");
    if (incomingToken) {
      fetchDettyMe(incomingToken)
        .then((res) => {
          const u = res?.data ?? res;
          setAuth(incomingToken, u);
          params.delete("dettyToken");
          const clean = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""
            }`;
          window.history.replaceState({}, "", clean);
          if (isPhoneOtpRequired(u)) openAuthModal();
        })
        .catch(() => { });
    }
  }, [setAuth, openAuthModal]);

  const { data: eventsRes, isLoading } = useQuery({
    queryKey: ["detty-public-events", token],
    queryFn: () => fetchPublishedEvents({ page: 1, limit: 50 }, token),
  });

  const { data: catRes } = useQuery({
    queryKey: ["detty-public-categories"],
    queryFn: () => fetchEventCategories(),
  });

  const rawEvents: any[] = useMemo(() => {
    if (Array.isArray(eventsRes?.data?.rows)) return eventsRes.data.rows;
    if (Array.isArray(eventsRes?.data?.events)) return eventsRes.data.events;
    if (Array.isArray(eventsRes?.data)) return eventsRes.data;
    if (Array.isArray(eventsRes?.rows)) return eventsRes.rows;
    return [];
  }, [eventsRes]);

  const categories: any[] = useMemo(() => {
    if (Array.isArray(catRes?.data?.rows)) return catRes.data.rows;
    if (Array.isArray(catRes?.data)) return catRes.data;
    return [];
  }, [catRes]);

  const toggleCategory = (id: string | number) => {
    const sid = String(id);
    setSelectedCategoryIds((prev) =>
      prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
    );
  };

  const events = useMemo(() => {
    if (selectedCategoryIds.length === 0) return rawEvents;
    return rawEvents.filter((ev) => {
      const evCatIds = [
        ...(Array.isArray(ev.categoryIds) ? ev.categoryIds.map(String) : []),
        ...(Array.isArray(ev.categories) ? ev.categories.map((c: any) => String(c.id ?? c)) : []),
      ];
      return selectedCategoryIds.some((cid) => evCatIds.includes(cid));
    });
  }, [rawEvents, selectedCategoryIds]);

  // Exact same entry expansion as Event.jsx (lists EVERY hubSlot on its date!)
  const { eventsByDate, colorMap, firstEventDateStr } = useMemo(() => {
    const map: Record<string, any[]> = {};
    const colors: Record<string, (typeof EVENT_COLORS)[number]> = {};
    let colorIndex = 0;
    let earliest: string | null = null;

    events.forEach((event) => {
      colors[event.id] = EVENT_COLORS[colorIndex % EVENT_COLORS.length];
      (event.dates ?? []).forEach((eventDate: any) => {
        if (eventDate.status === "cancelled") return;
        const dKey = isoToLagosDate(eventDate.startsAt);
        if (!dKey) return;
        if (!earliest || dKey < earliest) earliest = dKey;
        const slots = (eventDate.hubSlots ?? []).filter((h: any) => h.flag !== "cancelled");
        if (!map[dKey]) map[dKey] = [];

        if (slots.length > 0) {
          slots.forEach((hubSlot: any) => {
            const entryKey = `${event.id}-${eventDate.id}-${hubSlot.id}`;
            const pickupIso =
              hubSlot.confirmedPickupAt || hubSlot.estimatedPickupFrom || eventDate.startsAt;
            colors[entryKey] = EVENT_COLORS[colorIndex % EVENT_COLORS.length];
            colorIndex += 1;
            map[dKey].push({
              entryKey,
              event,
              eventDate,
              hubSlot,
              timeLabel: formatLagosTime(pickupIso),
              eventStartLabel: formatLagosTime(eventDate.startsAt),
            });
          });
        } else {
          const entryKey = `${event.id}-${eventDate.id}`;
          colors[entryKey] = EVENT_COLORS[colorIndex % EVENT_COLORS.length];
          colorIndex += 1;
          map[dKey].push({
            entryKey,
            event,
            eventDate,
            hubSlot: null,
            timeLabel: formatLagosTime(eventDate.startsAt),
            eventStartLabel: formatLagosTime(eventDate.startsAt),
          });
        }
      });
    });

    return {
      eventsByDate: map,
      colorMap: colors,
      firstEventDateStr: earliest as string | null,
    };
  }, [events]);

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const formatDate = (d: number) =>
    `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const isCellPast = (d: number) =>
    new Date(year, month, d) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const isCellToday = (d: number) =>
    d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const hasEntriesInCurrentMonth = Object.keys(eventsByDate).some((k) =>
    k.startsWith(currentMonthPrefix)
  );

  const switchToSchedule = (dateStr: string) => {
    setScheduleDate(dateStr);
    setStripAnchor(addDays(dateStr, -3));
    setView("schedule");
  };

  const handleShift = (days: number) => setStripAnchor((prev) => addDays(prev, days));

  const handleScheduleDateSelect = (dateStr: string) => {
    setScheduleDate(dateStr);
    const stripEnd = addDays(stripAnchor, 6);
    if (dateStr < stripAnchor || dateStr > stripEnd) {
      setStripAnchor(addDays(dateStr, -3));
    }
  };

  const jumpToFirstEventMonth = () => {
    if (!firstEventDateStr) return;
    const [y, m] = firstEventDateStr.split("-").map(Number);
    if (y && m) {
      setYear(y);
      setMonth(m - 1);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 relative">
      <ToastContainer position="top-right" autoClose={3500} />

      {/* Page Title */}
      <div className="mb-6">
        <h1 className="text-24px md:text-32px font-bold text-slate-900 dark:text-white tracking-tight">
          Detty December
        </h1>
        <p className="text-14px text-slate-500 dark:text-slate-400 mt-1">
          Curated Lagos event round-trip shuttles · Pick an event, date, and pickup location to book
          or subscribe to a route.
        </p>
      </div>

      {/* Exact Mirror of EventPageView Top Tabs + My Route Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Tabs
          aria-label="Detty December tabs"
          selectedKey={activeTab}
          onSelectionChange={(key: string) => setActiveTab(key as "event" | "my-trips")}
          radius="full"
          size="md"
        >
          <Tab id="event" title="Events" />
          <Tab id="my-trips" title="My Trips" />
        </Tabs>

        <div className="flex items-center gap-2.5">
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
      </div>

      {/* Active Tab Content */}
      {activeTab === "my-trips" ? (
        <DettyMyTripsView onBrowseEvents={() => setActiveTab("event")} />
      ) : view === "schedule" ? (
        <ScheduleView
          scheduleDate={scheduleDate}
          stripAnchor={stripAnchor}
          eventsByDate={eventsByDate}
          colorMap={colorMap}
          onBack={() => setView("month")}
          onSelectDate={handleScheduleDateSelect}
          onShift={handleShift}
          onEventClick={openEventModal}
        />
      ) : (
        <div>
          {/* Minimalist Calendar Header (exact Event.jsx layout) */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                className="p-2 rounded-lg hover:bg-eminence dark:hover:bg-white/5 transition text-slate-500 cursor-pointer"
                aria-label="Previous month"
              >
                <FaChevronLeft size={11} />
              </button>
              <span className="font-bold text-slate-800 dark:text-white text-16px min-w-[160px] text-center select-none">
                {MONTH_NAMES[month]} {year}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="p-2 rounded-lg hover:bg-eminence dark:hover:bg-white/5 transition text-slate-500 cursor-pointer"
                aria-label="Next month"
              >
                <FaChevronRight size={11} />
              </button>

              {!isLoading && !hasEntriesInCurrentMonth && firstEventDateStr && (
                <button
                  type="button"
                  onClick={jumpToFirstEventMonth}
                  className="ml-2 text-12px font-semibold text-primary dark:text-accent hover:underline cursor-pointer"
                >
                  Jump to next event →
                </button>
              )}
            </div>

            {/* Compact View Toggle (Month / Schedule) */}
            <div className="flex items-center bg-eminence dark:bg-slate-900 border border-light dark:border-white/10 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setView("month")}
                title="Month view"
                className={`p-1.5 rounded-md transition cursor-pointer ${view === "month"
                  ? "bg-white dark:bg-slate-800 shadow-xs text-slate-900 dark:text-white"
                  : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  }`}
              >
                <FaCalendarAlt size={13} />
              </button>
              <button
                type="button"
                onClick={() => switchToSchedule(firstEventDateStr || todayStr)}
                title="Schedule view"
                className="p-1.5 rounded-md transition cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <FaList size={13} />
              </button>
            </div>
          </div>

          {/* Calendar Grid (exact Event.jsx layout + skeleton loader) */}
          {isLoading ? (
            <div className="border border-light dark:border-white/10 rounded-xl overflow-hidden animate-pulse">
              <div className="grid grid-cols-7 bg-eminence dark:bg-slate-900 border-b border-light dark:border-white/10">
                {DAY_LABELS.map((d) => (
                  <div key={d} className="py-2.5 text-center">
                    <span className="hidden sm:inline text-12px font-semibold text-slate-400 tracking-wide">
                      {d}
                    </span>
                    <span className="sm:hidden text-12px font-semibold text-slate-400">{d[0]}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {Array.from({ length: 35 }).map((_, idx) => (
                  <div
                    key={`skel-${idx}`}
                    className="border-b border-r border-light dark:border-white/10 min-h-[110px] p-2 bg-white dark:bg-slate-950 space-y-2"
                  >
                    <div className="w-5 h-3.5 bg-slate-200 dark:bg-slate-800 rounded" />
                    {idx % 5 === 1 && (
                      <div className="space-y-1.5">
                        <div className="h-7 bg-slate-100 dark:bg-slate-900 rounded-md w-full" />
                        <div className="h-7 bg-slate-100 dark:bg-slate-900 rounded-md w-5/6" />
                      </div>
                    )}
                    {idx % 7 === 4 && (
                      <div className="h-7 bg-slate-100 dark:bg-slate-900 rounded-md w-11/12" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="border border-light dark:border-white/10 rounded-xl overflow-hidden">
              <div className="grid grid-cols-7 bg-eminence dark:bg-slate-900 border-b border-light dark:border-white/10">
                {DAY_LABELS.map((d) => (
                  <div key={d} className="py-2.5 text-center">
                    <span className="hidden sm:inline text-12px font-semibold text-slate-400 tracking-wide">
                      {d}
                    </span>
                    <span className="sm:hidden text-12px font-semibold text-slate-400">{d[0]}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {cells.map((day, idx) =>
                  day === null ? (
                    <div
                      key={`empty-${idx}`}
                      className="border-b border-r border-light dark:border-white/10 min-h-[110px] bg-eminence/50 dark:bg-slate-900/40"
                    />
                  ) : (
                    <CalendarCell
                      key={formatDate(day)}
                      day={day}
                      dateStr={formatDate(day)}
                      dayEntries={eventsByDate[formatDate(day)] ?? []}
                      isPast={isCellPast(day)}
                      isToday={isCellToday(day)}
                      colorMap={colorMap}
                      onEventClick={openEventModal}
                      onMoreClick={switchToSchedule}
                    />
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Global Slide-Over Drawer (.slideUp) for Event Details & Route Checkout */}
      <DettySlideUpModal onSuccessViewTrips={() => setActiveTab("my-trips")} />

      {/* Google Sign-In + First-Time Phone OTP Modal */}
      <DettyAuthModal />
    </div>
  );
}
