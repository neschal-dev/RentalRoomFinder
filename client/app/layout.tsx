import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { sans } from "./fonts";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "FindMeAPlace",
  description: "Find a place to rent in Kathmandu, Bhaktapur and Banepa",
};

// The frame around every page. The header and the dashboard sidebar are added by the
// layouts of each section: app/(site)/layout.tsx and app/account/layout.tsx.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", sans.variable, "font-sans", geist.variable)}
    >
      <body className="flex min-h-full flex-col">
        {/* ClerkProvider gives every page and component access to the logged-in user. */}
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  );
}
