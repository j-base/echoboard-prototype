import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { requireLocalHost } from "@/server/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  await requireLocalHost();
  return <LoginForm />;
}
