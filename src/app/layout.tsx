import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { AppThemeProvider } from "@/components/ui/ThemeContext";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "EmBody - Health & Fitness App",
  description: "Приложение для отслеживания здоровья и фитнес-показателей",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" className={manrope.variable}>
      <body
        style={{
          margin: 0,
          background: "#f4f6f0",
          fontFamily: 'var(--font-manrope), "Helvetica Neue", Arial, sans-serif',
          color: "#1e251e",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        }}
      >
        <AppThemeProvider>{children}</AppThemeProvider>
      </body>
    </html>
  );
}