import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { SearchProvider } from "@/components/search/search-provider";
import { SiteHeader } from "@/components/site-header";

// Frame of the public pages: the shared sidebar, then header on top and the page below.
// SearchProvider holds the search pop-up that the header pill and the Filters button open.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell defaultOpen={false}>
      <SearchProvider>
        <SiteHeader />
        <div className="flex flex-1 flex-col">{children}</div>
      </SearchProvider>
    </AppShell>
  );
}
