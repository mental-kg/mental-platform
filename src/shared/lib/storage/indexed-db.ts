export function openDatabase(
  name: string,
  store: string,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(store);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };
    request.onerror = () => {
      reject(new Error('Локальное хранилище недоступно'));
    };
    request.onblocked = () => {
      reject(new Error('Закройте другие вкладки приложения и повторите'));
    };
  });
}
export async function readRecord(
  name: string,
  store: string,
  key: string,
): Promise<unknown> {
  const db = await openDatabase(name, store);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readonly');
    const request = transaction.objectStore(store).get(key);
    let value: unknown;
    request.onsuccess = () => {
      value = request.result;
    };
    transaction.oncomplete = () => {
      db.close();
      resolve(value);
    };
    transaction.onabort = () => {
      db.close();
      reject(new Error('Не удалось прочитать локальные данные'));
    };
  });
}
async function mutate(
  name: string,
  store: string,
  key: string,
  value: unknown,
  remove: boolean,
): Promise<void> {
  const db = await openDatabase(name, store);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    if (remove) transaction.objectStore(store).delete(key);
    else transaction.objectStore(store).put(value, key);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onabort = () => {
      db.close();
      reject(
        new Error(
          'Не удалось сохранить на устройстве. Не закрывайте страницу.',
        ),
      );
    };
  });
}
export const writeRecord = (
  name: string,
  store: string,
  key: string,
  value: unknown,
) => mutate(name, store, key, value, false);
export const deleteRecord = (name: string, store: string, key: string) =>
  mutate(name, store, key, undefined, true);
