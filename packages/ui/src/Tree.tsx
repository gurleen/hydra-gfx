import { useState } from "react";
import type { ReactNode } from "react";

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
}

export function Tree({ nodes, selectedId, onSelect, defaultExpandedIds }: TreeProps) {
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
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            height: "var(--row-h)",
            paddingLeft: depth * 14 + 6,
            paddingRight: 8,
            fontSize: "var(--fs-11)",
            fontFamily: "var(--font-mono)",
            cursor: "pointer",
            borderRadius: "var(--radius-1)",
            background: isSelected ? "var(--info-bg)" : "transparent",
            color: isSelected ? "var(--accent-hi)" : "var(--fg-1)",
            boxShadow: isSelected ? "inset 2px 0 0 var(--info)" : "none",
          }}
        >
          <span
            style={{
              display: "inline-block",
              width: 10,
              flexShrink: 0,
              color: "var(--fg-3)",
              transform: hasChildren && isExpanded ? "rotate(90deg)" : "none",
              transition: "transform var(--t-fast)",
            }}
          >
            {hasChildren ? "▸" : ""}
          </span>
          {node.icon}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{node.label}</span>
          {node.badge && <span style={{ marginLeft: "auto", flexShrink: 0 }}>{node.badge}</span>}
        </div>
        {hasChildren && isExpanded && <div>{node.children?.map((child) => renderNode(child, depth + 1))}</div>}
      </div>
    );
  }

  return (
    <div role="tree" style={{ userSelect: "none" }}>
      {nodes.map((n) => renderNode(n, 0))}
    </div>
  );
}
