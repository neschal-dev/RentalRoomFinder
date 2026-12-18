import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/logo";
import { SearchPill } from "@/components/search/search-pill";
import { buttonVariants } from "@/components/ui/button";

// Smaller buttons on phones so the logo and the buttons fit on one line.
const compact = "h-9 px-2.5 text-[13px] sm:h-11 sm:px-5 sm:text-sm";

// Top bar of the public pages. It stays at the top while scrolling.
// Wide screens: logo | search pill | account. Phones: logo and account, pill underneath.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto grid w-full max-w-[100rem] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 px-3 py-3 sm:px-6 md:h-20 md:grid-cols-[1fr_minmax(0,28rem)_1fr] md:py-0">
        <Logo />

        <div className="order-3 col-span-2 md:order-none md:col-span-1">
          <Suspense fallback={<div className="h-12 rounded-full border border-border" />}>
            <SearchPill />
          </Suspense>
        </div>

        <nav className="flex items-center justify-end gap-1 sm:gap-2">
          {/* Whether someone is logged in is only known at request time, so this part
              streams in behind a Suspense boundary (required by Cache Components). */}
          <Suspense fallback={<div className="h-10 w-40" />}>
            <Show when="signed-out">
              <Link
                href="/account/listings/new"
                className={buttonVariants({ variant: "ghost", className: compact })}
              >
                Post a place
              </Link>
              <SignInButton mode="redirect">
                <button className={buttonVariants({ variant: "outline", className: compact })}>
                  Sign in
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link
                href="/account/listings/new"
                className={buttonVariants({ variant: "ghost", className: compact })}
              >
                Post a place
              </Link>
              <Link
                href="/account"
                className={buttonVariants({ variant: "outline", className: compact })}
              >
                Dashboard
              </Link>
              <div className="ml-1 flex items-center">
                <UserButton />
              </div>
            </Show>
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
