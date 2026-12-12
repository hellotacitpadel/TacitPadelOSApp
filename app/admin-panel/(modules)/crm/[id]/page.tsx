import { redirect } from "next/navigation";

// Threads render inside the split-pane inbox — deep links redirect there.
export default async function ConversationPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  redirect(`/admin-panel/crm?c=${params.id}`);
}
