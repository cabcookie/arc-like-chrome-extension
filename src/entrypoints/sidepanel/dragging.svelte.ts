// A drag into the pinned tabs in the sidebar: of a pinned entry or folder,
// which moves (ARC-45), or of a temporary tab, which is pinned where it lands
// (ARC-73). It holds only what the drag needs while the pointer moves: what
// is dragged and where it would land. The request goes to the core, and the
// tree the core sends back shows it.

import type { MovePinnedRequest, PinTabRequest } from "../../core/sidebar/messages";
import type { PinnedFolder } from "../../core/pinned/tree";
import { dropMove, dropPin, dropPlace, type DropPlace, type DropRow } from "./drop";

/** What a drop asks the core: to move a pinned node, or to pin a temporary tab. */
export type DropRequest = MovePinnedRequest | Required<PinTabRequest>;

/** Where the dragged node lands, shown on the row under the pointer, with the request a drop there sends. */
export interface DropTarget {
  id: string;
  place: DropPlace;
  request: DropRequest;
}

/** The data type a drag of a pinned row carries, so other drop zones know it is not theirs. */
export const PINNED_DRAG_TYPE = "application/x-browse-like-with-arc-pinned";
/** The data type a drag of a temporary tab carries. */
export const TAB_DRAG_TYPE = "application/x-browse-like-with-arc-tab";

export class Dragging {
  /** The pinned node being dragged; undefined while none is. */
  dragged: string | undefined = $state();
  /** The temporary tab being dragged; undefined while none is. */
  draggedTab: number | undefined = $state();
  /** Where it lands if dropped now; undefined over a row that takes no drop. */
  target: DropTarget | undefined = $state.raw();

  constructor(
    private readonly tree: () => PinnedFolder | undefined,
    private readonly send: (request: DropRequest) => void,
  ) {}

  start(id: string, event: DragEvent): void {
    this.begin(PINNED_DRAG_TYPE, id, event);
    this.dragged = id;
  }

  /** A temporary tab starts to move: it fades, and the pinned tabs take it (ARC-73). */
  startTab(tabId: number, event: DragEvent): void {
    this.begin(TAB_DRAG_TYPE, String(tabId), event);
    this.draggedTab = tabId;
  }

  private begin(type: string, data: string, event: DragEvent): void {
    event.stopPropagation();
    event.dataTransfer?.setData(type, data);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    this.end();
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
    const request = tree && this.request(tree, id, place);
    if (!request) {
      this.target = undefined;
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    if (this.target?.id !== id || this.target.place !== place) this.target = { id, place, request };
  }

  /** What a drop at `place` on the node `id` asks the core, or undefined when it does nothing. */
  private request(tree: PinnedFolder, id: string, place: DropPlace): DropRequest | undefined {
    if (this.dragged !== undefined) {
      const move = dropMove(tree, this.dragged, id, place);
      return move && { type: "movePinned", ...move };
    }
    if (this.draggedTab === undefined) return undefined;
    const pin = dropPin(tree, id, place);
    return pin && { type: "pinTab", tabId: this.draggedTab, ...pin };
  }

  /** The pointer leaves a row for a place outside it. */
  leave(id: string, event: DragEvent): void {
    const into = event.relatedTarget;
    if (into instanceof Node && (event.currentTarget as Node).contains(into)) return;
    if (this.target?.id === id) this.target = undefined;
  }

  drop(id: string, event: DragEvent): void {
    const target = this.target;
    if (target?.id !== id) return;
    event.preventDefault();
    this.end();
    this.send(target.request);
  }

  end(): void {
    this.dragged = undefined;
    this.draggedTab = undefined;
    this.target = undefined;
  }

  /** The place a row shows the indicator at, if the dragged node lands on it. */
  placeOn(id: string): DropPlace | undefined {
    return this.target?.id === id ? this.target.place : undefined;
  }
}
