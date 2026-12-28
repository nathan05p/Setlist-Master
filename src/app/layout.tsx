import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { AUTH_STORAGE_KEY } from "@/lib/storageKeys";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/features/shell/AppShell";
import { HOME_HREF } from "@/features/shell/routes";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "SetlistMaster — Studio pentru Muzicieni & Music Directors",
  description:
    "Workspace vizual interactiv pentru programe, acorduri, versuri și mod Live pe scenă.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SetlistMaster",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#1F1F1D",
};

/** Runs before the first paint: someone with a session goes straight past the landing page. */
const RETURNING_USER_SCRIPT = `try{
var a=JSON.parse(localStorage.getItem('${AUTH_STORAGE_KEY}'));
if(location.pathname==='/'&&a&&a.state.currentAccount){document.documentElement.setAttribute('data-restoring','');location.replace('${HOME_HREF}')}
}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ro"
      suppressHydrationWarning
      className={cn(
        "font-sans",
        jakarta.variable,
        inter.variable,
        jetbrainsMono.variable
      )}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: RETURNING_USER_SCRIPT }} />
      </head>
      <body className="antialiased overflow-hidden bg-background text-foreground selection:bg-brand-accent/20 selection:text-brand-accent">
        <TooltipProvider>
          <div className="flex flex-col h-[100dvh] w-full bg-background overflow-hidden">
            <AppShell>{children}</AppShell>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
