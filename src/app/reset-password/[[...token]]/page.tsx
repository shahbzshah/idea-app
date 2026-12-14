"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import ResetPasswordCard from "@/components/ResetPasswordCard";

/**
 * Clean path: /reset-password/<token>. Legacy /reset-passwordtoken=<token>
 * links still work; we copy the token into the clean path on mount.
 */
export default function ResetPasswordPage({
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
        window.history.replaceState(null, "", `/reset-password/${encodeURIComponent(legacyToken)}`);
      } catch {
        /* ignore */
      }
    }
  }, [pathToken, legacyToken]);

  return <ResetPasswordCard token={token} />;
}
