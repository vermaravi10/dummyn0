import { InMemoryRegistryEntry } from "./types";

class RegistryManager {
  private readonly entries = new Map<string, InMemoryRegistryEntry>();

  upsert(entry: Omit<InMemoryRegistryEntry, "deletedAt">): void {
    const existing = this.entries.get(entry.nodeId);
    this.entries.set(entry.nodeId, {
      nodeId: entry.nodeId,
      filePath: entry.filePath,
      tag: entry.tag,
      parentTag: entry.parentTag,
      childCount: entry.childCount,
      lastSeenAt: entry.lastSeenAt,
      deletedAt: existing?.deletedAt ?? null,
    });

    const revived = this.entries.get(entry.nodeId);
    if (revived) {
      revived.deletedAt = null;
    }
  }

  softDelete(nodeId: string, filePath: string): void {
    const existing = this.entries.get(nodeId);
    if (!existing) return;
    if (existing.filePath !== filePath) return;
    existing.deletedAt = Date.now();
  }

  markMoved(nodeId: string, fromFile: string, toFile: string): void {
    const existing = this.entries.get(nodeId);
    if (!existing) return;
    if (existing.filePath !== fromFile) return;
    existing.filePath = toFile;
    existing.lastSeenAt = Date.now();
    existing.deletedAt = null;
  }

  getByFile(filePath: string): InMemoryRegistryEntry[] {
    return Array.from(this.entries.values()).filter(
      (entry) => entry.filePath === filePath && entry.deletedAt === null,
    );
  }

  getByNodeId(nodeId: string): InMemoryRegistryEntry | null {
    return this.entries.get(nodeId) ?? null;
  }

  isAlive(nodeId: string): boolean {
    const entry = this.entries.get(nodeId);
    return Boolean(entry && entry.deletedAt === null);
  }

  getAll(): InMemoryRegistryEntry[] {
    return Array.from(this.entries.values());
  }

  clearFile(filePath: string): void {
    this.entries.forEach((entry) => {
      if (entry.filePath === filePath && entry.deletedAt === null) {
        entry.deletedAt = Date.now();
      }
    });
  }

  exportSnapshot(): InMemoryRegistryEntry[] {
    return this.getAll();
  }
}

export const registryManager = new RegistryManager();

