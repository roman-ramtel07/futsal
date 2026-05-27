import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
} from "recharts";
import { QRCodeSVG } from "qrcode.react";
import { Scanner } from "@yudiel/react-qr-scanner";
import * as d3 from "d3";

const EN = {
  play: "Play",
  activity: "Activity",
  teams: "Teams",
  profile: "Profile",
  book_court: "BOOK A COURT NOW",
  confirm_booking: "Confirm Booking",
  explore: "Explore Courts",
  past_bookings: "Past Bookings",
  export_csv: "Export CSV",
  squad_rankings: "Squad Rankings",
  team_chat: "Team Chat",
  payments: "Payments",
  theme_dark: "Switch to Dark Mode",
  theme_light: "Switch to Light Mode",
  lang_label: "Switch to Nepali",
};

const NE = {
  play: "खेल्नुहोस्",
  activity: "गतिविधि",
  teams: "टोलीहरू",
  profile: "प्रोफाइल",
  book_court: "अहिले कोर्ट बुक गर्नुहोस्",
  confirm_booking: "बुकिङ निश्चित गर्नुहोस्",
  explore: "कोर्टहरू खोज्नुहोस्",
  past_bookings: "विगतका बुकिङहरू",
  export_csv: "CSV डाउनलोड",
  squad_rankings: "टोली ड्याङ्किङ",
  team_chat: "टोली च्याट",
  payments: "भुक्तानी",
  theme_dark: "डार्क मोड",
  theme_light: "लाइट मोड",
  lang_label: "Switch to English",
};

const t = (key: keyof typeof EN, lang: "en" | "ne") =>
  (lang === "en" ? EN : NE)[key] || key;

const triggerHaptic = (
  type: "light" | "medium" | "heavy" | "success" | "error" = "light",
) => {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    if (type === "light") navigator.vibrate(15);
    else if (type === "medium") navigator.vibrate(30);
    else if (type === "heavy") navigator.vibrate(50);
    else if (type === "success") navigator.vibrate([30, 50, 30]);
    else if (type === "error") navigator.vibrate(200);
  }
};

