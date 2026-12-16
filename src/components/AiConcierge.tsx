"use client";

import React, { useState } from "react";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PackagePlan } from "@/lib/types";

interface ChatMsg {
  id: string;
  sender: "ai" | "user";
  text: string;
  recommendedPkg?: PackagePlan;
}

export default function AiConcierge() {
  const {
    lang,
    conciergeOpen,
    setConciergeOpen,
    packages,
    promotions,
    studioSettings,
    setActiveTab,
    setSelectedPackageIdForCheckout,
  } = useApp();

  const activePkgs = packages.filter((p) => p.isActive);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      sender: "ai",
      text:
        lang === "vi"
          ? "Xin chào! Mình là Trợ lý AI của Fa TANGO 🌹. Bạn mới đến Wednesday Practilonga lần đầu (chỉ 80k!) hay muốn mình tính giúp gói tiết kiệm nhất theo lịch đi nhảy của bạn?"
          : "Welcome! I'm the Fa TANGO AI Concierge 🌹. Is it your first time at Wednesday Practilonga (only 80k!), or would you like me to calculate the best-value pass for your schedule?",
    },
  ]);

  if (!conciergeOpen) return null;

  const findPkg = (code: string) => activePkgs.find((p) => p.code === code);

  const localSmartReply = (query: string): { text: string; pkg?: PackagePlan } => {
    const q = query.toLowerCase();

    if (q.includes("lần đầu") || q.includes("first") || q.includes("mới") || q.includes("new")) {
      const pkg = findPkg("FIRST80");
      return {
        pkg,
        text:
          lang === "vi"
            ? "Chào mừng bạn lần đầu đến CECI! Bạn được hưởng Vé Trải Nghiệm Lần Đầu chỉ 80,000đ (tiết kiệm 38.5% so với vé lẻ 130k, áp dụng 1 lần/người)."
            : "Welcome to CECI! You qualify for our First-Time Pass at just 80,000 VND (38.5% off the 130k walk-in, 1x per newcomer).",
      };
    }

    if (q.includes("hàng tuần") || q.includes("weekly") || q.includes("mỗi tuần") || q.includes("6 tháng") || q.includes("6 month")) {
      const pkg = q.includes("6") ? findPkg("UNL6M") : findPkg("UNL3M");
      return {
        pkg,
        text:
          lang === "vi"
            ? pkg?.code === "UNL6M"
              ? "Nếu bạn đi đều hàng tuần lâu dài, Gói 6 Tháng Unlimited (2,150k · ~82.7k/tối) là tiết kiệm nhất (hòa vốn từ buổi thứ 17) và được tặng 1 lần bảo lưu 2 tuần miễn phí!"
              : "Nếu bạn đi ~3–4 tối Thứ Tư/tháng, Gói 3 Tháng Unlimited (1,150k · ~88.5k/tối) lợi hơn hẳn gói 10 buổi (1,050k): chỉ thêm 100k mà nhảy không giới hạn ~13 tối (hòa vốn ngay buổi thứ 9)!"
            : pkg?.code === "UNL6M"
            ? "For core weekly dancers, the 6-Month Unlimited Pass (2,150k · ~82.7k/night) is Best Value (breaks even at 17 visits) and includes 1 free 2-week freeze!"
            : "If you dance 3–4 Wednesdays/month, the 3-Month Unlimited Pass (1,150k · ~88.5k/night) beats the 10-Session Pass (1,050k) — just 100k more for unlimited Wednesdays (breaks even at 9 visits)!",
      };
    }

    if (q.includes("công tác") || q.includes("travel") || q.includes("bận") || q.includes("busy") || q.includes("2 buổi")) {
      const pkg = findPkg("PACK15") || findPkg("PACK20");
      return {
        pkg,
        text:
          lang === "vi"
            ? "Nếu bạn bận rộn hoặc hay đi công tác, Gói 15 Buổi (1,500k · 100k/buổi · hạn 6 tháng) hoặc Gói 20 Buổi (1,900k · 95k/buổi · hạn 8 tháng) sẽ cực kỳ thoải mái. Hạn chỉ bắt đầu tính từ buổi đầu tiên bạn quét QR!"
            : "If you travel or have a busy schedule, the 15-Session Pass (1,500k · 100k/night · 6 months) or 20-Session Pass (1,900k · 95k/night · 8 months) gives you a great buffer. Validity starts on your first QR check-in!",
      };
    }

    if (q.includes("khuyến mãi") || q.includes("promo") || q.includes("giảm") || q.includes("voucher")) {
      const list = promotions
        .filter((p) => p.isActive)
        .map((p) => `• ${p.code}: ${lang === "vi" ? p.titleVi : p.titleEn}`)
        .join("\n");
      return {
        text:
          lang === "vi"
            ? `Các ưu đãi đang mở tại Fa TANGO:\n${list}`
            : `Active promotions at Fa TANGO:\n${list}`,
      };
    }

    if (q.includes("bảo lưu") || q.includes("freeze") || q.includes("hạn") || q.includes("giờ") || q.includes("ceci")) {
      return {
        text:
          lang === "vi"
            ? `• Thời gian: 20:00 – 23:00 mỗi tối Thứ Tư tại ${studioSettings.venueName}.\n• Hạn gói: Chỉ bắt đầu tính từ buổi đầu tiên bạn quét QR.\n• Bảo lưu: Gói 6 Tháng Unlimited được tặng 1 lần bảo lưu 2 tuần miễn phí ngay trên app.`
            : `• Time: 8:00 – 11:00 PM every Wednesday at ${studioSettings.venueName}.\n• Validity: Starts only on your very first QR check-in.\n• Freeze: Six-Month Unlimited includes 1 free 2-week freeze right in the app.`,
      };
    }

    const popular = findPkg("UNL3M") || activePkgs[0];
    return {
      pkg: popular,
      text:
        lang === "vi"
          ? "Bạn cho mình biết bạn dự định đi nhảy mấy buổi/tháng (VD: lần đầu, 2 buổi/tháng hay đi đều mỗi Thứ Tư) để mình tính giúp gói hời nhất nhé!"
          : "Tell me how often you plan to join (e.g., first time, 2x/month, or every Wednesday) and I'll calculate the best-value pass for you!",
    };
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, sender: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    // Try Layer 2 (Gemini API Free Tier) first, auto-fallback to Layer 1 (0đ Smart Advisor)
    const fallback = localSmartReply(text);
    try {
      const packagesSummary = activePkgs
        .map((p) => `${p.code}: ${p.nameEn} - ${p.priceVnd} VND (${p.validityEn})`)
        .join("\n");
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          lang,
          packagesSummary,
          venue: studioSettings.venueAddress,
        }),
      });
      const data = await res.json();
      if (!data.fallback && data.reply) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, sender: "ai", text: data.reply, recommendedPkg: fallback.pkg },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, sender: "ai", text: fallback.text, recommendedPkg: fallback.pkg },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, sender: "ai", text: fallback.text, recommendedPkg: fallback.pkg },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickChips =
    lang === "vi"
      ? ["Lần đầu đến CECI", "Đi đều mỗi Thứ Tư", "Hay đi công tác", "Ưu đãi & Khuyến mãi"]
      : ["First time at CECI", "Every Wednesday", "Busy / Travel often", "Active Promos"];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-sm">
      <div className="flex h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-tango-surface">
        {/* Header */}
        <div className="tango-ribbon-bar flex items-center justify-between px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">Fa TANGO AI Concierge</h3>
              <p className="text-[10px] text-white/90">
                {lang === "vi" ? "Tư vấn gói & CSKH tự động 24/7" : "24/7 Bilingual Pass Advisor"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setConciergeOpen(false)}
            className="rounded-full bg-white/20 p-1 hover:bg-white/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                  m.sender === "user"
                    ? "bg-tango-teal text-white"
                    : "bg-tango-ivory text-tango-ink dark:bg-tango-obsidian dark:text-slate-100"
                }`}
              >
                {m.text}
              </div>

              {m.recommendedPkg && (
                <button
                  onClick={() => {
                    setSelectedPackageIdForCheckout(m.recommendedPkg!.id);
                    setActiveTab("packages");
                    setConciergeOpen(false);
                  }}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl bg-tango-rose px-3 py-1.5 text-[11px] font-bold text-white shadow-sm"
                >
                  <Sparkles className="h-3 w-3" />
                  {lang === "vi"
                    ? `Chọn ${m.recommendedPkg.nameVi} (${m.recommendedPkg.priceVnd.toLocaleString("vi-VN")}₫)`
                    : `Select ${m.recommendedPkg.nameEn} (${m.recommendedPkg.priceVnd.toLocaleString("vi-VN")}₫)`}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Quick Chips */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 dark:border-slate-800">
          {quickChips.map((chip) => (
            <button
              key={chip}
              onClick={() => sendMessage(chip)}
              className="shrink-0 rounded-full border border-tango-teal/30 bg-tango-teal/10 px-3 py-1 text-[11px] font-semibold text-tango-teal-dark dark:text-tango-amber"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Hỏi về gói tập, bảo lưu, giờ mở cửa..."
                : "Ask about passes, freeze, schedule..."
            }
            className="flex-1 rounded-xl border border-slate-200 bg-tango-ivory px-3 py-2 text-xs outline-none focus:border-tango-teal dark:border-slate-700 dark:bg-tango-obsidian"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-tango-teal text-white"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
