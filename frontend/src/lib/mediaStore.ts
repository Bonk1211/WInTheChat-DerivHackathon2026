/**
 * IndexedDB-based storage for generated media (videos/images).
 * localStorage has a ~5MB limit which is too small for base64 videos.
 * IndexedDB can store hundreds of MB.
 */

const DB_NAME = "winthechat_media";
const DB_VERSION = 1;
const STORE_NAME = "draft_media";

interface DraftMedia {
  draftId: string;
  imageUrl?: string;
  videoUrl?: string;
  updatedAt: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "draftId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Save a draft's generated media (image/video URL) to IndexedDB. */
export async function saveDraftMedia(
  draftId: string,
  media: { imageUrl?: string; videoUrl?: string }
): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const record: DraftMedia = {
      draftId,
      imageUrl: media.imageUrl,
      videoUrl: media.videoUrl,
      updatedAt: new Date().toISOString(),
    };
    store.put(record);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    console.warn("Failed to save draft media to IndexedDB:", e);
  }
}

/** Load a draft's generated media from IndexedDB. */
export async function loadDraftMedia(
  draftId: string
): Promise<{ imageUrl?: string; videoUrl?: string } | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const result = await new Promise<DraftMedia | undefined>((resolve, reject) => {
      const req = store.get(draftId);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!result) return null;
    return { imageUrl: result.imageUrl, videoUrl: result.videoUrl };
  } catch (e) {
    console.warn("Failed to load draft media from IndexedDB:", e);
    return null;
  }
}

/** Load media for multiple draft IDs at once. */
export async function loadAllDraftMedia(
  draftIds: string[]
): Promise<Record<string, { imageUrl?: string; videoUrl?: string }>> {
  const results: Record<string, { imageUrl?: string; videoUrl?: string }> = {};
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    await Promise.all(
      draftIds.map(
        (id) =>
          new Promise<void>((resolve, reject) => {
            const req = store.get(id);
            req.onsuccess = () => {
              if (req.result) {
                results[id] = {
                  imageUrl: req.result.imageUrl,
                  videoUrl: req.result.videoUrl,
                };
              }
              resolve();
            };
            req.onerror = () => reject(req.error);
          })
      )
    );
    db.close();
  } catch (e) {
    console.warn("Failed to load draft media from IndexedDB:", e);
  }
  return results;
}
