interface BackEntry {
  id: number;
  handle: () => void;
}

const handlers: BackEntry[] = [];
let nextId = 1;

/** Register a handler for the Android back button / Escape key. Last registered is handled first. */
export function registerBackHandler(handle: () => void): () => void {
  const entry: BackEntry = { id: nextId, handle };
  nextId += 1;
  handlers.push(entry);
  return () => {
    const index = handlers.findIndex((item) => item.id === entry.id);
    if (index >= 0) handlers.splice(index, 1);
  };
}

/** Returns true when a UI layer handled the back action. */
export function handleBack(): boolean {
  const top = handlers[handlers.length - 1];
  if (!top) return false;
  top.handle();
  return true;
}
