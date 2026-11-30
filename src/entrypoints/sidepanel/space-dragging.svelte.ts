// A drag of a Space's dot along the Space icons (ARC-58, frame 13). It holds
// only what the drag needs while the pointer moves: the Space dragged and
// where it would land. The move goes to the core, and the order the core
// sends back shows it.

import { dotPlace, spaceDropIndex } from "./drop";

/** The data type a drag of a Space's dot carries, so other drop zones know it is not theirs. */
export const SPACE_DRAG_TYPE = "application/x-browse-like-with-arc-space";

/** Where the dragged Space lands: the line before or after the dot under the pointer. */
export interface SpaceDropTarget {
  id: string;
  place: "before" | "after";
  index: number;
}

export class SpaceDragging {
  /** The Space being dragged; undefined while no dot is dragged. */
  dragged: string | undefined = $state();
  /** Where it lands if dropped now; undefined over a place that takes no drop. */
  target: SpaceDropTarget | undefined = $state.raw();

  constructor(
    /** The Spaces' ids in their order, as the core sent them last. */
    private readonly ids: () => string[],
    private readonly send: (spaceId: string, index: number) => void,
  ) {}

  start(id: string, event: DragEvent): void {
    event.dataTransfer?.setData(SPACE_DRAG_TYPE, id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    this.dragged = id;
    this.target = undefined;
  }

  /** The pointer moves over a Space's dot: takes the drop when the Space would move. */
  over(id: string, event: DragEvent): void {
    if (this.dragged === undefined) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const place = dotPlace(event.clientX - box.left, box.width);
    const index = spaceDropIndex(this.ids(), this.dragged, id, place);
    if (index === undefined) {
      this.target = undefined;
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    if (this.target?.id !== id || this.target.place !== place) this.target = { id, place, index };
  }

  /** The pointer leaves a dot for a place outside it. */
  leave(id: string, event: DragEvent): void {
    const into = event.relatedTarget;
    if (into instanceof Node && (event.currentTarget as Node).contains(into)) return;
    if (this.target?.id === id) this.target = undefined;
  }

  drop(id: string, event: DragEvent): void {
    const { dragged, target } = this;
    if (dragged === undefined || target?.id !== id) return;
    event.preventDefault();
    this.end();
    this.send(dragged, target.index);
  }

  end(): void {
    this.dragged = undefined;
    this.target = undefined;
  }

  /** The side of a dot that shows the line, if the dragged Space lands there. */
  placeOn(id: string): "before" | "after" | undefined {
    return this.target?.id === id ? this.target.place : undefined;
  }
}
