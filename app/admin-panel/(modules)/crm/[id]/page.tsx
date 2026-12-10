import { redirect } from "next/navigation";

// Threads render inside the split-pane inbox — deep links redirect there.
export default function ConversationPage({
  params,
}: {
  params: { id: string };
}) {
  redirect(`/admin-panel/crm?c=${params.id}`);
}
