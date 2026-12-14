"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import VerifyEmailCard from "@/components/VerifyEmailCard";

/**
 * Clean path: /verify/<token> (and bare /verify for a missing-token card).
 * Legacy /verifytoken=<token> links still work and are rewritten to the
 * clean path on mount.
 */
export default function VerifyPage({
  params,
}: {
  params?: { token?: string[] };
}) {
  const searchParams = useSearchParams();
  const pathToken = params?.token?.[0] ?? "";
  const legacyToken = searchParams.get("token") ?? "";
  const token = pathToken || legacyToken;

  useEffect(() => {
    if (!pathToken && legacyToken) {
      try {
        window.history.replaceState(null, "", `/verify/${encodeURIComponent(legacyToken)}`);
      } catch {
        /* ignore */
      }
    }
  }, [pathToken, legacyToken]);

  return <VerifyEmailCard token={token} />;
}
