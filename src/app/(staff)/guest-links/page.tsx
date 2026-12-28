import { GuestLinksPanel } from "@/components/GuestLinksPanel";
import { OperationsPageLayout } from "@/components/OperationsPageLayout";

export default function GuestLinksPage() {
  return (
    <OperationsPageLayout subtitle="Send a guest the link to their room page. They can ask for help and see their bill.">
      <GuestLinksPanel />
    </OperationsPageLayout>
  );
}
