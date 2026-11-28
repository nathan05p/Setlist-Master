import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Inter, Outfit } from "next/font/google";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WorkspaceHeader } from "@/components/ui-custom/WorkspaceHeader";
import { WorkspaceLayoutContent } from "@/components/ui-custom/WorkspaceLayoutContent";

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' });

export const metadata: Metadata = {
  title: "SetlistMaster",
  description: "Workspace pentru Music Directors",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable, outfit.variable)}>
      <body className="antialiased overflow-hidden selection:bg-brand-accent/30 selection:text-white">
        <TooltipProvider>
          <div className="flex flex-col h-screen w-full bg-background">
            <WorkspaceHeader />
            <WorkspaceLayoutContent>
              {children}
            </WorkspaceLayoutContent>
          </div>
        </TooltipProvider>
      </body>
    </html>
  );
}
