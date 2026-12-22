import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton } from "@clerk/nextjs";
import { Logo } from "@/components/logo";
import { CategoryTabs } from "@/components/category-tabs";
import { Button, buttonVariants } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

// Smaller buttons on phones so the logo and the buttons fit on one line.
const compact = "h-9 px-2.5 text-[13px] sm:h-11 sm:px-5 sm:text-sm";
// "Post a place" is in the sidebar menu too, so phones hide it here to leave room.
const postLink = `${compact} hidden sm:inline-flex`;

// Top bar of the public pages. It stays at the top while scrolling.
// Wide screens: sidebar button | kinds of places | post a place. Phones: logo and buttons, kinds underneath.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto grid w-full max-w-[100rem] grid-cols-[1fr_auto] items-stretch gap-x-4 px-3 sm:px-6 md:h-20 md:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-2 py-3 md:py-0">
          <SidebarTrigger className="size-9 md:hidden" />
          {/* On wide screens the logo lives at the top of the sidebar. */}
          <Logo className="md:hidden" />
        </div>

        {/* The kinds of places, in the middle on wide screens and on a row of their own on phones. */}
        <div className="order-3 col-span-2 h-16 overflow-x-auto [scrollbar-width:none] md:order-none md:col-span-1 md:h-full [&::-webkit-scrollbar]:hidden">
          <Suspense fallback={null}>
            <CategoryTabs />
          </Suspense>
        </div>

        <nav className="flex items-center justify-end gap-1 py-3 sm:gap-2 md:py-0">
          {/* Whether someone is logged in is only known at request time, so this part
              streams in behind a Suspense boundary (required by Cache Components). */}
          <Suspense fallback={<div className="h-10 w-40" />}>
            <Show when="signed-out">
              <Link
                href="/account/listings/new"
                className={buttonVariants({
                  variant: "ghost",
                  className: postLink,
                })}
              >
                Post a place
              </Link>
              <SignInButton mode="redirect">
                <Button variant="outline" className={compact}>
                  Sign in
                </Button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/account/listings/new"
                className={buttonVariants({
                  variant: "ghost",
                  className: postLink,
                })}
              >
                Post a place
              </Link>
            </Show>
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
