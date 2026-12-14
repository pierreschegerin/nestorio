import { AuthEntry } from "@/components/auth/auth-entry";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthEntry mode="login" searchParams={searchParams} />;
}
