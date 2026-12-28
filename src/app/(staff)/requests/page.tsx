import { OperationsPageLayout } from "@/components/OperationsPageLayout";
import { RequestFeedPanel } from "@/components/RequestFeedPanel";

export default function RequestsPage() {
  return (
    <OperationsPageLayout>
      <RequestFeedPanel />
    </OperationsPageLayout>
  );
}
