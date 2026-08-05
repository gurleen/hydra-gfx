import { useState } from "react";
import type { CSSProperties, DragEvent, ReactNode } from "react";

export interface TreeNode {
  id: string;
  label: string;
  icon?: ReactNode;
  children?: TreeNode[];
  badge?: ReactNode;
  /** When true the node accepts "inside" drops (nest under it). */
  droppable?: boolean;
}

export interface TreeDropEventArgs {
  /** id of the node being dragged. */
  sourceId: string;
  /** id of the node the pointer is over. */
  targetId: string;
  /** before/after = reorder relative to the target; inside = nest under the target. */
  position: "before" | "after" | "inside";
}

export interface TreeProps {
  nodes: TreeNode[];
  selectedId?: string | null;
  onSelect?: (node: TreeNode) => void;
  defaultExpandedIds?: string[];
  /** Enables HTML5 drag-and-drop of tree rows. */
  draggable?: boolean;
  onDrop?: (args: TreeDropEventArgs) => void;
}

type DropState = Pick<TreeDropEventArgs, "targetId" | "position"> | null;

const lineStyle: CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  height: 2,
  background: "var(--info)",
  zIndex: 1,
  pointerEvents: "none",
};

export function Tree({ nodes, selectedId, onSelect, defaultExpandedIds, draggable, onDrop }: TreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(defaultExpandedIds));
  const [dropState, setDropState] = useState<DropState>(null);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Fraction of the row height above/below which a reorder (before/after)
  // drop is targeted; the middle band means "nest inside" (folders only).
  function positionFor(node: TreeNode, e: DragEvent<HTMLElement>): "before" | "after" | "inside" {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const frac = (e.clientY - rect.top) / rect.height;
    if (frac < 0.25) return "before";
    if (frac > 0.75) return "after";
    return node.droppable ? "inside" : frac < 0.5 ? "before" : "after";
  }

  function handleDragStart(e: DragEvent<HTMLElement>, nodeId: string) {
    if (!onDrop) return;
    e.dataTransfer.setData("text/plain", nodeId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: DragEvent<HTMLElement>, node: TreeNode) {
    if (!onDrop) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    const position = positionFor(node, e);
    setDropState((prev) => (prev?.targetId === node.id && prev.position === position ? prev : { targetId: node.id, position }));
  }

  function handleDragLeave(e: DragEvent<HTMLElement>) {
    // Only clear when leaving the row entirely (not moving within row into a child band).
    if (e.currentTarget === e.target && !e.currentTarget.contains(e.relatedTarget as Node)) {
      setDropState(null);
    }
  }

  function handleDrop(e: DragEvent<HTMLElement>, node: TreeNode) {
    if (!onDrop) return;
    e.preventDefault();
    e.stopPropagation();
    const sourceId = e.dataTransfer.getData("text/plain");
    const position = positionFor(node, e);
    setDropState(null);
    if (sourceId) onDrop({ sourceId, targetId: node.id, position });
  }

  function renderNode(node: TreeNode, depth: number) {
    const hasChildren = !!node.children?.length;
    const isExpanded = expanded.has(node.id);
    const isSelected = node.id === selectedId;
    const isInsideTarget = dropState?.targetId === node.id && dropState.position === "inside";
    const draggableEnabled = draggable && !!onDrop;

    const rowStyle: CSSProperties = {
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
      background: isInsideTarget ? "var(--info-bg)" : isSelected ? "var(--info-bg)" : "transparent",
      color: isSelected ? "var(--accent-hi)" : "var(--fg-1)",
      boxShadow: isSelected || isInsideTarget ? "inset 2px 0 0 var(--info)" : "none",
    };

    return (
      <div key={node.id} style={{ position: "relative" }}>
        {dropState?.targetId === node.id && dropState.position === "before" && <div style={{ ...lineStyle, top: -1 }} />}
        <div
          role="treeitem"
          aria-selected={isSelected}
          draggable={draggableEnabled}
          onDragStart={(e) => handleDragStart(e, node.id)}
          onDragOver={(e) => handleDragOver(e, node)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, node)}
          onDragEnd={() => setDropState(null)}
          onClick={() => {
            if (hasChildren) toggle(node.id);
            onSelect?.(node);
          }}
          style={rowStyle}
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
        {dropState?.targetId === node.id && dropState.position === "after" && <div style={{ ...lineStyle, bottom: -1 }} />}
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
