import { NotificationList } from "@/components/notifications/notification-list";
import { TableFrame } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";

// The full page version of the notification panel. Phones use this one.
export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Notifications"
        description="News about your listings and your account."
      />
      <TableFrame>
        <NotificationList />
      </TableFrame>
    </>
  );
}
