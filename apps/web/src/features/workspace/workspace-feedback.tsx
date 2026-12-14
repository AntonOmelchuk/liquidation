import { useLocale } from "../../shared/messages.ts";
import { useScreenshotMessages } from "../../shared/screenshots/messages.ts";
import { WORKSPACE_SAVE } from "./constants.ts";
import { useWorkspaceMessages } from "./messages.ts";
import type { WorkspaceSaveStatus } from "./types.ts";

export function WorkspaceFeedback({
  status,
  validationMessages,
}: {
  status?: WorkspaceSaveStatus;
  validationMessages?: readonly string[];
}) {
  const m = useWorkspaceMessages();
  const images = useScreenshotMessages();
  if (!status || status === WORKSPACE_SAVE.SAVING) return null;
  if (status === WORKSPACE_SAVE.INVALID && validationMessages?.length) {
    return (
      <div role="alert" className="error">
        {validationMessages.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
    );
  }
  return status === WORKSPACE_SAVE.SAVED ? (
    <p role="status" className="positive">
      {m.saved}
    </p>
  ) : (
    <p role="alert" className="error">
      {status === WORKSPACE_SAVE.UPLOAD_LIMIT ? images.uploadLimit : m[status]}
    </p>
  );
}

export function WorkspaceSaveButton({
  saving,
  disabled,
}: {
  saving: boolean;
  disabled?: boolean;
}) {
  const m = useWorkspaceMessages();
  const { t } = useLocale();
  return (
    <button disabled={saving || disabled} type="submit">
      {saving ? t.saving : m.save}
    </button>
  );
}
