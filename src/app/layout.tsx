import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Ta.Tango — Wednesday Practilonga",
  description:
    "Đăng ký gói học Tango, thanh toán VietQR tự động, điểm danh QR & hành trình tiến bộ song ngữ Anh–Việt cùng Ta.Tango.",
  manifest: "/manifest.json",
  icons: { icon: "/ta-tango.jpg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#831b19",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen selection:bg-tango-rose/20">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
