import { PublicFrame } from "@/components/ui/PublicFrame";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return <PublicFrame>{children}</PublicFrame>;
}
