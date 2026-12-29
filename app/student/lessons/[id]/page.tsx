import { Lesson } from "@/components/student/lesson";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <Lesson id={(await params).id} />;
}
