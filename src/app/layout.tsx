import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Fa TANGO — Wednesday Practilonga",
  description:
    "Ứng dụng đăng ký lớp học Tango, điểm danh QR, thanh toán VietQR & hành trình tiến bộ song ngữ Anh–Việt.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0D7A72",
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
