import type { Root } from "mdast";
import remarkMath from "remark-math";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

const DOLLAR_CODE = "$".charCodeAt(0);
const DISPLAY_DELIMITER = "$$";
const INLINE_MATH_NODE = "inlineMath";
const SPACE_AT_INLINE_DELIMITER = /^\$\s|\s\$$/u;
const FIRST_DIGIT_CODE = "0".charCodeAt(0);
const LAST_DIGIT_CODE = "9".charCodeAt(0);

export const remarkLectureMath: Plugin<[], Root> = function () {
  remarkMath.call(this);
  const inline = this.data("micromarkExtensions")?.at(-1)?.text?.[DOLLAR_CODE];
  if (inline && !Array.isArray(inline)) {
    const tokenize = inline.tokenize;
    inline.tokenize = function (effects, ok, nok) {
      return tokenize.call(
        this,
        effects,
        (next) => {
          const token = this.events.at(-1)?.[1];
          const source = token ? this.sliceSerialize(token) : "";
          if (source.startsWith(DISPLAY_DELIMITER)) return ok(next);

          // A single-dollar close followed by a digit often starts another price.
          const nextIsDigit =
            next !== null &&
            next >= FIRST_DIGIT_CODE &&
            next <= LAST_DIGIT_CODE;
          return nextIsDigit || SPACE_AT_INLINE_DELIMITER.test(source)
            ? nok(next)
            : ok(next);
        },
        nok,
      );
    };
  }

  return (tree, file) => {
    const source = file.toString();
    visit(tree, "paragraph", ({ children }) => {
      const [formula] = children;
      const start = formula?.position?.start.offset;
      if (
        children.length === 1 &&
        formula.type === INLINE_MATH_NODE &&
        start !== undefined &&
        source.startsWith(DISPLAY_DELIMITER, start)
      ) {
        // A whole paragraph of single-line double-dollar math is a display equation.
        formula.data = {
          ...formula.data,
          hProperties: { className: ["language-math", "math-display"] },
        };
      }
    });
  };
};
