import type { Metadata, Viewport } from "next";
import {
  Newsreader,
  Inter,
  Caveat,
  IBM_Plex_Mono,
  Lora,
  Kalam,
} from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { getInitialAuthState } from "@/lib/auth/server-auth";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-mono-writing",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
});

const kalam = Kalam({
  variable: "--font-note",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "time capsule — a little piece of today, for someone in tomorrow.",
  description:
    "a personal space for daily journals, voicemails, photographs, music, and time capsules.",
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: "#121211",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialAuth = await getInitialAuthState();
  const initialPreset = initialAuth.user?.theme.preset ?? "midnight";

  return (
    <html
      lang="en"
      data-theme={initialPreset}
      className={`${newsreader.variable} ${inter.variable} ${caveat.variable} ${ibmPlexMono.variable} ${lora.variable} ${kalam.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <AppProviders initialAuth={initialAuth}>{children}</AppProviders>
      </body>
    </html>
  );
}
