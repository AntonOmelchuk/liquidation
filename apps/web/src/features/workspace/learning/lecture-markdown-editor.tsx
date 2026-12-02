import { LECTURE_CONTENT_LIMIT } from "@liquidation/domain/workspace/constants";
import { useId, useState } from "react";
import { LectureMarkdown } from "./lecture-markdown.tsx";
import { useLearningMessages } from "./messages.ts";
import type { MarkdownBlockEditorProps } from "./types.ts";

export function LectureMarkdownEditor({
  source,
  label,
  onChange,
}: MarkdownBlockEditorProps) {
  const l = useLearningMessages();
  const contentId = useId();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <div className="workspace-actions">
        <button
          className="secondary"
          type="button"
          aria-controls={contentId}
          onClick={() => setEditing((current) => !current)}
        >
          {editing ? l.previewMarkdown : l.editMarkdown}
        </button>
      </div>
      <div id={contentId}>
        {editing ? (
          <textarea
            className="lecture-markdown-source"
            rows={14}
            aria-label={label}
            value={source}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          source.length <= LECTURE_CONTENT_LIMIT && (
            <div
              className="lecture-markdown-preview"
              role="region"
              aria-label={l.previewMarkdown}
              tabIndex={0}
            >
              <LectureMarkdown source={source} />
            </div>
          )
        )}
      </div>
    </>
  );
}
