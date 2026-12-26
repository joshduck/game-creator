import { useEffect, useRef, useState } from "react";
import { Sandbox } from "./sandbox";

export type Problem = { fix?: string; to?: number; line: number; from: number; message: string };

// Point to the line that needs editing, even if the parser noticed the problem on the next line.
export function syntaxProblem(source: string, error: string, fallback = 1): Problem {
  const lines = source.split("\n");
  const reported = Number(error.match(/File "editor", line (\d+)/)?.[1] ?? fallback);
  const line = Math.min(lines.length, Math.max(1, reported));
  function at(n: number, message: string) {
    const text = lines[n - 1] ?? "";
    const from =
      lines.slice(0, n - 1).reduce((count, row) => count + row.length + 1, 0) +
      text.length -
      text.trimStart().length;
    return { line: n, from, message };
  }
  const text = lines[line - 1] ?? "";
  const previous =
    lines.slice(0, line - 1).findLastIndex((l) => !!l.trim() && !l.trimStart().startsWith("#")) + 1;
  for (const n of [line, previous]) {
    if (!n) continue;
    const raw = (lines[n - 1] ?? "").trim();
    const row =
      raw
        .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "_")
        .split("#")[0]
        ?.trim() ?? "";
    if (!row) continue;
    if (/["']/.test(row))
      return at(n, "Close the text with the same quote mark you used at the start.");
    if (row.split("(").length > row.split(")").length && (n === line || !text.trim()))
      return at(n, "Add a closing ) to match the opening (.");
    if (n === line && row.split(")").length > row.split("(").length)
      return at(n, "Check for an extra ) or a missing opening (.");
    if (/^def\s+\w+\s*:?$/.test(row))
      return at(n, "Put parentheses after the function name, like def on_start(self):");
    if (/^(if|elif|while)\b/.test(row) && /(^|[^=<>!])=($|[^=])/.test(row)) {
      const issue = at(n, "Use == to compare two values. A single = changes a value.");
      const equal = raw.match(/^(?:if|elif|while)\s+[\w.]+\s*(=)(?!=)/);
      if (equal) {
        const from = issue.from + equal[0].length - 1;
        return { ...issue, from, to: from + 1, fix: "==" };
      }
      return issue;
    }
    if (
      /^(if|elif|else|def|for|while|class|try|except|finally|with)\b/.test(row) &&
      !row.includes(":") &&
      !/[\\([{,]$/.test(row)
    )
      return at(n, "Add a colon (:) at the end of this line.");
    if (n === line && /[=+*/-]$/.test(row))
      return at(n, "Add a value after the " + row.slice(-1) + ", like a number or a property.");
  }
  if (previous && lines[previous - 1]?.trimEnd().endsWith(":") && text.trim())
    return at(line, "Indent this line to put it inside the block above. Press Tab or tap Indent.");
  if (error.includes("IndentationError"))
    return at(
      line,
      "Line up the start of this line with the others in its block. Shift+Tab moves it left.",
    );
  if (!text.trim() || text.trimEnd().endsWith(":"))
    return at(
      text.trim() ? line : previous || line,
      "Add an indented line underneath. Try writing pass if you want to leave it empty.",
    );
  if (error.includes("outside function"))
    return at(line, "Put return inside a function, indented under def.");
  return at(line, "Python couldn’t read this line. Check the spelling, brackets and punctuation.");
}

// Wait for a pause in typing. Reuse one isolated compiler and ignore stale replies.
export function useSyntax(source: string, active: boolean, fallback?: number) {
  const [result, setResult] = useState<{ source: string; problem?: Problem }>();
  const check = useRef<(text: string) => void>(() => {});
  const [unavailable, fail] = useState(false);
  useEffect(() => {
    if (!active) return;
    let pending: string | undefined;
    let ready = false;
    let busy = false;
    let closed = false;
    const sandbox = new Sandbox(() => {
      if (!closed) fail(true);
    });
    function flush() {
      if (closed || !ready || busy || pending === undefined) return;
      const text = pending;
      pending = undefined;
      busy = true;
      sandbox.send({ checkSyntax: text }, (raw) => {
        busy = false;
        const message = JSON.parse(raw);
        if (!closed)
          setResult({
            source: text,
            problem: typeof message === "string" ? syntaxProblem(text, message) : undefined,
          });
        flush();
      });
    }
    fail(false);
    void sandbox
      .launch(() => {
        ready = true;
        flush();
      })
      .catch(() => {
        if (!closed) fail(true);
      });
    check.current = (text) => {
      pending = text;
      flush();
    };
    return () => {
      closed = true;
      sandbox.stop();
    };
  }, [active]);
  useEffect(() => {
    if (!active || !source.trim()) return;
    const timer = setTimeout(() => {
      if (unavailable)
        setResult({ source, problem: fallback ? syntaxProblem(source, "", fallback) : undefined });
      else check.current(source);
    }, 320);
    return () => clearTimeout(timer);
  }, [active, source, unavailable, fallback]);
  return active && result?.source === source ? result.problem : undefined;
}
