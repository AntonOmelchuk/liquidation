import { memo, useId } from "react";
import type { MouseEvent, ReactNode } from "react";
import Markdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import { CheckboxField } from "../../../shared/ui/checkbox-field.tsx";
import { remarkLectureMath } from "./lecture-markdown-math.ts";
import { useLearningMessages } from "./messages.ts";
import "katex/dist/katex.min.css";

const MARKDOWN_WEB_URL = /^https?:\/\//iu;
const MARKDOWN_LINK_URL = /^(?:https?:\/\/|mailto:)/iu;
const markdownPlugins = [remarkGfm, remarkLectureMath];
const htmlPlugins = [rehypeKatex];

function followDocumentLink(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  const fragment = event.currentTarget.hash.slice(1);
  const document = event.currentTarget.closest(".lecture-markdown");
  const target = Array.from(document?.querySelectorAll("[id]") ?? []).find(
    (element) =>
      element.id === fragment || encodeURIComponent(element.id) === fragment,
  );
  target?.scrollIntoView({ block: "nearest" });
}

function MarkdownTable({ children }: { children?: ReactNode }) {
  const l = useLearningMessages();
  return (
    <div
      className="lecture-markdown-table"
      role="region"
      aria-label={l.markdownTable}
      tabIndex={0}
    >
      <table>{children}</table>
    </div>
  );
}

function MarkdownTask({ checked }: { checked?: boolean }) {
  const l = useLearningMessages();
  return (
    <CheckboxField
      aria-label={l.markdownTask}
      checked={checked ?? false}
      disabled
      className="lecture-markdown-task"
    />
  );
}

const components: Components = {
  a({ href, children, ...props }) {
    const { title } = props;
    if (href?.startsWith("#")) {
      return (
        <a
          href={href}
          id={props.id}
          title={title}
          aria-describedby={props["aria-describedby"]}
          aria-label={props["aria-label"]}
          onClick={followDocumentLink}
        >
          {children}
        </a>
      );
    }
    return href && MARKDOWN_LINK_URL.test(href) ? (
      <a href={href} title={title} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    );
  },
  img({ src, alt, title }) {
    return src && MARKDOWN_WEB_URL.test(src) ? (
      <img
        src={src}
        alt={alt ?? ""}
        title={title}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    ) : (
      <span>{alt}</span>
    );
  },
  input: MarkdownTask,
  table: MarkdownTable,
};

export const LectureMarkdown = memo(function LectureMarkdown({
  source,
}: {
  source: string;
}) {
  const l = useLearningMessages();
  const prefix = useId();
  return (
    <div className="lecture-markdown">
      <Markdown
        skipHtml
        components={components}
        remarkPlugins={markdownPlugins}
        rehypePlugins={htmlPlugins}
        remarkRehypeOptions={{
          clobberPrefix: prefix + "-",
          footnoteLabel: l.markdownFootnotes,
          footnoteBackLabel: l.markdownFootnoteBack,
        }}
      >
        {source}
      </Markdown>
    </div>
  );
});
