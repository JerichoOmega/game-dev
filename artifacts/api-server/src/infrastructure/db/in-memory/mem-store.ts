/**
 * MemStore — a lightweight in-memory key-value store for testing.
 * Items must have a string `id` field.
 */
export class MemStore<T extends { id: string }> {
  private items = new Map<string, T>();

  add(item: T): T {
    this.items.set(item.id, { ...item });
    return { ...item };
  }

  get(id: string): T | null {
    const item = this.items.get(id);
    return item ? { ...item } : null;
  }

  all(): T[] {
    return [...this.items.values()].map((i) => ({ ...i }));
  }

  filter(predicate: (item: T) => boolean): T[] {
    return this.all().filter(predicate);
  }

  set(id: string, item: T): T {
    this.items.set(id, { ...item });
    return { ...item };
  }

  delete(id: string): void {
    this.items.delete(id);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  size(): number {
    return this.items.size;
  }
}