const PlayTab: React.FC<{
  favorites: string[];
  toggleFavorite: (court: string) => void;
  lang: "en" | "ne";
  needSub: boolean;
  setNeedSub: (s: boolean) => void;
}> = ({ favorites, toggleFavorite, lang, needSub, setNeedSub }) => {
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<"initial" | "confirming">(
    "initial",
  );
  const [reminderSet, setReminderSet] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const recentSearches = ["Chakrapath Arena", "Lalitpur", "Outdoor Futsal"];
  const [showToast, setShowToast] = useState(false);
  const [selectedDateIndex, setSelectedDateIndex] = useState(0);
  const [selectedMapPin, setSelectedMapPin] = useState<string | null>(null);
  const [courtImages, setCourtImages] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState<Record<string, boolean>>({});

  const allCourtsForSuggest = [
    { name: "Chakrapath Arena", location: "Basundhara" },
    { name: "Dhobighat Futsal", location: "Lalitpur" },
    { name: "Baluwatar Futsal", location: "Baluwatar" },
    { name: "Sankhamul Futsal", location: "Sankhamul" },
  ];

  const searchResults = searchQuery
    ? allCourtsForSuggest.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.location.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : [];

  const generateCourtImage = async (courtName: string, isIndoor: boolean) => {
    triggerHaptic("medium");
    setIsGenerating((prev) => ({ ...prev, [courtName]: true }));
    try {
      const prompt = `A cinematic illustration of an ${isIndoor ? "indoor futsal court with bright led lights" : "outdoor futsal court under the night sky"}, energetic, vibrant, fast-paced sports vibes. No text.`;
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (data.imageUrl) {
        setCourtImages((prev) => ({ ...prev, [courtName]: data.imageUrl }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating((prev) => ({ ...prev, [courtName]: false }));
    }
  };

  const next7Days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      index: i,
      dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
      dateNum: d.getDate(),
    };
  });

  const handleReminderToggle = () => {
    triggerHaptic("light");
    const newVal = !reminderSet;
    setReminderSet(newVal);
    if (newVal) {
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    }
  };

  const exportToCalendar = () => {
    triggerHaptic("medium");
    const icsContent = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Futsal Nepal//Match Booking//EN\nBEGIN:VEVENT\nDTSTART:20260525T180000Z\nDTEND:20260525T190000Z\nSUMMARY:Futsal Match - Dhobighat Arena\nLOCATION:Lalitpur, Ring Road\nDESCRIPTION:Upcoming match booking via Futsal Nepal.\nEND:VEVENT\nEND:VCALENDAR`;
    const blob = new Blob([icsContent], { type: "text/calendar" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "futsal_match.ics";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-6 pb-6"
    >
      {/* Weather Summary */}
      <div className="bg-surface-container rounded-2xl p-3 border border-outline-variant flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-secondary/10 rounded-full flex items-center justify-center">
            <span className="material-symbols-outlined text-secondary">
              sunny
            </span>
          </div>
          <div>
            <p className="font-bold text-[14px] text-on-surface">Kathmandu</p>
            <p className="text-[12px] text-on-surface-variant flex items-center gap-1">
              26°C • Clear Sky
            </p>
          </div>
        </div>
        <p className="text-[10px] uppercase font-bold text-outline text-right max-w-[80px]">
          Great for outdoor games
        </p>
      </div>

      {/* Search Bar & Filters */}
      <div className="flex flex-col gap-3 relative z-20">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline">
            search
          </span>
          <input
            type="text"
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search courts, location or teams..."
            className="w-full h-[48px] bg-surface-container border border-outline-variant rounded-xl pl-10 pr-4 text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition-colors text-[14px]"
          />
          <AnimatePresence>
            {isSearchFocused && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="absolute top-[100%] left-0 right-0 mt-2 bg-surface rounded-xl border border-outline-variant shadow-lg overflow-hidden pb-1 z-30 max-h-[200px] overflow-y-auto"
              >
                <div className="p-3 bg-surface-container-high border-b border-outline-variant text-[10px] uppercase font-bold text-on-surface-variant flex justify-between">
                  <span>{searchQuery ? "Suggestions" : "Recent Searches"}</span>
                  {!searchQuery && (
                    <button className="text-primary hover:underline">
                      Clear
                    </button>
                  )}
                </div>
                {searchQuery ? (
                  searchResults.length > 0 ? (
                    searchResults.map((s, i) => {
                      const renderHighlighted = (text: string) => {
                        const matchIndex = text.toLowerCase().indexOf(searchQuery.toLowerCase());
                        if (matchIndex === -1) return text;
                        return (
                          <>
                            {text.substring(0, matchIndex)}
                            <span className="font-bold text-primary">{text.substring(matchIndex, matchIndex + searchQuery.length)}</span>
                            {text.substring(matchIndex + searchQuery.length)}
                          </>
                        );
                      };
                      return (
                      <div
                        key={i}
                        onClick={() => {
                          setSearchQuery(s.name);
                          setIsSearchFocused(false);
                          triggerHaptic("light");
                        }}
                        className="px-4 py-3 flex items-center gap-3 active:bg-surface-variant transition-colors border-b border-outline-variant last:border-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-outline text-[16px]">
                          sports_soccer
                        </span>
                        <div className="flex flex-col">
                          <span className="text-[14px] text-on-surface font-medium">
                            {renderHighlighted(s.name)}
                          </span>
                          <span className="text-[10px] text-on-surface-variant uppercase">
                            {renderHighlighted(s.location)}
                          </span>
                        </div>
                      </div>
                    )})
                  ) : (
                    <div className="px-4 py-6 text-center text-[12px] text-on-surface-variant">
                      No results found for "{searchQuery}"
                    </div>
                  )
                ) : (
                  recentSearches.map((s, i) => (
                    <div
                      key={i}
                      onClick={() => {
                        setSearchQuery(s);
                        setIsSearchFocused(false);
                        triggerHaptic("light");
                      }}
                      className="px-4 py-3 flex items-center gap-3 active:bg-surface-variant transition-colors border-b border-outline-variant last:border-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-outline text-[16px]">
                        history
                      </span>
                      <span className="text-[14px] text-on-surface font-medium">
                        {s}
                      </span>
                    </div>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1 mt-1">
          {["Available Now", "Outdoor", "Indoor", "Low Price"].map(
            (filter, i) => (
              <button
                key={i}
                onClick={() => triggerHaptic("light")}
                className={`shrink-0 whitespace-nowrap px-4 py-1.5 rounded-full border text-[12px] font-bold uppercase transition-colors ${i === 0 ? "bg-primary border-primary text-on-primary shadow-sm" : "bg-surface border-outline-variant text-on-surface-variant active:bg-surface-variant"}`}
              >
                {filter}
              </button>
            ),
          )}
        </div>
      </div>

      {/* 7-Day Calendar */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="label-caps text-on-surface-variant">Select Date</h2>
          <span className="text-[12px] text-primary font-bold">
            {selectedDateIndex === 0
              ? "Today"
              : next7Days[selectedDateIndex].dayName}
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-1 px-1">
          {next7Days.map((day) => (
            <button
              key={day.index}
              onClick={() => {
                triggerHaptic("light");
                setSelectedDateIndex(day.index);
              }}
              className={`shrink-0 w-[52px] h-[64px] border rounded-xl flex flex-col items-center justify-center transition-colors ${selectedDateIndex === day.index ? "bg-primary border-primary text-on-primary shadow-sm" : "bg-surface border-outline-variant text-on-surface active:bg-surface-variant"}`}
            >
              <span
                className={`text-[10px] font-bold uppercase mb-1 ${selectedDateIndex === day.index ? "text-on-primary/80" : "text-on-surface-variant"}`}
              >
                {day.dayName}
              </span>
              <span className="text-[18px] font-mono font-bold leading-none">
                {day.dateNum}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Primary Action Button */}
      <button
        onClick={() => {
          triggerHaptic("medium");
          setIsModalOpen(true);
        }}
        className="whitespace-nowrap w-full h-[64px] bg-primary text-on-primary anton text-[28px] uppercase tracking-wide rounded-xl flex items-center justify-center gap-2 shadow-primary-glow active:opacity-80 active:scale-[0.98] transition-all shrink-0"
      >
        <span className="material-symbols-outlined text-[28px]">
          sports_soccer
        </span>
        <span>{t("book_court", lang)}</span>
      </button>

      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-[100px] left-1/2 -translate-x-1/2 bg-surface-variant text-on-surface px-4 py-2 rounded-full text-[12px] font-bold shadow-lg z-50 whitespace-nowrap border border-outline-variant flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">
              notifications_active
            </span>
            Reminder set for 1 hour before kickoff.
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-full max-w-[390px] bg-surface rounded-t-3xl sm:rounded-3xl p-6 border border-outline-variant shadow-2xl flex flex-col gap-4"
            >
              <div className="w-12 h-1.5 bg-outline-variant rounded-full mx-auto mb-2" />
              <h2 className="anton headline-lg uppercase text-on-surface">
                {t("confirm_booking", lang)}
              </h2>
              <div className="bg-surface-container rounded-xl p-4 border border-outline-variant">
                <p className="text-[14px] text-on-surface-variant mb-1">
                  Chakrapath Arena
                </p>
                <p className="font-bold text-[16px] text-on-surface mb-3">
                  Today, 18:00 - 19:00
                </p>
                <div className="flex justify-between items-center border-t border-surface-variant pt-3">
                  <span className="label-caps text-on-surface-variant">
                    Total Cost
                  </span>
                  <span className="mono stat-value text-primary">
                    NPR 1,500
                  </span>
                </div>
              </div>
              {confirmState === "initial" ? (
                <button
                  onClick={() => {
                    triggerHaptic("light");
                    setConfirmState("confirming");
                  }}
                  className="w-full h-[56px] bg-primary text-on-primary font-bold text-[16px] uppercase tracking-wide rounded-xl flex items-center justify-center gap-2 shadow-sm active:opacity-80 active:scale-[0.98] transition-all mt-2"
                >
                  <span className="material-symbols-outlined">payments</span>
                  Confirm Payment
                </button>
              ) : (
                <div className="flex flex-col gap-2 mt-2">
                  <p className="text-[12px] font-bold text-error text-center uppercase tracking-wide">
                    Double check booking details?
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        triggerHaptic("success");
                        setIsModalOpen(false);
                        setConfirmState("initial");
                      }}
                      className="flex-1 h-[48px] bg-primary text-on-primary font-bold text-[14px] uppercase tracking-wide rounded-xl flex items-center justify-center shadow-sm active:opacity-80 transition-all focus:outline-none"
                    >
                      Yes, Book It
                    </button>
                    <button
                      onClick={() => {
                        triggerHaptic("light");
                        setConfirmState("initial");
                      }}
                      className="flex-1 h-[48px] bg-surface-container text-on-surface font-bold text-[14px] uppercase tracking-wide rounded-xl border border-outline flex items-center justify-center shadow-sm active:opacity-80 transition-all focus:outline-none"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Explore Courts Section with Map/List Toggle */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="label-caps text-on-surface-variant tracking-wider">
            {t("explore", lang)}
          </h2>
          <div className="flex bg-surface-container rounded-lg p-1 border border-outline-variant w-[130px]">
            <button
              onClick={() => {
                triggerHaptic("light");
                setViewMode("list");
              }}
              className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-[4px] text-[12px] font-bold transition-colors ${viewMode === "list" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-variant"}`}
            >
              <span className="material-symbols-outlined text-[16px]">
                list
              </span>{" "}
              List
            </button>
            <button
              onClick={() => {
                triggerHaptic("light");
                setViewMode("map");
              }}
              className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-[4px] text-[12px] font-bold transition-colors ${viewMode === "map" ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-variant"}`}
            >
              <span className="material-symbols-outlined text-[16px]">map</span>{" "}
              Map
            </button>
          </div>
        </div>

        {viewMode === "map" ? (
          <div className="w-full h-[300px] bg-surface-container-high rounded-2xl border border-outline-variant relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 50% 50%, var(--color-primary-fixed) 2px, transparent 2px)",
                backgroundSize: "16px 16px",
              }}
            ></div>

            {/* Map Pins */}
            <button
              onClick={() => {
                triggerHaptic("light");
                setSelectedMapPin("Chakrapath Arena");
              }}
              className={`absolute top-[35%] left-[25%] flex flex-col items-center -translate-x-1/2 -translate-y-full transition-all active:scale-95 ${selectedMapPin === "Chakrapath Arena" ? "scale-[1.3] z-10" : "hover:scale-110 scale-100"}`}
            >
              <span
                className="material-symbols-outlined text-primary text-[32px] drop-shadow-md pb-0"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                location_on
              </span>
            </button>
            <button
              onClick={() => {
                triggerHaptic("light");
                setSelectedMapPin("Dhobighat Futsal");
              }}
              className={`absolute top-[65%] left-[70%] flex flex-col items-center -translate-x-1/2 -translate-y-full transition-all active:scale-95 ${selectedMapPin === "Dhobighat Futsal" ? "scale-[1.3] z-10" : "hover:scale-110 scale-100"}`}
            >
              <span
                className="material-symbols-outlined text-secondary text-[32px] drop-shadow-md pb-0"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                location_on
              </span>
            </button>

            {/* Pin Details Popover */}
            <AnimatePresence>
              {selectedMapPin && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute bottom-4 left-4 right-4 bg-surface rounded-xl p-3 border border-outline-variant shadow-lg flex justify-between items-center z-20"
                >
                  <div>
                    <h4 className="anton text-[16px] uppercase tracking-wide text-on-surface">
                      {selectedMapPin}
                    </h4>
                    <p className="text-[12px] text-on-surface-variant font-bold flex items-center gap-1 mt-0.5">
                      <span className="material-symbols-outlined text-[14px]">
                        location_on
                      </span>{" "}
                      View Details
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      triggerHaptic("light");
                      setSelectedMapPin(null);
                    }}
                    className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-outline hover:text-on-surface active:bg-surface-variant transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      close
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex flex-col gap-3 overflow-x-hidden">
            <motion.div
              drag="x"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(e, info) => {
                if (Math.abs(info.offset.x) > 80) {
                  triggerHaptic("heavy");
                  setIsModalOpen(true);
                }
              }}
              className="bg-surface-container rounded-2xl p-3 border border-outline-variant flex items-center gap-3 active:bg-surface-variant transition-colors"
              style={{ touchAction: "pan-y" }}
            >
              <div className="w-14 h-14 bg-surface-bright border border-outline-variant rounded-xl flex items-center justify-center shrink-0 overflow-hidden relative">
                {courtImages["Chakrapath Arena"] ? (
                  <img
                    src={courtImages["Chakrapath Arena"]}
                    alt="Indoor Court"
                    className="w-full h-full object-cover pointer-events-none"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <>
                    <span className="material-symbols-outlined text-primary text-[24px] pointer-events-none">
                      stadium
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        generateCourtImage("Chakrapath Arena", true);
                      }}
                      className="absolute inset-0 bg-surface/50 active:bg-primary/20 transition-colors flex items-center justify-center backdrop-blur-[2px]"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] text-primary drop-shadow-sm ${isGenerating["Chakrapath Arena"] ? "animate-spin" : ""}`}
                      >
                        {isGenerating["Chakrapath Arena"]
                          ? "sync"
                          : "auto_awesome"}
                      </span>
                    </button>
                  </>
                )}
              </div>
              <div className="flex-1 min-w-0 pointer-events-none">
                <div className="flex items-center gap-2">
                  <h3 className="anton text-on-surface uppercase text-[16px] truncate">
                    Chakrapath Arena
                  </h3>
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-error bg-error/10 px-1.5 py-0.5 rounded-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-error animate-pulse"></span>{" "}
                    Filling Up
                  </span>
                </div>
                <p className="text-[12px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                  <span className="material-symbols-outlined text-[14px]">
                    location_on
                  </span>{" "}
                  Basundhara
                </p>
              </div>
              <div className="text-right shrink-0 flex flex-col items-end gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite("Chakrapath Arena");
                    triggerHaptic("light");
                  }}
                  className="p-1 -mr-1 -mt-1 active:scale-90 transition-transform z-10"
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${favorites.includes("Chakrapath Arena") ? "text-error" : "text-outline-variant"}`}
                    style={
                      favorites.includes("Chakrapath Arena")
                        ? { fontVariationSettings: "'FILL' 1" }
                        : {}
                    }
                  >
                    favorite
                  </span>
                </button>
                <div>
                  <span className="block text-primary mono text-[14px] font-bold">
                    NPR 1.5K
                  </span>
                  <span className="block text-on-surface-variant text-[10px] uppercase font-bold mt-0.5">
                    / hr
                  </span>
                </div>
              </div>
            </motion.div>

            <motion.div
              drag="x"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(e, info) => {
                if (Math.abs(info.offset.x) > 80) {
                  triggerHaptic("heavy");
                  setIsModalOpen(true);
                }
              }}
              className="bg-surface-container rounded-2xl p-3 border border-outline-variant flex items-center gap-3 active:bg-surface-variant transition-colors"
              style={{ touchAction: "pan-y" }}
            >
              <div className="w-14 h-14 bg-surface-bright border border-outline-variant rounded-xl flex items-center justify-center shrink-0 overflow-hidden relative">
                {courtImages["Dhobighat Futsal"] ? (
                  <img
                    src={courtImages["Dhobighat Futsal"]}
                    alt="Outdoor Court"
                    className="w-full h-full object-cover pointer-events-none"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <>
                    <span className="material-symbols-outlined text-secondary text-[24px] pointer-events-none">
                      stadium
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        generateCourtImage("Dhobighat Futsal", false);
                      }}
                      className="absolute inset-0 bg-surface/50 active:bg-secondary/20 transition-colors flex items-center justify-center backdrop-blur-[2px]"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] text-secondary drop-shadow-sm ${isGenerating["Dhobighat Futsal"] ? "animate-spin" : ""}`}
                      >
                        {isGenerating["Dhobighat Futsal"]
                          ? "sync"
                          : "auto_awesome"}
                      </span>
                    </button>
                  </>
                )}
              </div>
              <div className="flex-1 min-w-0 pointer-events-none">
                <div className="flex items-center gap-2">
                  <h3 className="anton text-on-surface uppercase text-[16px] truncate">
                    Dhobighat Futsal
                  </h3>
                  <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-on-surface-variant bg-surface-variant px-1.5 py-0.5 rounded-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-on-surface-variant"></span>{" "}
                    Available
                  </span>
                </div>
                <p className="text-[12px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                  <span className="material-symbols-outlined text-[14px]">
                    location_on
                  </span>{" "}
                  Lalitpur
                </p>
              </div>
              <div className="text-right shrink-0 flex flex-col items-end gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite("Dhobighat Futsal");
                    triggerHaptic("light");
                  }}
                  className="p-1 -mr-1 -mt-1 active:scale-90 transition-transform z-10"
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${favorites.includes("Dhobighat Futsal") ? "text-error" : "text-outline-variant"}`}
                    style={
                      favorites.includes("Dhobighat Futsal")
                        ? { fontVariationSettings: "'FILL' 1" }
                        : {}
                    }
                  >
                    favorite
                  </span>
                </button>
                <div>
                  <span className="block text-primary mono text-[14px] font-bold">
                    NPR 1.2K
                  </span>
                  <span className="block text-on-surface-variant text-[10px] uppercase font-bold mt-0.5">
                    / hr
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </section>

      {/* Section: Next Match */}
      <section>
        <h2 className="label-caps text-on-surface-variant mb-2 flex items-center gap-1">
          Upcoming Match
        </h2>
        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="anton headline-lg text-on-surface uppercase mt-1">
                DHOBIGHAT ARENA
              </h3>
              <p className="text-[14px] leading-[20px] text-on-surface-variant flex items-center gap-1 mt-1">
                <span className="material-symbols-outlined text-[16px]">
                  location_on
                </span>
                Lalitpur, Ring Road
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="bg-surface-variant px-3 py-1 rounded-[4px] text-secondary mono font-bold text-[14px] mt-1 tracking-widest text-center">
                TODAY
              </div>
              <div className="flex flex-col items-end gap-2 mt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      triggerHaptic("light");
                      setNeedSub(!needSub);
                    }}
                    className={`flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-1 rounded-full transition-colors ${needSub ? "bg-[#cd7f32]/20 text-[#cd7f32] border border-[#cd7f32]/50" : "bg-surface-bright text-on-surface-variant border border-outline-variant"}`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      person_alert
                    </span>
                    Sub
                  </button>
                  <button
                    onClick={handleReminderToggle}
                    className={`flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-1 rounded-full transition-colors ${reminderSet ? "bg-primary/20 text-primary border border-primary/50" : "bg-surface-bright text-on-surface-variant border border-outline-variant"}`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {reminderSet ? "notifications_active" : "notifications"}
                    </span>
                    Remind
                  </button>
                </div>
                <button
                  onClick={exportToCalendar}
                  className="flex items-center justify-center gap-1 text-[10px] uppercase font-bold px-2 py-1.5 rounded-lg transition-colors bg-surface-container-high text-on-surface border border-outline w-full"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    calendar_add_on
                  </span>
                  Export to Calendar
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 py-3 border-t border-b border-surface-variant mb-4">
            <div className="flex-1">
              <p className="label-caps text-on-surface-variant">Kickoff</p>
              <p className="stat-value mono mt-1 text-on-surface">18:00</p>
            </div>
            <div className="w-[1px] h-10 bg-surface-variant"></div>
            <div className="flex-1 pl-2">
              <p className="label-caps text-on-surface-variant">My Share</p>
              <p className="stat-value mono mt-1 text-secondary">NPR 1,200</p>
            </div>
          </div>

          <div className="flex justify-between items-center gap-3">
            <div className="flex -space-x-3">
              <div className="w-10 h-10 rounded-full border-2 border-surface-container bg-surface-bright flex items-center justify-center text-[12px] uppercase font-bold text-on-surface z-20 shadow-sm">
                SK
              </div>
              <div className="w-10 h-10 rounded-full border-2 border-surface-container bg-tertiary flex items-center justify-center text-[12px] uppercase font-bold text-tertiary-container text-surface z-10 shadow-sm">
                RJ
              </div>
              <div className="w-10 h-10 rounded-full border-2 border-surface-container bg-surface-variant flex items-center justify-center text-[12px] text-on-surface-variant z-0 shadow-sm">
                +8
              </div>
            </div>
            <button className="min-h-[48px] px-5 bg-surface-bright text-on-surface rounded-[4px] font-bold text-[14px] uppercase tracking-wide border border-outline-variant flex items-center justify-center gap-2 active:bg-surface-variant transition-colors shadow-sm">
              <span className="material-symbols-outlined text-[18px]">
                group_add
              </span>
              Invite
            </button>
          </div>
        </div>
      </section>

      {/* Section: Player Stats */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="label-caps text-on-surface-variant tracking-wider">
            My Stats
          </h2>
          <div className="flex items-center gap-1 text-primary label-caps bg-primary/10 px-2 py-1 rounded-[4px]">
            <span className="material-symbols-outlined text-[16px]">
              verified
            </span>
            Verified Player
          </div>
        </div>

        <div className="flex gap-3">
          <div className="flex-1 bg-surface-container-high rounded-2xl p-4 flex flex-col items-center justify-center border border-outline-variant shadow-sm">
            <span className="mono text-[32px] leading-none text-tertiary">
              42
            </span>
            <span className="label-caps text-on-surface-variant mt-2 text-center">
              Games
            </span>
          </div>
          <div className="flex-1 bg-surface-container-high rounded-2xl p-4 flex flex-col items-center justify-center border border-outline-variant shadow-sm">
            <span className="mono text-[32px] leading-none text-primary">
              18
            </span>
            <span className="label-caps text-on-surface-variant mt-2 text-center">
              Goals
            </span>
          </div>
          <div className="flex-1 bg-surface-container-high rounded-2xl p-4 flex flex-col items-center justify-center border border-outline-variant shadow-sm">
            <span className="mono text-[32px] leading-none text-secondary">
              3A
            </span>
            <span className="label-caps text-on-surface-variant mt-2 text-center">
              Division
            </span>
          </div>
        </div>
      </section>
    </motion.div>
  );
};

const ActivityTab: React.FC<{ lang: "en" | "ne" }> = ({ lang }) => {
  const [mvps, setMvps] = useState<Record<number, Record<string, number>>>({});
  const [selectingMvpFor, setSelectingMvpFor] = useState<number | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [lastSynced, setLastSynced] = useState("Just now");
  const [isSyncing, setIsSyncing] = useState(false);
  const [invites, setInvites] = useState([
    {
      id: 1,
      team: "Valley Strikers",
      date: "Fri, 28 May - 6:00 PM",
      from: "Sagar K.",
      location: "Dhobighat Arena",
    },
    {
      id: 2,
      team: "Patan Warriors",
      date: "Sat, 29 May - 8:00 AM",
      from: "Ritesh J.",
      location: "Patan Futsal",
    },
  ]);
  const [inviteSort, setInviteSort] = useState<"Date (Newest)" | "Date (Oldest)" | "Team (A-Z)" | "Team (Z-A)">("Date (Newest)");
  const [showMapForId, setShowMapForId] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const parseDateForSort = (dateStr: string) => {
    const parsed = Date.parse(dateStr.replace(/^[A-Za-z]+, /, '').replace(' - ', ' 2026 '));
    return isNaN(parsed) ? 0 : parsed;
  };

  const sortedInvites = [...invites].sort((a, b) => {
    if (inviteSort === "Date (Newest)") return parseDateForSort(b.date) - parseDateForSort(a.date);
    if (inviteSort === "Date (Oldest)") return parseDateForSort(a.date) - parseDateForSort(b.date);
    if (inviteSort === "Team (A-Z)") return a.team.localeCompare(b.team);
    if (inviteSort === "Team (Z-A)") return b.team.localeCompare(a.team);
    return 0;
  });

  const [bookingFilter, setBookingFilter] = useState<'All'|'Wins'|'Losses'|'Draws'>('All');

  const handleSync = () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      setLastSynced(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      triggerHaptic("success");
    }, 1000);
  };

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const strengthData = [
    { match: "vs Blasters", Scored: 5, Conceded: 3 },
    { match: "vs Valley Stk", Scored: 2, Conceded: 4 },
    { match: "vs Boudha", Scored: 3, Conceded: 3 },
    { match: "vs Patan W.", Scored: 2, Conceded: 1 },
  ];

  const teamMembers = ["Sagar K.", "Ritesh J.", "Manish S.", "Birat T."];

  const bookings = [
    {
      date: "21 May 2026",
      arena: "Chakrapath Arena",
      score: "Won 5-3",
      status: "Completed",
      color: "text-primary",
    },
    {
      date: "18 May 2026",
      arena: "Dhobighat Arena",
      score: "Lost 2-4",
      status: "Completed",
      color: "text-error",
    },
    {
      date: "12 May 2026",
      arena: "Baluwatar Futsal",
      score: "Draw 3-3",
      status: "Completed",
      color: "text-secondary",
    },
    {
      date: "05 May 2026",
      arena: "Chakrapath Arena",
      score: "Won 2-1",
      status: "Completed",
      color: "text-primary",
    },
  ];

  const downloadCSV = () => {
    triggerHaptic("medium");
    const csvRows = [
      ["Date", "Arena", "Score", "Status"],
      ...bookings.map((b) => [b.date, b.arena, b.score, b.status]),
    ];
    const csvString = csvRows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csvString], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "booking_history.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredBookings = bookings.filter((b) => {
    if (bookingFilter === 'All') return true;
    if (bookingFilter === 'Wins') return b.score.includes('Won');
    if (bookingFilter === 'Losses') return b.score.includes('Lost');
    if (bookingFilter === 'Draws') return b.score.includes('Draw');
    return true;
  });

  // Match Insights D3 Chart (Last 10 matches win %)
  useEffect(() => {
    if (!svgRef.current) return;
    const data = [50, 60, 55, 65, 75, 70, 80, 85, 80, 90]; // mock win% trend
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    const margin = { top: 10, right: 10, bottom: 20, left: 30 };
    const width = svgRef.current.clientWidth - margin.left - margin.right;
    const height = svgRef.current.clientHeight - margin.top - margin.bottom;

    const x = d3.scaleLinear().domain([0, 9]).range([0, width]);
    const y = d3.scaleLinear().domain([0, 100]).range([height, 0]);
    const line = d3
      .line<number>()
      .x((_, i) => x(i))
      .y((d) => y(d))
      .curve(d3.curveMonotoneX);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // axes
    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(5)
          .tickFormat(() => ""),
      )
      .attr("color", "var(--color-outline)");

    g.append("g")
      .call(d3.axisLeft(y).ticks(4))
      .attr("color", "var(--color-outline)");

    g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "var(--color-primary)")
      .attr("stroke-width", 3)
      .attr("d", line);

    // Fill area
    const area = d3
      .area<number>()
      .x((_, i) => x(i))
      .y0(height)
      .y1((d) => y(d))
      .curve(d3.curveMonotoneX);
    g.append("path")
      .datum(data)
      .attr("fill", "var(--color-primary-container)")
      .attr("opacity", 0.5)
      .attr("d", area);
  }, [lang]);

  return (
    <motion.div
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-6 pb-6"
    >
      {/* Match Invites Section */}
      {invites.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2 pl-1 pr-1">
            <h2 className="label-caps text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">mail</span>{" "}
              Match Invites
            </h2>
            <select
              value={inviteSort}
              onChange={(e) => {
                triggerHaptic("light");
                setInviteSort(e.target.value as any);
              }}
              className="text-[10px] uppercase font-bold pl-3 pr-7 py-0.5 rounded-full border border-outline-variant bg-surface-bright text-on-surface-variant transition-colors outline-none cursor-pointer appearance-none bg-no-repeat active:bg-surface-variant"
              style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22currentColor%22%3E%3Cpath%20d%3D%22M7%2010l5%205%205-5z%22%2F%3E%3C%2Fsvg%3E")', backgroundPosition: 'calc(100% - 6px) center', backgroundSize: '12px' }}
            >
              <option value="Date (Newest)">Date (Newest)</option>
              <option value="Date (Oldest)">Date (Oldest)</option>
              <option value="Team (A-Z)">Team (A-Z)</option>
              <option value="Team (Z-A)">Team (Z-A)</option>
            </select>
          </div>
          <div className="flex flex-col gap-3">
            {sortedInvites.map((invite, index) => (
              <motion.div
                key={invite.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="bg-surface-bright rounded-2xl p-4 flex flex-col gap-3 border border-outline-variant shadow-sm relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-12 h-12 bg-primary/10 rounded-bl-[100%] flex items-start justify-end p-2 pointer-events-none">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
                </div>
                <div>
                  <p className="text-[12px] text-on-surface-variant font-bold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">
                      person
                    </span>{" "}
                    {invite.from} invited you:
                  </p>
                  <p className="anton text-on-surface text-[18px] uppercase mt-1">
                    {invite.team}
                  </p>
                  <p className="text-[12px] text-secondary font-bold flex items-center gap-1 mt-0.5">
                    <span className="material-symbols-outlined text-[14px]">
                      event
                    </span>{" "}
                    {invite.date}
                  </p>
                  <p
                    onClick={() =>
                      setShowMapForId(
                        showMapForId === invite.id ? null : invite.id,
                      )
                    }
                    className="text-[12px] text-on-surface-variant font-bold flex items-center gap-1 mt-0.5 cursor-pointer active:opacity-80 hover:text-primary transition-colors inline-block"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      location_on
                    </span>{" "}
                    {invite.location}{" "}
                    <span className="text-[10px] bg-surface-container px-1.5 py-0.5 rounded-sm border border-outline-variant ml-1">
                      {showMapForId === invite.id ? "Hide map" : "View map"}
                    </span>
                  </p>
                </div>
                <AnimatePresence>
                  {showMapForId === invite.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 120, opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="w-full bg-surface-container rounded-xl overflow-hidden border border-outline-variant relative"
                    >
                      <div
                        className="absolute inset-0 flex flex-col items-center justify-center opacity-80"
                        style={{
                          backgroundImage:
                            "linear-gradient(rgba(100,100,100,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(100,100,100,0.1) 1px, transparent 1px)",
                          backgroundSize: "15px 15px",
                        }}
                      >
                        <div className="px-2 py-1 bg-surface-bright text-on-surface text-[10px] font-bold rounded shadow-md whitespace-nowrap mb-1">
                          {invite.location}
                        </div>
                        <div className="text-secondary mt-0.5">
                          <span
                            className="material-symbols-outlined text-[24px] drop-shadow-sm"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            location_on
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      triggerHaptic("success");
                      setInvites((prev) =>
                        prev.filter((i) => i.id !== invite.id),
                      );
                    }}
                    className="flex-1 bg-primary text-on-primary font-bold text-[12px] uppercase py-[10px] rounded-xl active:opacity-80 transition-opacity flex items-center justify-center gap-1"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => {
                      triggerHaptic("light");
                      setInvites((prev) =>
                        prev.filter((i) => i.id !== invite.id),
                      );
                    }}
                    className="flex-1 bg-surface-container text-on-surface font-bold text-[12px] uppercase py-[10px] rounded-xl border border-outline-variant active:bg-surface-variant transition-colors flex items-center justify-center gap-1"
                  >
                    Decline
                  </button>
                  <button
                    onClick={() => {
                      triggerHaptic("medium");
                      if (navigator.share) {
                        navigator.share({
                          title: "Match Invite",
                          text: `Join the match against ${invite.team} at ${invite.location} on ${invite.date}!`,
                        }).catch(() => {});
                      }
                    }}
                    className="w-[38px] h-[38px] rounded-xl bg-surface-container border border-outline-variant flex items-center justify-center text-primary active:bg-surface-variant transition-colors shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]">share</span>
                  </button>
                  <button
                    onClick={() => {
                      triggerHaptic("light");
                      setInvites((prev) =>
                        prev.filter((i) => i.id !== invite.id),
                      );
                    }}
                    className="w-[38px] h-[38px] rounded-xl bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant active:bg-surface-variant transition-colors shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]">block</span>
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">
                history
              </span>
            </div>
            <div>
              <h2 className="anton text-[24px] uppercase text-on-surface leading-none">
                {t("past_bookings", lang)}
              </h2>
              {isOffline ? (
                <p className="text-[10px] text-on-surface-variant uppercase font-bold mt-1.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-outline rounded-full"></span>{" "}
                  Offline (Cached)
                </p>
              ) : (
                <div className="flex items-center gap-2 mt-1.5">
                  <p className="text-[10px] text-on-surface-variant uppercase font-bold">
                    Last Synced: {lastSynced}
                  </p>
                  <button
                    onClick={handleSync}
                    className="text-primary hover:text-primary-fixed active:scale-95 transition-all"
                  >
                    <span
                      className={`material-symbols-outlined text-[14px] ${isSyncing ? "animate-spin" : ""}`}
                    >
                      sync
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={downloadCSV}
            className="text-[12px] font-bold text-primary flex items-center gap-1 uppercase bg-primary/10 px-3 py-1.5 rounded-full active:bg-primary/20 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">
              download
            </span>{" "}
            {t("export_csv", lang)}
          </button>
        </div>
        
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1 scrollbar-hide">
          {(['All', 'Wins', 'Losses', 'Draws'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => {
                triggerHaptic('light');
                setBookingFilter(filter);
              }}
              className={`text-[10px] uppercase font-bold px-3 py-1.5 rounded-full transition-colors whitespace-nowrap border ${bookingFilter === filter ? 'bg-on-surface text-surface border-on-surface' : 'bg-surface-bright text-on-surface-variant border-outline-variant hover:bg-surface-variant'}`}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          {filteredBookings.length > 0 ? filteredBookings.map((booking, idx) => (
            <div
              key={idx}
              className="bg-surface-container rounded-2xl p-4 border border-outline-variant flex flex-col transition-transform active:scale-[0.98]"
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="anton text-on-surface uppercase text-[18px] tracking-wide">
                    {booking.arena}
                  </p>
                  <p className="text-[12px] text-on-surface-variant font-bold mt-1 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">
                      calendar_today
                    </span>
                    {booking.date}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`mono font-bold text-[18px] ${booking.color}`}>
                    {booking.score}
                  </p>
                  <p className="label-caps text-on-surface-variant mt-1">
                    {booking.status}
                  </p>
                </div>
              </div>

              {booking.status === "Completed" && (
                <div className="mt-3 pt-3 border-t border-surface-variant flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="label-caps text-on-surface-variant text-[10px]">
                      Player Ratings
                    </span>
                    <button
                      onClick={() =>
                        setSelectingMvpFor(selectingMvpFor === idx ? null : idx)
                      }
                      className="flex items-center gap-1 px-3 py-1 bg-surface-bright text-on-surface-variant border border-outline-variant rounded-full text-[10px] font-bold uppercase transition-colors active:bg-surface-variant"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {selectingMvpFor === idx ? "keyboard_arrow_up" : "star"}
                      </span>{" "}
                      {selectingMvpFor === idx ? "Close" : "Rate Team"}
                    </button>
                  </div>

                  <AnimatePresence>
                    {selectingMvpFor === idx && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden flex flex-col gap-2 mt-1"
                      >
                        {teamMembers.map((member) => (
                          <div
                            key={member}
                            className="flex items-center justify-between bg-surface p-2 rounded-lg border border-outline-variant pr-4"
                          >
                            <span className="text-[12px] font-bold text-on-surface px-2">
                              {member}
                            </span>
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map((star) => {
                                const rating = mvps[idx]?.[member] || 0;
                                return (
                                  <button
                                    key={star}
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setMvps((prev) => ({
                                        ...prev,
                                        [idx]: {
                                          ...(prev[idx] || {}),
                                          [member]: star,
                                        },
                                      }));
                                    }}
                                    className={`material-symbols-outlined text-[20px] transition-colors focus:outline-none ${star <= rating ? "text-[#cd7f32]" : "text-outline-variant"}`}
                                    style={
                                      star <= rating
                                        ? { fontVariationSettings: "'FILL' 1" }
                                        : {}
                                    }
                                  >
                                    star
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )) : (
            <div className="py-6 text-center text-[12px] text-on-surface-variant uppercase font-bold">
              No matching bookings
            </div>
          )}
        </div>
      </section>

      {/* Match Insights */}
      <section className="mt-2">
        <h2 className="label-caps text-on-surface-variant mb-2 pl-1">
          Match Insights
        </h2>
        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm relative mb-4">
          <p className="text-[10px] uppercase font-bold text-on-surface-variant mb-3 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">
              trending_up
            </span>{" "}
            Win Rate Trend (Last 10)
          </p>
          <div className="w-full h-[120px]">
            <svg ref={svgRef} className="w-full h-full" />
          </div>
        </div>

        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm relative">
          <p className="text-[10px] uppercase font-bold text-on-surface-variant mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">
                analytics
              </span>{" "}
              Team Strength
            </span>
            <span>Goals S/C</span>
          </p>
          <div className="w-full h-[160px] pb-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={strengthData}
                margin={{ top: 0, right: 0, left: -25, bottom: 0 }}
                barGap={2}
              >
                <XAxis
                  dataKey="match"
                  tick={{
                    fontSize: 9,
                    fill: "var(--color-on-surface-variant)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{
                    fontSize: 9,
                    fill: "var(--color-on-surface-variant)",
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--color-surface-bright)" }}
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    borderColor: "var(--color-outline-variant)",
                    borderRadius: "8px",
                    fontSize: "10px",
                  }}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: "10px", paddingTop: "10px" }}
                />
                <Bar
                  dataKey="Scored"
                  fill="var(--color-primary)"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="Conceded"
                  fill="var(--color-error)"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm relative mt-4">
          <p className="text-[10px] uppercase font-bold text-on-surface-variant mb-2.5 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">
              emoji_objects
            </span>{" "}
            Key Takeaways
          </p>
          <ul className="text-[12px] text-on-surface-variant list-disc pl-4 space-y-1.5 flex flex-col">
            <li><strong className="text-on-surface">Most goals scored</strong> in 1st half of recent games.</li>
            <li>Conceded 30% fewer goals when playing against defensive formations.</li>
            <li>Birat T. assisted 50% of the highest-rated MVP plays.</li>
          </ul>
        </div>
      </section>
    </motion.div>
  );
};

const TeamsTab: React.FC<{ needSub: boolean }> = ({ needSub }) => {
  const [showQRModal, setShowQRModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [squadColor, setSquadColor] = useState("bg-primary");
  const [isScanning, setIsScanning] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [compareTeam, setCompareTeam] = useState("None");
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [showAddFriendsModal, setShowAddFriendsModal] = useState(false);
  const [showInviteAllToast, setShowInviteAllToast] = useState(false);

  const handleCopyLink = () => {
    navigator.clipboard.writeText("https://futsalnepal.com/join/123");
    triggerHaptic("success");
    setShowShareMenu(false);
    setShowShareToast(true);
    setTimeout(() => setShowShareToast(false), 3000);
  };

  const handleNativeShare = () => {
    triggerHaptic("medium");
    setShowShareMenu(false);
    if (navigator.share) {
      navigator
        .share({
          title: "Join my Squad",
          text: "Scan this QR code or join my squad on Futsal Nepal.",
          url: "https://futsalnepal.com/join/123",
        })
        .then(() => {
          setShowShareToast(true);
          setTimeout(() => setShowShareToast(false), 3000);
        })
        .catch(console.error);
    } else {
      handleCopyLink();
    }
  };

  const handleShareQR = () => {
    triggerHaptic("light");
    setShowShareMenu(true);
  };

  const [chatMessages, setChatMessages] = useState([
    {
      sender: "Sagar K.",
      text: "Are we playing this Friday?",
      time: "10:00 AM",
    },
    {
      sender: "Ritesh J.",
      text: "Yes, I booked Dhobighat at 6 PM.",
      time: "10:05 AM",
    },
  ]);
  const [newMsg, setNewMsg] = useState("");

  return (
    <motion.div
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-6"
    >
      <section>
        <h2 className="label-caps text-on-surface-variant mb-2">My Teams</h2>
        {needSub && (
          <div className="mx-0 mb-4 bg-[#cd7f32]/10 border border-[#cd7f32]/30 rounded-2xl p-4 flex flex-col gap-2 relative">
            <div className="absolute top-2 right-2 flex space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#cd7f32] animate-bounce"></span>
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#cd7f32] animate-bounce"
                style={{ animationDelay: "100ms" }}
              ></span>
            </div>
            <p className="text-[12px] font-bold text-[#cd7f32] uppercase flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">
                person_alert
              </span>{" "}
              Looking for a Sub
            </p>
            <p className="text-[11px] text-on-surface-variant">
              Your notice for{" "}
              <span className="font-bold">Dhobighat Arena (Today)</span> is
              active and visible to local players.
            </p>
          </div>
        )}
        <div className="min-h-[160px] rounded-2xl border border-dashed border-outline-variant flex flex-col items-center justify-center p-6 bg-surface-container/30">
          <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center mb-3">
            <span className="material-symbols-outlined text-[32px] text-outline">
              shield_person
            </span>
          </div>
          <button
            onClick={() => {
              triggerHaptic("light");
              setShowAddFriendsModal(true);
            }}
            className="h-[40px] px-6 bg-surface-bright border border-outline text-on-surface rounded-xl font-bold text-[14px] uppercase active:bg-surface-variant transition-colors shadow-sm flex items-center gap-2 mb-2"
          >
            <span className="material-symbols-outlined text-[18px]">
              person_add
            </span>
            Add Friends
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setShowCreateModal(true);
            }}
            className="h-[48px] px-6 bg-surface-bright border border-outline text-on-surface rounded-xl font-bold text-[14px] uppercase active:bg-surface-variant transition-colors shadow-sm flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Create Squad
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setShowQRModal(true);
              setIsScanning(false);
            }}
            className="mt-3 text-[12px] font-bold text-primary flex items-center gap-1 uppercase"
          >
            <span className="material-symbols-outlined text-[16px]">
              qr_code_2
            </span>{" "}
            My QR Code
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setShowQRModal(true);
              setIsScanning(true);
            }}
            className="mt-3 text-[12px] font-bold text-secondary flex items-center gap-1 uppercase"
          >
            <span className="material-symbols-outlined text-[16px]">
              qr_code_scanner
            </span>{" "}
            Scan to Join
          </button>
        </div>
      </section>

      {/* Create Squad Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowCreateModal(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-[320px] bg-surface rounded-3xl p-6 border border-outline-variant shadow-2xl flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="anton text-[20px] text-on-surface uppercase tracking-wide">
                  Create Squad
                </h3>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-container active:scale-95 text-on-surface-variant"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[12px] font-bold text-on-surface-variant uppercase">
                  Squad Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kathmandu Kings"
                  className="w-full h-12 bg-surface-container border border-outline-variant rounded-xl px-4 text-[14px] text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[12px] font-bold text-on-surface-variant uppercase">
                  Theme Color
                </label>
                <div className="flex items-center gap-3">
                  {[
                    "bg-primary",
                    "bg-secondary",
                    "bg-tertiary",
                    "bg-[#cd7f32]",
                  ].map((color) => (
                    <button
                      key={color}
                      onClick={() => {
                        triggerHaptic("light");
                        setSquadColor(color);
                      }}
                      className={`w-10 h-10 rounded-full ${color} flex items-center justify-center transition-transform ${squadColor === color ? "ring-4 ring-outline scale-110" : "hover:scale-105 active:scale-95"}`}
                    >
                      {squadColor === color && (
                        <span className="material-symbols-outlined text-white text-[18px]">
                          check
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  triggerHaptic("success");
                  setShowCreateModal(false);
                  alert("Squad created!");
                }}
                className={`mt-2 w-full h-[48px] ${squadColor} text-on-primary rounded-xl font-bold text-[14px] uppercase active:opacity-80 shadow-sm transition-colors`}
              >
                Confirm & Create
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showQRModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowQRModal(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-[280px] bg-surface rounded-3xl p-6 border border-outline-variant shadow-2xl flex flex-col items-center gap-4 text-center"
            >
              <h3 className="anton text-[20px] text-on-surface uppercase tracking-wide">
                {isScanning ? "Scan QR Code" : "Join Squad"}
              </h3>
              <div className="p-4 bg-white rounded-xl shadow-inner w-full min-h-[180px] flex items-center justify-center relative overflow-hidden">
                {isScanning ? (
                  <Scanner
                    onScan={(result) => {
                      if (result && result.length > 0) {
                        triggerHaptic("success");
                        alert("Successfully scanned: " + result[0].rawValue);
                        setShowQRModal(false);
                      }
                    }}
                    components={{
                      audio: false,
                      onOff: false,
                      torch: false,
                      zoom: false,
                      finder: false,
                    }}
                    styles={{
                      container: {
                        width: "100%",
                        height: "100%",
                        position: "absolute",
                        inset: 0,
                        padding: 0,
                      },
                    }}
                  />
                ) : (
                  <QRCodeSVG
                    value="https://futsalnepal.com/join/123"
                    size={180}
                  />
                )}
              </div>
              <p className="text-[12px] text-on-surface-variant mt-2 font-bold">
                {isScanning
                  ? "Align camera with the squad's QR code."
                  : "Scan with device camera to quickly join the team."}
              </p>
              <button
                onClick={() => {
                  triggerHaptic("light");
                  setShowQRModal(false);
                }}
                className="mt-2 w-full h-[48px] bg-surface-bright border border-outline-variant text-on-surface rounded-xl font-bold text-[14px] uppercase active:bg-surface-variant shadow-sm"
              >
                Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Squad Rankings Section */}
      <section className="mt-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="label-caps text-on-surface-variant">Squad Rankings</h2>
          <span className="text-[10px] uppercase font-bold text-outline">
            Local Area
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {[
            { name: "Ktm Blasters", points: 42, match: 15, gd: "+18" },
            { name: "Patan Warriors", points: 38, match: 14, gd: "+12" },
            { name: "Valley Strikers", points: 35, match: 16, gd: "+8" },
            { name: "Boudha Boys", points: 30, match: 15, gd: "+2" },
          ].map((team, idx) => (
            <div
              key={idx}
              className="bg-surface-container rounded-xl p-3 border border-outline-variant flex items-center gap-3"
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-[14px] font-bold font-mono ${idx === 0 ? "bg-secondary text-on-secondary" : idx === 1 ? "bg-outline text-on-surface-variant" : idx === 2 ? "bg-[#cd7f32] text-white" : "bg-surface-variant text-on-surface-variant"}`}
              >
                #{idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-[14px] text-on-surface truncate">
                  {team.name}
                </h3>
                <p className="text-[10px] text-on-surface-variant uppercase flex gap-2">
                  <span>{team.match} Games</span>
                  <span className="text-tertiary">GD: {team.gd}</span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="block font-mono font-bold text-[18px] text-primary leading-none">
                  {team.points}
                </span>
                <span className="text-[10px] uppercase text-on-surface-variant font-bold">
                  PTS
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Friends Section */}
      <section className="mt-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="label-caps text-on-surface-variant">Friends Online</h2>
          <button
            onClick={() => {
              triggerHaptic("success");
              setShowInviteAllToast(true);
              setTimeout(() => setShowInviteAllToast(false), 3000);
            }}
            className="text-[10px] uppercase font-bold text-primary bg-primary/10 px-2 py-1 rounded-sm active:bg-primary/20 transition-colors"
          >
            Invite All
          </button>
        </div>
        <div className="flex flex-col gap-3">
          {[
            {
              name: "Sagar K.",
              status: "Online",
              isOnline: true,
              color: "bg-secondary",
              games: 12,
              goals: 8,
              assists: 3,
            },
            {
              name: "Ritesh J.",
              status: "In a match",
              isOnline: false,
              color: "bg-tertiary",
              games: 24,
              goals: 5,
              assists: 11,
            },
            {
              name: "Manish S.",
              status: "Online",
              isOnline: true,
              color: "bg-primary",
              games: 8,
              goals: 12,
              assists: 1,
            },
          ].map((friend, idx) => (
            <div
              key={idx}
              onClick={() => {
                triggerHaptic("light");
                setSelectedMember(friend);
              }}
              className="cursor-pointer bg-surface-container rounded-2xl p-3 border border-outline-variant flex items-center justify-between transition-transform active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div
                    className={`w-12 h-12 ${friend.color} border border-outline-variant rounded-full flex items-center justify-center font-bold text-surface shadow-sm`}
                  >
                    {friend.name.split(" ")[0][0]}
                    {friend.name.split(" ")[1][0]}
                  </div>
                  {friend.isOnline && (
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-primary border-2 border-surface-container rounded-full"></div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-[16px] text-on-surface leading-tight">
                    {friend.name}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                    {friend.status}
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic("medium");
                }}
                className="h-[36px] px-4 bg-surface-bright border border-outline-variant text-on-surface rounded-lg font-bold text-[12px] uppercase active:bg-surface-variant transition-colors shadow-sm"
              >
                Challenge
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Team Skill Matrix */}
      <motion.section
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="mt-6 border-t border-outline-variant pt-4"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="label-caps text-on-surface-variant flex items-center gap-2">
            Team Skill Matrix
            <button
              onClick={handleShareQR}
              className="active:scale-90 transition-transform"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">
                share
              </span>
            </button>
          </h2>
          <div className="flex items-center gap-2">
            <select
              value={compareTeam}
              onChange={(e) => {
                triggerHaptic("light");
                setCompareTeam(e.target.value);
              }}
              className={`text-[10px] uppercase font-bold pl-3 pr-7 py-0.5 rounded-full border transition-colors outline-none cursor-pointer appearance-none bg-no-repeat ${compareTeam !== "None" ? "bg-[#cd7f32]/20 text-[#cd7f32] border-[#cd7f32]/50" : "bg-surface-bright text-on-surface-variant border-outline-variant hover:bg-surface-variant"}`}
              style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22currentColor%22%3E%3Cpath%20d%3D%22M7%2010l5%205%205-5z%22%2F%3E%3C%2Fsvg%3E")', backgroundPosition: 'calc(100% - 6px) center', backgroundSize: '12px' }}
            >
              <option value="None">Compare</option>
              <option value="Local Avg">Local Avg</option>
              <option value="Patan Warriors">Patan Warriors</option>
              <option value="Blasters">Blasters</option>
            </select>
            <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">
              Updated
            </span>
          </div>
        </div>
        <div className="w-full h-[220px] bg-surface-container rounded-2xl border border-outline-variant p-2 pointer-events-none">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart
              cx="50%"
              cy="50%"
              outerRadius="65%"
              data={[
                { subject: "Offense", A: 85, B: compareTeam !== "None" ? 75 : null, fullMark: 100 },
                { subject: "Defense", A: 70, B: compareTeam !== "None" ? 85 : null, fullMark: 100 },
                { subject: "Speed", A: 90, B: compareTeam !== "None" ? 60 : null, fullMark: 100 },
                { subject: "Stamina", A: 65, B: compareTeam !== "None" ? 80 : null, fullMark: 100 },
                { subject: "Teamwork", A: 95, B: compareTeam !== "None" ? 70 : null, fullMark: 100 },
                { subject: "Agility", A: 80, B: compareTeam !== "None" ? 65 : null, fullMark: 100 },
              ]}
            >
              <PolarGrid stroke="#6b7280" strokeOpacity={0.2} />
              <PolarAngleAxis
                dataKey="subject"
                tick={{ fill: "#9ca3af", fontSize: 10, fontWeight: "bold" }}
              />
              <Radar
                name="Valley Strikers"
                dataKey="A"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.4}
              />
              {compareTeam !== "None" && (
                <Radar
                  name={compareTeam}
                  dataKey="B"
                  stroke="#cd7f32"
                  fill="#cd7f32"
                  fillOpacity={0.4}
                />
              )}
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex items-center justify-between bg-surface-container px-4 py-3 rounded-xl border border-outline-variant shadow-sm">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase text-on-surface-variant font-bold">
              Total Games
            </span>
            <span className="text-[16px] mono font-bold text-on-surface">
              42
            </span>
          </div>
          <div className="h-8 w-px bg-outline-variant"></div>
          <div className="flex flex-col text-right">
            <span className="text-[10px] uppercase text-on-surface-variant font-bold">
              Win Rate
            </span>
            <span className="text-[16px] mono font-bold text-primary">68%</span>
          </div>
        </div>
        {compareTeam !== "None" && (
          <div className="flex items-center justify-center gap-4 mt-2 mb-2 text-[10px] font-bold uppercase">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#10b981]"></span> Valley
              Strikers
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#cd7f32]"></span> {compareTeam}
            </span>
          </div>
        )}
      </motion.section>

      {/* Team Chat Section */}
      <section className="mt-6 border-t border-outline-variant pt-4 pb-6">
        <h2 className="label-caps text-on-surface-variant mb-3">Team Chat</h2>
        <div className="bg-surface-container rounded-2xl flex flex-col h-[280px] border border-outline-variant overflow-hidden">
          <div className="flex-1 p-3 overflow-y-auto flex flex-col gap-3">
            {chatMessages.map((msg, i) => {
              const showDate = i === 0 || chatMessages[i - 1]?.date !== msg.date;
              return (
                <React.Fragment key={i}>
                  {showDate && (
                    <div className="flex justify-center my-2">
                       <span className="text-[10px] font-bold text-on-surface-variant bg-surface-variant px-2 py-0.5 rounded-md uppercase">
                         {msg.date || "Today"}
                       </span>
                    </div>
                  )}
                  <div
                    className={`flex flex-col ${msg.sender === "You" ? "items-end" : "items-start"}`}
                  >
                    <span className="text-[10px] text-on-surface-variant mb-1 font-bold ml-1 mr-1">
                      {msg.sender === "You" ? "You" : msg.sender} • {msg.time}
                    </span>
                    <div className="flex items-end gap-1">
                      {msg.sender !== "You" && (
                         <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[10px] font-bold mb-1 border border-primary/30">
                           {msg.sender.charAt(0)}
                         </div>
                      )}
                      <div
                        className={`px-3 py-2 rounded-xl text-[13px] max-w-[85%] ${msg.sender === "You" ? "bg-primary text-on-primary rounded-tr-sm" : "bg-surface-bright text-on-surface border border-outline-variant rounded-tl-sm"}`}
                      >
                        {msg.text}
                      </div>
                      {msg.sender === "You" && (
                         <span className="material-symbols-outlined text-[12px] text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                            {msg.seen ? 'done_all' : 'check'}
                         </span>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <div className="p-2 bg-surface border-t border-outline-variant flex items-center gap-2">
            <input
              type="text"
              value={newMsg}
              onChange={(e) => setNewMsg(e.target.value)}
              placeholder="Send message..."
              className="flex-1 h-[40px] bg-surface-container rounded-lg px-3 text-[13px] text-on-surface outline-none border border-outline-variant focus:border-primary transition-colors"
              onKeyDown={(e) => {
                if (e.key === "Enter" && newMsg.trim()) {
                  triggerHaptic("light");
                  setChatMessages([
                    ...chatMessages,
                    {
                      sender: "You",
                      text: newMsg.trim(),
                      time: new Date().toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                      date: "Today",
                      seen: false,
                    },
                  ]);
                  setNewMsg("");
                }
              }}
            />
            <button
              onClick={() => {
                if (newMsg.trim()) {
                  triggerHaptic("light");
                  setChatMessages([
                    ...chatMessages,
                    {
                      sender: "You",
                      text: newMsg.trim(),
                      time: new Date().toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                      date: "Today",
                      seen: false,
                    },
                  ]);
                  setNewMsg("");
                }
              }}
              className="w-[40px] h-[40px] bg-primary text-on-primary rounded-lg flex items-center justify-center active:scale-95 transition-transform shrink-0 shadow-sm"
            >
              <span className="material-symbols-outlined text-[20px]">
                send
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Friend Modal */}
      <AnimatePresence>
        {selectedMember && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSelectedMember(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-[320px] bg-surface rounded-3xl p-6 border border-outline-variant shadow-2xl flex flex-col gap-4 text-center overflow-hidden"
            >
              <div
                className={`absolute top-0 left-0 right-0 h-16 ${selectedMember.color} opacity-20`}
              ></div>
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className={`w-20 h-20 ${selectedMember.color} border-4 border-surface rounded-full flex items-center justify-center font-bold text-[28px] text-surface shadow-md -mt-2 mb-3`}
                >
                  {selectedMember.name.split(" ")[0][0]}
                  {selectedMember.name.split(" ")[1][0]}
                </div>
                <h3 className="anton text-[24px] text-on-surface uppercase tracking-wide leading-none">
                  {selectedMember.name}
                </h3>
                <p className="text-[12px] text-on-surface-variant font-bold mt-1 flex items-center gap-1">
                  {selectedMember.isOnline && (
                    <span className="w-2 h-2 rounded-full bg-primary inline-block"></span>
                  )}
                  {selectedMember.status}
                </p>
              </div>

              <div className="flex gap-2">
                <div className="flex-1 bg-surface-container rounded-xl p-3 flex flex-col items-center border border-outline-variant">
                  <span className="mono text-[24px] leading-none text-tertiary">
                    {selectedMember.games}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-bold uppercase mt-1">
                    Games
                  </span>
                </div>
                <div className="flex-1 bg-surface-container rounded-xl p-3 flex flex-col items-center border border-outline-variant">
                  <span className="mono text-[24px] leading-none text-primary">
                    {selectedMember.goals}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-bold uppercase mt-1">
                    Goals
                  </span>
                </div>
                <div className="flex-1 bg-surface-container rounded-xl p-3 flex flex-col items-center border border-outline-variant">
                  <span className="mono text-[24px] leading-none text-secondary">
                    {selectedMember.assists}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-bold uppercase mt-1">
                    Assists
                  </span>
                </div>
              </div>

              <div className="text-left mt-2">
                <h4 className="label-caps mb-2 text-on-surface-variant">
                  Recent Matches
                </h4>
                <div className="flex items-center gap-2 text-[12px] text-on-surface bg-surface-container-high px-3 py-2 rounded-lg mb-1 border border-outline-variant">
                  <span className="material-symbols-outlined text-[14px]">
                    sports_soccer
                  </span>{" "}
                  Chakrapath Arena (Won 5-3)
                </div>
                <div className="flex items-center gap-2 text-[12px] text-on-surface bg-surface-container-high px-3 py-2 rounded-lg border border-outline-variant">
                  <span className="material-symbols-outlined text-[14px]">
                    sports_soccer
                  </span>{" "}
                  Dhobighat Arena (Lost 2-4)
                </div>
              </div>

              <button
                onClick={() => {
                  triggerHaptic("light");
                  setSelectedMember(null);
                }}
                className="mt-3 w-full h-[48px] bg-surface-bright border border-outline-variant text-on-surface rounded-xl font-bold text-[14px] uppercase active:bg-surface-variant shadow-sm transition-colors"
              >
                Close Profile
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Share Modal & Toast */}
      <AnimatePresence>
        {showShareMenu && (
          <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 pb-8 sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowShareMenu(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-surface w-full max-w-[390px] rounded-3xl p-6 relative z-[61] border border-outline-variant shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="anton text-[20px] uppercase text-on-surface">
                  Share Team Info
                </h3>
                <button
                  onClick={() => setShowShareMenu(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-container active:scale-95 text-on-surface-variant"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  onClick={handleNativeShare}
                  className="flex items-center gap-3 p-4 bg-primary/10 rounded-xl text-primary hover:bg-primary/20 transition-colors border border-primary/20 text-[14px] font-bold uppercase overflow-hidden"
                >
                  <span
                    className="material-symbols-outlined shrink-0 text-[18px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    share
                  </span>
                  <span className="truncate">Share natively</span>
                </button>
                <button
                  onClick={handleCopyLink}
                  className="flex items-center gap-3 p-4 bg-surface-container rounded-xl text-on-surface hover:bg-surface-variant transition-colors border border-outline text-[14px] font-bold uppercase overflow-hidden"
                >
                  <span className="material-symbols-outlined shrink-0 text-[18px]">
                    link
                  </span>
                  <span className="truncate">Copy public link</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showShareToast && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-[100px] left-1/2 -translate-x-1/2 bg-surface-variant text-on-surface px-4 py-3 rounded-full text-[12px] font-bold shadow-2xl z-[70] whitespace-nowrap border border-outline-variant flex items-center gap-2"
          >
            <span
              className="material-symbols-outlined text-[16px] text-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
            Link Copied & Shared!
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showInviteAllToast && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-[100px] left-1/2 -translate-x-1/2 bg-surface-variant text-on-surface px-4 py-3 rounded-full text-[12px] font-bold shadow-2xl z-[70] whitespace-nowrap border border-outline-variant flex items-center gap-2"
          >
            <span
              className="material-symbols-outlined text-[16px] text-primary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              send
            </span>
            Match Invites Sent!
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddFriendsModal && (
          <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 pb-8 sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowAddFriendsModal(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-surface w-full max-w-[390px] rounded-3xl p-6 relative z-[61] border border-outline-variant shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="anton text-[20px] uppercase text-on-surface">
                  Add Friends
                </h3>
                <button
                  onClick={() => setShowAddFriendsModal(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-container active:scale-95 text-on-surface-variant"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
              <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">
                {[
                  "Bikash M.",
                  "Sandip C.",
                  "Anish K.",
                  "Rojan P.",
                  "Dipesh T.",
                ].map((contact, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-surface-bright rounded-xl border border-outline-variant"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary/10 text-primary border border-primary/20 rounded-full flex items-center justify-center font-bold text-[14px]">
                        {contact.split(" ")[0][0]}
                        {contact.split(" ")[1][0]}
                      </div>
                      <span className="font-bold text-[14px] text-on-surface">
                        {contact}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        const btn = e.currentTarget;
                        triggerHaptic("success");
                        btn.innerHTML = "Sent";
                        btn.className =
                          "text-[10px] uppercase font-bold text-on-surface-variant bg-surface-variant px-3 py-1.5 rounded-md";
                        btn.disabled = true;
                      }}
                      className="text-[10px] uppercase font-bold text-primary bg-primary/10 active:bg-primary/20 px-3 py-1.5 rounded-md transition-colors"
                    >
                      Invite
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const performanceData = [
  { name: "W1", value: 0.4 },
  { name: "W2", value: 0.8 },
  { name: "W3", value: 1.2 },
  { name: "W4", value: 0.9 },
  { name: "W5", value: 1.5 },
];

const ProfileTab: React.FC<{
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
  favorites: string[];
  lang: "en" | "ne";
  setLang: (l: "en" | "ne") => void;
}> = ({ theme, setTheme, favorites, lang, setLang }) => {
  const chartColor = theme === "dark" ? "#4edea3" : "#10b981";
  const [monthlyGoal, setMonthlyGoal] = useState(15);
  const currentGames = 12;
  const progress = Math.min(currentGames / monthlyGoal, 1);
  const [showDashboard, setShowDashboard] = useState(false);
  const [showExportOverlay, setShowExportOverlay] = useState(false);

  const radarData = [
    { subject: "Attacking", A: 120, fullMark: 150 },
    { subject: "Defending", A: 98, fullMark: 150 },
    { subject: "Passing", A: 86, fullMark: 150 },
    { subject: "Stamina", A: 99, fullMark: 150 },
    { subject: "Shooting", A: 85, fullMark: 150 },
    { subject: "Pace", A: 65, fullMark: 150 },
  ];

  return (
    <motion.div
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -20, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-6 pb-6"
    >
      <div className="flex flex-col items-center py-6">
        <div className="w-24 h-24 bg-primary text-on-primary rounded-full flex items-center justify-center text-[40px] tracking-wider anton mb-4 border-4 border-surface-container shadow-md">
          BT
        </div>
        <h2 className="anton text-[28px] uppercase tracking-wider text-on-surface">
          Birat Thapa
        </h2>
        <p className="text-on-surface-variant text-[14px] font-bold flex items-center gap-1 mt-1 mb-4">
          <span className="material-symbols-outlined text-[16px]">
            location_on
          </span>{" "}
          Kathmandu, Nepal
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              triggerHaptic("medium");
              setShowDashboard(true);
            }}
            className="w-[200px] bg-primary/10 text-primary border border-primary/30 rounded-full py-2 font-bold text-[12px] uppercase active:bg-primary/20 transition-colors"
          >
            View Detailed Dashboard
          </button>
          <button
            onClick={() => {
               triggerHaptic("medium");
               setShowExportOverlay(true);
            }}
            className="w-[36px] h-[36px] bg-surface-container text-primary border border-outline-variant rounded-full flex items-center justify-center active:bg-surface-variant transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[16px]">ios_share</span>
          </button>
        </div>
      </div>

      {/* Dashboard Modal */}
      <AnimatePresence>
        {showDashboard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface pointer-events-auto overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="w-full min-h-full max-w-[390px] mx-auto bg-surface flex flex-col pt-safe px-4 pb-6 relative"
            >
              <div className="flex items-center justify-between py-4 mb-4 border-b border-outline-variant sticky top-0 bg-surface z-10">
                <h2 className="anton uppercase text-[24px]">
                  Player Dashboard
                </h2>
                <button
                  onClick={() => {
                    triggerHaptic("light");
                    setShowDashboard(false);
                  }}
                  className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center active:scale-95 transition-transform border border-outline-variant"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              {/* Position & Heatmap */}
              <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant mb-6 shadow-sm">
                <h3 className="label-caps text-on-surface-variant mb-4 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">
                    radar
                  </span>{" "}
                  Playing Attributes
                </h3>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart
                      cx="50%"
                      cy="50%"
                      outerRadius="70%"
                      data={radarData}
                    >
                      <PolarGrid stroke="var(--color-outline-variant)" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{
                          fill: "var(--color-on-surface-variant)",
                          fontSize: 10,
                          fontWeight: "bold",
                        }}
                      />
                      <PolarRadiusAxis
                        angle={30}
                        domain={[0, 150]}
                        tick={false}
                        axisLine={false}
                      />
                      <Radar
                        name="Attributes"
                        dataKey="A"
                        stroke="var(--color-primary)"
                        fill="var(--color-primary)"
                        fillOpacity={0.4}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant flex flex-col items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-secondary text-[32px] mb-2">
                    trending_up
                  </span>
                  <span className="mono text-[28px] font-bold text-on-surface leading-none">
                    8
                  </span>
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant mt-1 text-center">
                    Peak Win Streak
                  </span>
                </div>
                <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant flex flex-col items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[#cd7f32] text-[32px] mb-2">
                    sports_score
                  </span>
                  <span className="mono text-[28px] font-bold text-on-surface leading-none">
                    4.2
                  </span>
                  <span className="text-[10px] uppercase font-bold text-on-surface-variant mt-1 text-center">
                    Avg Goals / Game
                  </span>
                </div>
              </div>

              <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm mb-6">
                <h3 className="label-caps text-on-surface-variant mb-3 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">
                    bar_chart
                  </span>{" "}
                  Historical Summary
                </h3>
                <div className="flex flex-col gap-3">
                  <div className="flex justify-between items-center bg-surface-bright px-3 py-2 rounded-xl border border-outline-variant">
                    <span className="text-[12px] font-bold text-on-surface">
                      Total Assists
                    </span>
                    <span className="mono font-bold text-primary text-[14px]">
                      86
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-surface-bright px-3 py-2 rounded-xl border border-outline-variant">
                    <span className="text-[12px] font-bold text-on-surface">
                      Clean Sheets (As Def.)
                    </span>
                    <span className="mono font-bold text-secondary text-[14px]">
                      14
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-surface-bright px-3 py-2 rounded-xl border border-outline-variant">
                    <span className="text-[12px] font-bold text-on-surface">
                      Total Distance
                    </span>
                    <span className="mono font-bold text-tertiary text-[14px]">
                      320.5 km
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Recent Bookings */}
      <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm relative overflow-hidden mt-4">
        <div className="absolute top-0 right-0 w-32 h-32 bg-secondary/5 rounded-bl-[100%] pointer-events-none"></div>
        <h3 className="label-caps text-on-surface-variant mb-3 flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px] text-secondary">
            history
          </span>
          Recent Bookings
        </h3>
        <div className="flex flex-col gap-2">
          {[
            { name: "Dhobighat Arena", date: "2 days ago" },
            { name: "Baluwatar Futsal", date: "Last week" },
            { name: "Chakrapath Arena", date: "3 weeks ago" },
          ].map((booking, i) => (
            <div
              key={i}
              className="flex items-center justify-between bg-surface-bright px-3 py-2 rounded-xl border border-outline-variant"
            >
              <div>
                <span className="text-[14px] font-bold text-on-surface block">
                  {booking.name}
                </span>
                <span className="text-[10px] text-on-surface-variant block">
                  {booking.date}
                </span>
              </div>
              <button
                onClick={() => triggerHaptic("light")}
                className="text-[10px] uppercase font-bold text-secondary bg-secondary/10 px-2 py-1 rounded-sm active:bg-secondary/20 transition-colors"
              >
                Re-book
              </button>
            </div>
          ))}
        </div>
      </div>
      {favorites.length > 0 && (
        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-[100%] pointer-events-none"></div>
          <h3 className="label-caps text-on-surface-variant mb-3 flex items-center gap-1">
            <span
              className="material-symbols-outlined text-[16px] text-error"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              favorite
            </span>
            Favorited Courts (Recent)
          </h3>
          <div className="flex flex-col gap-2">
            {[...favorites].reverse().map((fav, i) => (
              <div
                key={i}
                className="flex items-center justify-between bg-surface-bright px-3 py-2 rounded-xl border border-outline-variant"
              >
                <span className="text-[14px] font-bold text-on-surface">
                  {fav}
                </span>
                <button className="text-[10px] uppercase font-bold text-primary bg-primary/10 px-2 py-1 rounded-sm active:bg-primary/20 transition-colors">
                  Book Again
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Futsal Rewards */}
      <div className="bg-surface-container rounded-2xl p-5 border border-outline-variant shadow-sm">
        <h3 className="label-caps text-on-surface-variant mb-3 flex items-center gap-1">
          <span className="material-symbols-outlined text-[18px] text-[#cd7f32]">
            social_leaderboard
          </span>{" "}
          Futsal Rewards
        </h3>
        <div className="mb-5">
          <div className="flex justify-between items-end mb-1">
            <span className="text-[14px] font-bold text-on-surface">
              12{" "}
              <span className="text-[12px] font-normal text-on-surface-variant">
                / 20 Games
              </span>
            </span>
            <span className="text-[10px] uppercase font-bold text-primary">
              Level 2
            </span>
          </div>
          <div className="w-full bg-surface border border-outline-variant rounded-full h-3 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: "60%", transition: "width 1s ease-in-out" }}
            ></div>
          </div>
        </div>
        <div className="flex gap-4 overflow-x-auto scrollbar-hide -mx-1 px-1">
          <div className="shrink-0 flex flex-col items-center gap-2 w-[72px]">
            <div className="w-[52px] h-[52px] rounded-full bg-secondary/10 border-2 border-secondary text-secondary flex items-center justify-center shadow-sm relative">
              <span className="material-symbols-outlined text-[24px]">
                flag
              </span>
            </div>
            <span className="text-[10px] font-bold text-center leading-tight">
              First Match
            </span>
          </div>
          <div className="shrink-0 flex flex-col items-center gap-2 w-[72px]">
            <div className="w-[52px] h-[52px] rounded-full bg-primary/10 border-2 border-primary text-primary flex items-center justify-center shadow-sm relative">
              <span className="material-symbols-outlined text-[24px]">
                sports_soccer
              </span>
              <div className="absolute -bottom-2 bg-primary text-on-primary px-1.5 rounded-[4px] text-[8px] font-bold uppercase truncate max-w-[64px]">
                10+ Games
              </div>
            </div>
            <span className="text-[10px] font-bold text-center leading-tight">
              Frequent Player
            </span>
          </div>
          <div className="shrink-0 flex flex-col items-center gap-2 w-[72px] opacity-40 grayscale">
            <div className="w-[52px] h-[52px] rounded-full bg-surface text-on-surface-variant border-2 border-outline-variant flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[24px]">
                workspace_premium
              </span>
            </div>
            <span className="text-[10px] font-bold text-center leading-tight">
              Pro Ranked
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Goal Progress */}
      <div className="bg-surface-container rounded-2xl p-5 border border-outline-variant shadow-sm flex items-center justify-between">
        <div>
          <h3 className="label-caps text-on-surface-variant mb-1">
            Monthly Goal
          </h3>
          <p className="text-[12px] text-on-surface font-bold">
            {currentGames} of{" "}
            <input
              type="number"
              value={monthlyGoal}
              onChange={(e) => setMonthlyGoal(Number(e.target.value) || 1)}
              className="w-10 bg-transparent border-b border-outline-variant font-mono text-primary outline-none"
              min="1"
            />{" "}
            games played
          </p>
        </div>
        <div className="relative w-16 h-16 transform -rotate-90">
          <svg viewBox="0 0 36 36" className="w-full h-full">
            <circle
              cx="18"
              cy="18"
              r="16"
              fill="none"
              className="stroke-surface-variant"
              strokeWidth="4"
            />
            <circle
              cx="18"
              cy="18"
              r="16"
              fill="none"
              className="stroke-primary"
              strokeWidth="4"
              strokeDasharray="100.53"
              strokeDashoffset={100.53 * (1 - progress)}
              strokeLinecap="round"
              style={{ transition: "stroke-dashoffset 0.5s ease-in-out" }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center transform rotate-90 text-[12px] font-bold text-on-surface">
            {Math.round(progress * 100)}%
          </span>
        </div>
      </div>

      {/* Monthly Performance Chart */}
      <div className="bg-surface-container rounded-2xl p-5 border border-outline-variant shadow-sm">
        <h3 className="label-caps text-on-surface-variant mb-4">
          Monthly Performance
        </h3>
        <div className="h-[140px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={performanceData}
              margin={{ top: 0, right: 0, left: -25, bottom: 0 }}
            >
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: "var(--color-outline)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--color-outline)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--color-surface-bright)" }}
                contentStyle={{
                  backgroundColor: "var(--color-surface)",
                  borderColor: "var(--color-outline-variant)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(val: number) => [`${val} Goals/Game`, "Ratio"]}
              />
              <Bar
                dataKey="value"
                fill={chartColor}
                radius={[4, 4, 0, 0]}
                barSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-center text-[10px] text-on-surface-variant font-bold uppercase tracking-widest mt-2">
          Goal-to-Game Ratio (Last 30 Days)
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => {
            triggerHaptic("light");
            setLang(lang === "en" ? "ne" : "en");
          }}
          className="bg-surface-container border border-outline-variant rounded-2xl p-5 flex flex-col items-center gap-3 active:bg-surface-variant transition-transform active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-primary text-[28px]">
            translate
          </span>
          <span className="label-caps text-on-surface">
            {t("lang_label", lang)}
          </span>
        </button>
        <button className="bg-surface-container border border-outline-variant rounded-2xl p-5 flex flex-col items-center gap-3 active:bg-surface-variant transition-transform active:scale-[0.98]">
          <span className="material-symbols-outlined text-secondary text-[28px]">
            payment
          </span>
          <span className="label-caps text-on-surface">
            {t("payments", lang)}
          </span>
        </button>
        <button
          onClick={() => {
            triggerHaptic("medium");
            setTheme(theme === "light" ? "dark" : "light");
          }}
          className="bg-surface-container border border-outline-variant rounded-2xl p-5 flex flex-col items-center gap-3 active:bg-surface-variant transition-transform active:scale-[0.98] col-span-2"
        >
          <span className="material-symbols-outlined text-tertiary text-[28px]">
            {theme === "light" ? "dark_mode" : "light_mode"}
          </span>
          <span className="label-caps text-on-surface">
            {theme === "light" ? t("theme_dark", lang) : t("theme_light", lang)}
          </span>
        </button>
      </div>

      <AnimatePresence>
        {showExportOverlay && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface pointer-events-auto px-4 mt-safe">
            <div className="absolute top-4 right-4 z-20">
               <button
                 onClick={() => {
                   triggerHaptic("light");
                   setShowExportOverlay(false);
                 }}
                 className="w-10 h-10 bg-surface-container text-on-surface border border-outline-variant rounded-full flex items-center justify-center"
               >
                  <span className="material-symbols-outlined text-[16px]">close</span>
               </button>
            </div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#1C1F1D] text-white w-full max-w-[340px] aspect-[4/5] rounded-[32px] p-6 flex flex-col items-center justify-between border border-[#3e423f] shadow-2xl overflow-hidden relative"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-bl-[100%] pointer-events-none filter blur-xl"></div>
              <div className="flex flex-col items-center relative z-10 w-full mt-4">
                 <div className="w-16 h-16 bg-primary text-black rounded-full flex items-center justify-center text-[28px] tracking-wider anton mb-3 border-2 border-black">
                   BT
                 </div>
                 <h2 className="anton text-[32px] uppercase tracking-wider text-white leading-none">
                   Birat Thapa
                 </h2>
                 <p className="text-[#a1a1aa] text-[12px] font-bold mt-1 uppercase flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">bolt</span> Pro Ranked
                 </p>
              </div>
              <div className="w-full relative z-10 -ml-4 -mt-2">
                 <ResponsiveContainer width={260} height={200} className="mx-auto">
                    <RadarChart cx="50%" cy="50%" outerRadius="60%" data={radarData}>
                      <PolarGrid stroke="#3e423f" />
                      <PolarAngleAxis dataKey="subject" tick={{ fill: "#a1a1aa", fontSize: 9, fontWeight: "bold" }} />
                      <Radar dataKey="A" stroke="#10b981" fill="#10b981" fillOpacity={0.4} />
                    </RadarChart>
                 </ResponsiveContainer>
              </div>
              <div className="flex w-full justify-between items-end relative z-10 px-2 mt-auto">
                 <div className="flex flex-col">
                    <span className="text-[10px] text-[#a1a1aa] uppercase font-bold tracking-wider">Rating</span>
                    <span className="anton text-[36px] text-primary leading-none">92.4</span>
                 </div>
                 <div className="flex items-center gap-1 mb-2 opacity-80">
                     <span className="material-symbols-outlined text-[14px] text-white">sports_soccer</span>
                     <span className="text-[10px] font-bold uppercase tracking-widest text-white">Futsal Nepal</span>
                 </div>
              </div>
            </motion.div>
            <div className="absolute bottom-12 flex items-center gap-4">
               <button onClick={() => { triggerHaptic("medium"); setShowExportOverlay(false); }} className="h-[48px] px-6 bg-surface-container border border-outline-variant rounded-full text-[12px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">download</span> Save Image
               </button>
               <button onClick={() => { triggerHaptic("medium"); setShowExportOverlay(false); }} className="h-[48px] px-6 bg-primary text-on-primary rounded-full text-[12px] font-bold uppercase tracking-wider shadow-[0_4px_12px_rgba(16,185,129,0.3)] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">share</span> Share
               </button>
            </div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

type Notification = {
  id: string;
  title: string;
  message: string;
  icon: string;
};

export default function App() {
  const [activeTab, setActiveTab] = useState("play");
  const [hasNotification, setHasNotification] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [isThemeTransitioning, setIsThemeTransitioning] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [lang, setLang] = useState<"en" | "ne">("en");
  const [needSub, setNeedSub] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([
    {
      id: "initial",
      title: "Welcome Back",
      message: "Ready for another match?",
      icon: "emoji_events",
    },
  ]);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setNotifications((prev) => [
        ...prev,
        {
          id: "invite_1",
          title: "Match Invite",
          message: "Sagar K. created a match tomorrow at 6 PM.",
          icon: "mail",
        },
      ]);
      triggerHaptic("medium");
    }, 12000);

    const t2 = setTimeout(() => {
      setNotifications((prev) => [
        ...prev,
        {
          id: "alert_1",
          title: "Upcoming Booking",
          message: "Match at Chakrapath Arena starts in 2 hours!",
          icon: "alarm",
        },
      ]);
      triggerHaptic("heavy");
    }, 25000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const toggleFavorite = (court: string) => {
    setFavorites((prev) =>
      prev.includes(court) ? prev.filter((c) => c !== court) : [...prev, court],
    );
  };

  const handleThemeToggle = (newTheme: "light" | "dark") => {
    setIsThemeTransitioning(true);
    setTheme(newTheme);
    setTimeout(() => {
      setIsThemeTransitioning(false);
    }, 500);
  };

  return (
    <div className={`flex justify-center bg-gray-100 min-h-screen ${theme}`}>
      {/* Mobile Frame constrained to 390px */}
      <div className="w-full max-w-[390px] bg-kinetic bg-background relative h-screen overflow-hidden border-x border-outline-variant shadow-2xl flex flex-col text-on-surface selection:bg-primary/20">
        {/* Theme Transition Overlay */}
        <AnimatePresence>
          {isThemeTransitioning && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className={`absolute inset-0 z-[100] pointer-events-none ${theme === "dark" ? "bg-[#0b1326]" : "bg-[#ffffff]"}`}
            />
          )}
        </AnimatePresence>

        {/* Notifications Toast Container */}
        <div className="absolute top-[20px] left-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
          <AnimatePresence>
            {notifications.map((n) => (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                className="pointer-events-auto bg-surface/95 backdrop-blur-md rounded-2xl p-3 border border-outline-variant shadow-xl flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <span className="material-symbols-outlined">{n.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-[14px] text-on-surface">
                    {n.title}
                  </h4>
                  <p className="text-[12px] text-on-surface-variant leading-tight mt-0.5">
                    {n.message}
                  </p>
                </div>
                <button
                  onClick={() =>
                    setNotifications((prev) =>
                      prev.filter((nx) => nx.id !== n.id),
                    )
                  }
                  className="p-1 text-outline active:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Fixed Header */}
        <header className="shrink-0 h-[48px] border-b border-outline-variant z-50 flex items-center px-4 justify-between bg-surface/95 backdrop-blur-sm">
          <h1 className="anton text-primary text-[24px] tracking-widest uppercase mt-1">
            FUTSAL NEPAL
          </h1>
          <button
            className="h-[48px] w-[48px] flex items-center justify-end text-on-surface active:scale-95 transition-transform relative"
            onClick={() => setHasNotification(!hasNotification)}
          >
            <span className="material-symbols-outlined text-[24px]">
              notifications
            </span>
            {hasNotification && (
              <span className="absolute top-3 right-[7px] w-[9px] h-[9px] bg-error rounded-full border-[1.5px] border-surface animate-pulse"></span>
            )}
          </button>
        </header>

        {/* Scrollable Content with Framer Motion AnimatePresence */}
        <main className="flex-1 p-4 flex flex-col overflow-y-auto overflow-x-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === "play" && (
              <PlayTab
                key="play"
                favorites={favorites}
                toggleFavorite={toggleFavorite}
                lang={lang}
                needSub={needSub}
                setNeedSub={setNeedSub}
              />
            )}
            {activeTab === "activity" && (
              <ActivityTab key="activity" lang={lang} />
            )}
            {activeTab === "teams" && (
              <TeamsTab key="teams" needSub={needSub} />
            )}
            {activeTab === "profile" && (
              <ProfileTab
                key="profile"
                theme={theme}
                setTheme={handleThemeToggle}
                favorites={favorites}
                lang={lang}
                setLang={setLang}
              />
            )}
          </AnimatePresence>
        </main>

        {/* Persistent Bottom Navigation (Safe Area 80px) */}
        <nav className="shrink-0 h-[80px] bg-surface/95 backdrop-blur-sm border-t border-outline-variant flex justify-around items-start pt-[12px] z-50">
          <button
            onClick={() => {
              triggerHaptic("light");
              setActiveTab("play");
            }}
            className={`flex flex-col items-center gap-1 min-w-[64px] transition-colors ${activeTab === "play" ? "text-primary" : "text-outline hover:text-on-surface-variant"}`}
          >
            <span className="material-symbols-outlined text-[24px]">
              sports_soccer
            </span>
            <span className="label-caps text-[10px]">{t("play", lang)}</span>
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setActiveTab("activity");
            }}
            className={`flex flex-col items-center gap-1 min-w-[64px] transition-colors ${activeTab === "activity" ? "text-primary" : "text-outline hover:text-on-surface-variant"}`}
          >
            <span className="material-symbols-outlined text-[24px]">
              history
            </span>
            <span className="label-caps text-[10px]">
              {t("activity", lang)}
            </span>
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setActiveTab("teams");
            }}
            className={`flex flex-col items-center gap-1 min-w-[64px] transition-colors ${activeTab === "teams" ? "text-primary" : "text-outline hover:text-on-surface-variant"}`}
          >
            <span className="material-symbols-outlined text-[24px]">
              groups
            </span>
            <span className="label-caps text-[10px]">{t("teams", lang)}</span>
          </button>
          <button
            onClick={() => {
              triggerHaptic("light");
              setActiveTab("profile");
            }}
            className={`flex flex-col items-center gap-1 min-w-[64px] transition-colors ${activeTab === "profile" ? "text-primary" : "text-outline hover:text-on-surface-variant"}`}
          >
            <span className="material-symbols-outlined text-[24px]">
              person
            </span>
            <span className="label-caps text-[10px]">{t("profile", lang)}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
