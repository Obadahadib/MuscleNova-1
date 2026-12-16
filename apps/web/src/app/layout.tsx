import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const sora = Sora({ variable: "--font-sora", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "MuscleNova — science-based training", template: "%s · MuscleNova" },
  description: "MuscleNova is a science-based fitness platform: exercise library, muscle anatomy, specialist coaches, workout planning, nutrition and progress tracking.",
};

export const viewport: Viewport = { themeColor: "#f5f7fb", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
