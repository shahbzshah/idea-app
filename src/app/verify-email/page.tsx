"use client";

import { useSearchParams } from "next/navigation";
import VerifyEmailCard from "@/components/VerifyEmailCard";

/**
 * Legacy email link: /verify-emailtoken=<token>. New verification emails use
 * the clean /verify/<token> path; this route stays for already-sent emails.
 */
export default function LegacyVerifyEmailPage() {
  const searchParams = useSearchParams();
  return <VerifyEmailCard token={searchParams.get("token") ?? ""} />;
}
