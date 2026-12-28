import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { WORKSPACE_STORAGE_KEY } from "@/lib/storageKeys";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WorkspaceHeader } from "@/components/ui-custom/WorkspaceHeader";
import { WorkspaceLayoutContent } from "@/components/ui-custom/WorkspaceLayoutContent";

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
    "Workspace vizual interactiv pentru setlist-uri, acorduri, versuri și mod Live pe scenă.",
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

/**
 * Runs before the first paint: someone returning to an open board should not see the landing page
 * while the app is still loading.
 */
const RESTORE_SCRIPT = `try{
var w=JSON.parse(localStorage.getItem('${WORKSPACE_STORAGE_KEY}')),a=JSON.parse(localStorage.getItem('setlist-auth-store-v1'));
if(w&&w.state.currentView!=='landing'&&a&&a.state.currentAccount)document.documentElement.setAttribute('data-restoring','')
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
        <script dangerouslySetInnerHTML={{ __html: RESTORE_SCRIPT }} />
      </head>
      <body className="antialiased overflow-hidden bg-background text-foreground selection:bg-brand-accent/20 selection:text-brand-accent">
        <TooltipProvider>
          <div className="flex flex-col h-[100dvh] w-full bg-background overflow-hidden">
            <WorkspaceHeader />
            <WorkspaceLayoutContent>{children}</WorkspaceLayoutContent>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
