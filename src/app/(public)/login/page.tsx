import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { PublicAside } from "@/components/ui/PublicAside";
import { requireLocalHost } from "@/server/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  await requireLocalHost();
  return (
    <>
      <LoginForm />
      <PublicAside href="/">Back to the feedback form</PublicAside>
    </>
  );
}
