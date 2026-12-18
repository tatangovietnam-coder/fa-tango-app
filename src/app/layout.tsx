import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Ta.Tango — Wednesday Practilonga",
  description:
    "Wednesday Practilonga cùng Ta.Tango. Chọn gói tập, thanh toán VietQR và điểm danh mỗi tối thứ Tư.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Ta.Tango — Wednesday Practilonga",
    images: [
      {
        url: "https://fa-tango-app.vercel.app/logo2.jpg",
        width: 1280,
        height: 720,
        alt: "Wednesday PracticaLonga · hosted by Ta.Tango",
      },
    ],
  },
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
