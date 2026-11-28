import type { Metadata } from "next";
import "./globals.css";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WorkspaceHeader } from "@/components/ui-custom/WorkspaceHeader";
import { WorkspaceLayoutContent } from "@/components/ui-custom/WorkspaceLayoutContent";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "SetlistMaster — Studio pentru Muzicieni & Music Directors",
  description: "Workspace vizual interactiv pentru setlist-uri, acorduri, versuri și mod Live pe scenă.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ro"
      className={cn("font-sans", jakarta.variable, inter.variable, jetbrainsMono.variable)}
    >
      <body className="antialiased overflow-hidden bg-background text-foreground selection:bg-brand-accent/20 selection:text-brand-accent">
        <TooltipProvider>
          <div className="flex flex-col h-screen w-full bg-background overflow-hidden">
            <WorkspaceHeader />
            <WorkspaceLayoutContent>{children}</WorkspaceLayoutContent>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
