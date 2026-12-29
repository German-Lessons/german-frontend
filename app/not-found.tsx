import Link from "next/link";
import { Empty } from "@/components/shared";
export default function Missing() {
  return (
    <div className="p-8">
      <Empty
        title="404 · Seite nicht gefunden"
        detail="We couldn’t find that page."
      >
        <Link className="link" href="/">
          Back to DeutschHub
        </Link>
      </Empty>
    </div>
  );
}
