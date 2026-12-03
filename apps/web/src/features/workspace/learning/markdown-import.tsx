import { useId, useState } from "react";
import { useLocale } from "../../../shared/messages.ts";
import {
  MARKDOWN_ACCEPT,
  MARKDOWN_FILE,
  MARKDOWN_IMPORT_ERROR,
} from "./constants.ts";
import { parseLectureMarkdown } from "./lecture-markdown-source.ts";
import { useLearningMessages } from "./messages.ts";
import type { MarkdownImportError, MarkdownImportProps } from "./types.ts";

export function MarkdownImport({
  addLabel,
  remainingCharacters,
  full,
  reading,
  onReadingChange,
  onImport,
}: MarkdownImportProps) {
  const { t } = useLocale();
  const l = useLearningMessages();
  const pasteId = useId();
  const [pasting, setPasting] = useState(false);
  const [markdown, setMarkdown] = useState("");
  const [error, setError] = useState<MarkdownImportError>();

  function add(source: string, filename?: string) {
    const imported = parseLectureMarkdown(source, filename);
    if (imported.source.length > remainingCharacters) {
      setError(MARKDOWN_IMPORT_ERROR.TOO_LONG);
      return false;
    }
    if (!imported.source.trim()) {
      setError(MARKDOWN_IMPORT_ERROR.EMPTY);
      return false;
    }
    onImport(imported);
    setError(undefined);
    return true;
  }

  async function upload(file: File) {
    if (!MARKDOWN_FILE.test(file.name)) {
      setError(MARKDOWN_IMPORT_ERROR.FILE_TYPE);
      return;
    }
    // UTF-8 uses at most three bytes per UTF-16 code unit, plus an optional BOM.
    if (file.size > remainingCharacters * 3 + 3) {
      setError(MARKDOWN_IMPORT_ERROR.TOO_LONG);
      return;
    }

    onReadingChange(true);
    try {
      const source = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      add(source, file.name);
    } catch {
      setError(MARKDOWN_IMPORT_ERROR.READ);
    } finally {
      onReadingChange(false);
    }
  }

  return (
    <div className="lecture-import" aria-busy={reading}>
      <div className="workspace-actions">
        <label className="screenshot-select">
          {l.uploadMarkdown}
          <input
            type="file"
            className="visually-hidden"
            accept={MARKDOWN_ACCEPT}
            disabled={full || reading}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        <button
          className="secondary"
          type="button"
          disabled={full || reading}
          aria-expanded={pasting}
          aria-controls={pasting ? pasteId : undefined}
          onClick={() => {
            setError(undefined);
            setPasting((open) => !open);
          }}
        >
          {l.pasteMarkdown}
        </button>
      </div>
      {pasting && (
        <div id={pasteId} className="lecture-import-paste">
          <label>
            {l.markdownSource}
            <textarea
              rows={8}
              value={markdown}
              onChange={(event) => setMarkdown(event.target.value)}
              autoFocus
            />
          </label>
          <div className="workspace-actions">
            <button
              type="button"
              disabled={full || reading || !markdown.trim()}
              onClick={() => {
                if (add(markdown)) {
                  setMarkdown("");
                  setPasting(false);
                }
              }}
            >
              {addLabel}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => {
                setError(undefined);
                setPasting(false);
              }}
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {l.markdownErrors[error]}
        </p>
      )}
    </div>
  );
}
