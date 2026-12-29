import { Graded } from "@/components/student/graded";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Graded id={(await params).id} />;
}
