import { Test } from "@/components/student/quiz";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Test id={(await params).id} result />;
}
