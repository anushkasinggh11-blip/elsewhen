let connection;

function openDatabase() {
    if (!connection) {
       connection = new Promise((resolve, reject) => {
         const request = indexedDB.open("elsewhen", 3);
         request.onupgradeneeded = event => {
           if (event.oldVersion < 1) request.result.createObjectStore("memories", { keyPath: "id" });
           if (event.oldVersion < 2) request.result.createObjectStore("images", { keyPath: "memoryId" });
           if (event.oldVersion < 3) request.result.createObjectStore("capsules", { keyPath: "id" });
         };
         request.onerror = () => reject(request.error);
         let blocked = false;
         request.onblocked = () => {
           blocked = true;
           reject(new Error("Close the other Elsewhen tabs and reload."));
         };
         request.onsuccess = () => {
           const database = request.result;
           if (blocked) {
             database.close();
             return;
           }
           database.onversionchange = () => {
             database.close();
             connection = undefined;
           };
           resolve(database);
         };
       }).catch(error => {
         connection = undefined;
         throw error;
       });
    }
    return connection;
}

async function transaction(stores, mode, queue) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
       const tx = database.transaction(stores, mode);
       tx.onabort = () => reject(tx.error || new Error("The archive transaction was cancelled."));
       try {
         const request = queue(tx);
         tx.oncomplete = () => resolve(typeof request === "function" ? request() : request?.result);
       } catch (error) {
         tx.abort();
         reject(error);
       }
    });
}

export function getMemories() {
    return transaction(["memories"], "readonly", tx => tx.objectStore("memories").getAll());
}

export function saveMemory(memory, images) {
    const stores = images === undefined ? ["memories"] : ["memories", "images"];
    return transaction(stores, "readwrite", tx => {
       if (images !== undefined) {
         const store = tx.objectStore("images");
         if (images.length) store.put({ memoryId: memory.id, files: images });
         else store.delete(memory.id);
       }
       return tx.objectStore("memories").put(memory);
    });
}

export async function getImages(id) {
    const row = await transaction(["images"], "readonly", tx => tx.objectStore("images").get(id));
    return row?.files || [];
}

export function deleteMemory(id) {
    return transaction(["memories", "images"], "readwrite", tx => {
       tx.objectStore("images").delete(id);
       return tx.objectStore("memories").delete(id);
    });
}


export function getCapsules() {
    return transaction(["capsules"], "readonly", tx => tx.objectStore("capsules").getAll());
}

export function saveCapsule(capsule) {
    return transaction(["capsules"], "readwrite", tx => tx.objectStore("capsules").put(capsule));
}


export function snapshot() {
    return transaction(["memories", "capsules", "images"], "readonly", tx => {
       const memories = tx.objectStore("memories").getAll();
       const capsules = tx.objectStore("capsules").getAll();
       const images = tx.objectStore("images").getAll();
       return () => ({ memories: memories.result, capsules: capsules.result, images: images.result });
    });
}

export function mergeSnapshot(data) {
    return transaction(["memories", "capsules", "images"], "readwrite", tx => {
       const memoryStore = tx.objectStore("memories");
       const capsuleStore = tx.objectStore("capsules");
       const imageStore = tx.objectStore("images");
       const counts = { memories: 0, capsules: 0, skipped: 0 };
       const byMemory = new Map(data.images.map(row => [row.memoryId, row]));

       for (const memory of data.memories) {
         const lookup = memoryStore.getKey(memory.id);
         lookup.onsuccess = () => {
           if (lookup.result !== undefined) {
             counts.skipped++;
             return;
           }
           memoryStore.add(memory);
           if (byMemory.has(memory.id)) imageStore.add(byMemory.get(memory.id));
           counts.memories++;
         };
       }
       for (const capsule of data.capsules) {
         const lookup = capsuleStore.getKey(capsule.id);
         lookup.onsuccess = () => {
           if (lookup.result !== undefined) {
             counts.skipped++;
             return;
           }
           capsuleStore.add(capsule);
           counts.capsules++;
         };
       }
       return () => counts;
    });
}
