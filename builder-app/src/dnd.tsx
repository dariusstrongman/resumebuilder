// Adapted from upstream write/outline.tsx, entry-row.tsx and libs/dnd.ts.
// Retains the upstream pointer/keyboard sensors, sortable coordinates, transforms and announcements.
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ReactNode } from "react";

export function SortList({
  items,
  onMove,
  children,
  label,
}: {
  items: string[];
  onMove: (from: number, to: number) => void;
  children: ReactNode;
  label: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const end = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id)
      onMove(items.indexOf(String(active.id)), items.indexOf(String(over.id)));
  };
  const name = (entry: { data: { current?: Record<string, unknown> } }) =>
    String(entry.data.current?.label ?? "item");
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={end}
      autoScroll={{ threshold: { x: 0.15, y: 0.15 }, acceleration: 5 }}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "To pick it up, press Space or Enter. Use the arrow keys to move it, Space or Enter to drop it, or Escape to cancel.",
        },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${name(active)}.`,
          onDragOver: ({ active, over }) =>
            over
              ? `${name(active)} is over position ${items.indexOf(String(over.id)) + 1} of ${items.length}.`
              : `${name(active)} is outside the list.`,
          onDragEnd: ({ active, over }) =>
            over
              ? `${name(active)} was dropped at position ${items.indexOf(String(over.id)) + 1}.`
              : "Nothing moved.",
          onDragCancel: () => "Moving was cancelled. Nothing moved.",
        },
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div aria-label={label}>{children}</div>
      </SortableContext>
    </DndContext>
  );
}
export function SortRow({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    attributes,
    listeners,
  } = useSortable({
    id,
    data: { label },
    transition: { duration: 180, easing: "ease" },
  });
  return (
    <div
      ref={setNodeRef}
      className={`sort-row${isDragging ? " dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="grip"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${label}`}
        title="Drag to reorder, or press Space, arrow keys, then Space"
      >
        <svg aria-hidden="true" viewBox="0 0 20 24" width="16" height="22">
          <path
            d="M6 5h1m6 0h1M6 12h1m6 0h1M6 19h1m6 0h1"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div className="sort-content">{children}</div>
    </div>
  );
}
