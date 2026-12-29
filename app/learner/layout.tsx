import { Portal } from "@/components/portal";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Portal role="learner">{children}</Portal>;
}
