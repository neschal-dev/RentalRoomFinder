import { ListingForm } from "@/components/listing-form";
import { PageHeader } from "@/components/ui/page-header";

export default function NewListingPage() {
  return (
    <>
      <PageHeader
        title="Post a place"
        description="Five short steps. You can edit everything later."
      />
      <ListingForm />
    </>
  );
}
