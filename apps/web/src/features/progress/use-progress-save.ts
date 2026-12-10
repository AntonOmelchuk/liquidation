import type { ProgressInput } from "@liquidation/domain/progress/types";
import { WORKSPACE_RECORD } from "@liquidation/domain/workspace/constants";
import { useState } from "react";
import { useWorkspaceSave } from "../workspace/use-workspace-save.ts";

export function useProgressSave(revision?: number) {
  const [expected] = useState(revision);
  const { save, saving, status } = useWorkspaceSave();
  return {
    status,
    saving,
    save: (input: ProgressInput) =>
      save({
        record: WORKSPACE_RECORD.PROGRESS,
        revision: expected,
        input,
      }),
  };
}
