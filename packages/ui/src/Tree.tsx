import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TreeNode {
  id: string;
  label: string;
  icon?: ReactNode;
  children?: TreeNode[];
  badge?: ReactNode;
}

export interface TreeProps {
  nodes: TreeNode[];
  selectedId?: string | null;
  onSelect?: (node: TreeNode) => void;
  defaultExpandedIds?: string[];
  className?: string;
}

export function Tree({ nodes, selectedId, onSelect, defaultExpandedIds, className }: TreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(defaultExpandedIds));

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderNode(node: TreeNode, depth: number) {
    const hasChildren = !!node.children?.length;
    const isExpanded = expanded.has(node.id);
    const isSelected = node.id === selectedId;

    return (
      <div key={node.id}>
        <div
          role="treeitem"
          aria-selected={isSelected}
          onClick={() => {
            if (hasChildren) toggle(node.id);
            onSelect?.(node);
          }}
          style={{ paddingLeft: `${depth * 14 + 6}px` }}
          className={cn(
            "flex cursor-pointer items-center gap-1.5 rounded py-1 pr-2 text-sm hover:bg-white/5",
            isSelected && "bg-hydra-accent/20 text-hydra-text",
          )}
        >
          {hasChildren ? (
            <span
              className={cn("inline-block w-3 shrink-0 text-hydra-muted transition-transform", isExpanded && "rotate-90")}
            >
              ▸
            </span>
          ) : (
            <span className="inline-block w-3 shrink-0" />
          )}
          {node.icon}
          <span className="truncate">{node.label}</span>
          {node.badge && <span className="ml-auto shrink-0">{node.badge}</span>}
        </div>
        {hasChildren && isExpanded && <div>{node.children?.map((child) => renderNode(child, depth + 1))}</div>}
      </div>
    );
  }

  return (
    <div role="tree" className={cn("select-none", className)}>
      {nodes.map((n) => renderNode(n, 0))}
    </div>
  );
}
