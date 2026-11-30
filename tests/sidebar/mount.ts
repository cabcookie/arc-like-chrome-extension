import { flushSync, mount, type Component } from "svelte";

/** Mounts one component of the sidebar on its own in the test's page. */
export function mountAlone<P extends Record<string, unknown>>(component: Component<P>, props: P) {
  document.body.innerHTML = "";
  const target = document.createElement("div");
  document.body.append(target);
  mount(component, { target, props });
  flushSync();
  const $ = <E extends Element = HTMLElement>(selector: string) => target.querySelector<E>(selector);
  const $$ = <E extends Element = HTMLElement>(selector: string) => [...target.querySelectorAll<E>(selector)];
  return { target, $, $$ };
}

/** The modifier keys held while a key is pressed. */
export interface Modifiers {
  altKey?: boolean;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** Presses a key on an element, as the user would, with the modifiers held. */
export function press(element: Element | null | undefined, key: string, modifiers: Modifiers = {}): KeyboardEvent {
  if (!element) throw new Error(`Nothing to press ${key} on`);
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
  element.dispatchEvent(event);
  flushSync();
  return event;
}

/** Types text into a field, replacing what it held. */
export function type(field: HTMLInputElement | null, text: string): void {
  if (!field) throw new Error("No field to type into");
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
}
