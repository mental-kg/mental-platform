import { z } from 'zod';

const visitorKey = 'mental.visitor';
const validId = z.uuid();

export function createVisitorId(
  readStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
) {
  let memoryId: string | undefined;
  return () => {
    try {
      const storage = readStorage();
      for (const key of ['mental-guest-id', visitorKey]) {
        const id = validId.safeParse(storage.getItem(key));
        if (id.success) return id.data;
      }
      memoryId ??= crypto.randomUUID();
      storage.setItem(visitorKey, memoryId);
    } catch {
      memoryId ??= crypto.randomUUID();
    }
    return memoryId;
  };
}
