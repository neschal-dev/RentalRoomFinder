import { redirect } from "next/navigation";

// There is no separate dashboard any more: the sidebar leads straight to "My listings".
export default function AccountPage() {
  redirect("/account/listings");
}
