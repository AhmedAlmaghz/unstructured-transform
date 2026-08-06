import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Tajawal } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "700", "900"],
  variable: "--font-tajawal",
});

export const metadata: Metadata = {
  title: "مستخرج المستندات الذكي | Unstructured Markdown Extractor",
  description:
    "حوّل أي ملف أو رابط ملف إلى بيانات منظمة بصيغة Markdown باستخدام Unstructured API.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={tajawal.variable}>
      <body className="min-h-screen bg-slate-950 font-sans text-slate-100 antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
