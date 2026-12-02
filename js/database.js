let connection;

function openDatabase() {
    if (!connection) {
       connection = new Promise((resolve, reject) => {
         const request = indexedDB.open("elsewhen", 1);
         request.onupgradeneeded = () => request.result.createObjectStore("memories", { keyPath: "id" });
         request.onerror = () => reject(request.error);
         request.onblocked = () => reject(new Error("Close the other Elsewhen tabs and reload."));
         request.onsuccess = () => {
           const database = request.result;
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
         tx.oncomplete = () => resolve(request?.result);
       } catch (error) {
         tx.abort();
         reject(error);
       }
    });
}

export function getMemories() {
    return transaction(["memories"], "readonly", tx => tx.objectStore("memories").getAll());
}

export function saveMemory(memory) {
    return transaction(["memories"], "readwrite", tx => tx.objectStore("memories").put(memory));
}
