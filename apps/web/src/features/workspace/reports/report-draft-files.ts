import type { ScreenshotDraft } from "../../../shared/screenshots/types.ts";
import { REPORT_DRAFT_FILES } from "./constants.ts";
import type { ReportDraftImage } from "./types.ts";

const bufferedFiles = new Map<string, File>();
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(
      REPORT_DRAFT_FILES.database,
      REPORT_DRAFT_FILES.version,
    );
    request.onupgradeneeded = () => {
      request.result.createObjectStore(REPORT_DRAFT_FILES.store);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    database = undefined;
    throw error;
  });
  return database;
}

async function fileTransaction(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => void,
) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(REPORT_DRAFT_FILES.store, mode);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    run(transaction.objectStore(REPORT_DRAFT_FILES.store));
  });
}

export async function loadReportDraftFiles(refs: readonly ReportDraftImage[]) {
  const pending = refs.filter(({ local }) => local);
  const stored = new Map<string, File>();
  const buffered = new Map(
    pending.flatMap(({ id }) => {
      const file = bufferedFiles.get(id);
      return file ? [[id, file] as const] : [];
    }),
  );
  if (pending.length) {
    try {
      await fileTransaction("readonly", (store) => {
        for (const { id } of pending) {
          const request: IDBRequest<File | undefined> = store.get(id);
          request.onsuccess = () => {
            if (request.result) stored.set(id, request.result);
          };
        }
      });
    } catch {
      // A file in memory can still be used during this browser session.
    }
  }
  return {
    images: refs.map(({ id, local }): ScreenshotDraft => ({
      id,
      file: local ? (stored.get(id) ?? buffered.get(id)) : undefined,
    })),
    durable: pending.every(({ id }) => stored.has(id)),
  };
}

export async function writeReportDraftFiles(
  images: readonly ScreenshotDraft[],
) {
  const files = images.flatMap(({ id, file }) =>
    file ? [[id, file] as const] : [],
  );
  if (!files.length) return true;
  for (const [id, file] of files) bufferedFiles.set(id, file);
  try {
    await fileTransaction("readwrite", (store) => {
      for (const [id, file] of files) store.put(file, id);
    });
    for (const [id, file] of files) {
      if (bufferedFiles.get(id) === file) bufferedFiles.delete(id);
    }
    return true;
  } catch {
    return false;
  }
}

export async function removeReportDraftFiles(
  refs: readonly ReportDraftImage[],
) {
  const local = refs.filter((image) => image.local);
  if (!local.length) return;
  for (const { id } of local) bufferedFiles.delete(id);
  try {
    await fileTransaction("readwrite", (store) => {
      for (const { id } of local) store.delete(id);
    });
  } catch {
    // The review was already saved or the draft was discarded.
  }
}
