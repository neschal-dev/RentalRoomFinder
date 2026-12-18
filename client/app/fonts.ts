import { Plus_Jakarta_Sans } from "next/font/google";

// One family for the whole site. Weights 400-800 give us body text, labels and bold headings.
// Plus Jakarta Sans has no Nepali (Devanagari) letters, so text in Nepali would fall back
// to the system font. Add a Devanagari font here if we translate the site later.
export const sans = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});
