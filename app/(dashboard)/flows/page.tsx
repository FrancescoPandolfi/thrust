import { redirect } from "next/navigation";

export default function FlowsPage() {
  redirect("/settings?tab=flows");
}
