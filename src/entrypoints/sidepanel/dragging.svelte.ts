// A drag of a pinned entry or folder in the sidebar (ARC-45). It holds only
// what the drag needs while the pointer moves: the node dragged and where it
// would land. The move itself goes to the core, and the tree the core sends
// back shows it.

import type { PinnedFolder } from "../../core/pinned/tree";
import { dropMove, dropPlace, type DropMove, type DropPlace, type DropRow } from "./drop";

/** Where the dragged node lands, shown on the row under the pointer. */
export interface DropTarget {
  id: string;
  place: DropPlace;
  move: DropMove;
}

/** The data type a drag of a pinned row carries, so other drop zones know it is not theirs. */
export const PINNED_DRAG_TYPE = "application/x-browse-like-with-arc-pinned";

export class Dragging {
  /** The node being dragged; undefined while no pinned row is dragged. */
  dragged: string | undefined = $state();
  /** Where it lands if dropped now; undefined over a row that takes no drop. */
  target: DropTarget | undefined = $state.raw();

  constructor(
    private readonly tree: () => PinnedFolder | undefined,
    private readonly send: (move: DropMove) => void,
  ) {}

  start(id: string, event: DragEvent): void {
    event.stopPropagation();
    event.dataTransfer?.setData(PINNED_DRAG_TYPE, id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    this.dragged = id;
    this.target = undefined;
  }

  /** The pointer moves over a row: takes the drop when the row has a place for the node. */
  over(id: string, row: DropRow, event: DragEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.aim(id, dropPlace(row, event.clientY - box.top, box.height), event);
  }

  /**
   * The pointer moves below the last row: the node would go to the end of the
   * Space's folder. Its target is the Space's folder, shown as a line before
   * the drop zone.
   */
  overEnd(event: DragEvent): void {
    const tree = this.tree();
    if (tree) this.aim(tree.id, "into", event);
  }

  /** Whether the dragged node would land at the end of the Space's folder. */
  atEnd(): boolean {
    const tree = this.tree();
    return tree !== undefined && this.target?.id === tree.id;
  }

  private aim(id: string, place: DropPlace, event: DragEvent): void {
    const tree = this.tree();
    if (this.dragged === undefined || !tree) return;
    const move = dropMove(tree, this.dragged, id, place);
    if (!move) {
      this.target = undefined;
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    if (this.target?.id !== id || this.target.place !== place) this.target = { id, place, move };
  }

  /** The pointer leaves a row for a place outside it. */
  leave(id: string, event: DragEvent): void {
    const into = event.relatedTarget;
    if (into instanceof Node && (event.currentTarget as Node).contains(into)) return;
    if (this.target?.id === id) this.target = undefined;
  }

  drop(id: string, event: DragEvent): void {
    const target = this.target;
    if (this.dragged === undefined || target?.id !== id) return;
    event.preventDefault();
    this.end();
    this.send(target.move);
  }

  end(): void {
    this.dragged = undefined;
    this.target = undefined;
  }

  /** The place a row shows the indicator at, if the dragged node lands on it. */
  placeOn(id: string): DropPlace | undefined {
    return this.target?.id === id ? this.target.place : undefined;
  }
}
