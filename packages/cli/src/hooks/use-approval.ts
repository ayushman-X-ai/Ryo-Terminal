import { useState, useEffect, useCallback } from "react";
import {
  getPendingApproval,
  approvePending,
  denyPending,
  onPendingChange,
} from "../lib/approval";

export type ApprovalState = {
  toolName: string;
  description: string;
};

/**
 * React hook that tracks whether there is a dangerous tool operation
 * pending user approval. Provides approve/deny callbacks.
 */
export function useApproval() {
  const [pending, setPending] = useState<ApprovalState | null>(() => {
    const p = getPendingApproval();
    return p ? { toolName: p.toolName, description: p.description } : null;
  });

  useEffect(() => {
    const unsub = onPendingChange(() => {
      const p = getPendingApproval();
      setPending(
        p ? { toolName: p.toolName, description: p.description } : null,
      );
    });
    return unsub;
  }, []);

  const approve = useCallback(() => {
    approvePending();
    setPending(null);
  }, []);

  const deny = useCallback(() => {
    denyPending();
    setPending(null);
  }, []);

  return { pending, approve, deny };
}
