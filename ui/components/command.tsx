import { Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from "@/components/ui/code-block";

/**
 * A command or prompt to copy, on the shadcn code block. With a title it gets a header (label and an always-visible
 * Copy); without one, Copy floats in the corner and shows on hover or focus. Long prose wraps; commands scroll.
 */
export function Command({ value, title, wrap, className }: { value: string; title?: string; wrap?: boolean; className?: string }) {
  if (title) {
    return (
      <CodeBlock className={className}>
        <CodeBlockHeader className="border-b pb-2.5">
          <CodeBlockTitle className="flex items-center gap-2 text-xs font-medium"><Terminal className="size-3.5" aria-hidden="true" />{title}</CodeBlockTitle>
          <CodeBlockActions><CodeBlockCopyButton value={value} /></CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent wrap={wrap} className="bg-muted/30 py-3.5 text-[13px]">{value}</CodeBlockContent>
      </CodeBlock>
    );
  }
  return (
    <CodeBlock className={className}>
      <CodeBlockActions><CodeBlockCopyButton value={value} /></CodeBlockActions>
      <CodeBlockContent wrap={wrap} className={cn("bg-muted/30 py-3.5 pr-12 text-[13px]", wrap && "[overflow-wrap:anywhere]")}>{value}</CodeBlockContent>
    </CodeBlock>
  );
}
