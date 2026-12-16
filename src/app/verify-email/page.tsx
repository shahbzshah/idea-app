"use client";

import { useSearchParams } from "next/navigation";
import VerifyEmailCard from "@/components/VerifyEmailCard";

/**
 * Legacy email link: /verify-emailtoken=<token>. New verification emails use
 * the clean /verify/<token> path; this route stays for already-sent emails.
 */
export default function LegacyVerifyEmailPage() {
  const searchParams = useSearchParams();
  const changeToken = searchParams.get("change");
  if (changeToken) {
    return <VerifyEmailCard token={changeToken} changeEmail />;
  }
  return <VerifyEmailCard token={searchParams.get("token") ?? ""} />;
}
