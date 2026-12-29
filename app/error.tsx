"use client";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/shared";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Empty title="This page couldn’t load" detail="Please try again.">
      <Button onClick={reset}>Retry</Button>
    </Empty>
  );
}
