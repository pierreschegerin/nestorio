import { AuthEntry } from "@/components/auth/auth-entry";

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return <AuthEntry mode="signup" searchParams={searchParams} />;
}
