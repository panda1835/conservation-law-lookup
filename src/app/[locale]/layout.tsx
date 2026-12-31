import { GoogleAnalytics } from "@next/third-parties/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Metadata } from "next";
import "../globals.css";
import { Geist, Geist_Mono } from "next/font/google";
import { Header } from "@/components/home/Header";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tra cứu pháp luật bảo vệ động vật hoang dã",
  description:
    "Tra cứu mức độ bảo vệ của các loài trong các văn bản pháp luật tại Việt Nam.",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  // Ensure that the incoming `locale` is valid
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <html lang={locale}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <NextIntlClientProvider>
          <div className="min-h-screen flex flex-col">
            <main className="flex-1">
              <div className="container mx-auto px-6 pt-6 space-y-6">
                <Header />
                {children}
              </div>
            </main>
          </div>
        </NextIntlClientProvider>
      </body>
      <GoogleAnalytics gaId={process.env.GA_ID!} />
    </html>
  );
}
