
import { AppSession } from "../types";

const DB_NAME = 'NanoBananaDB';
const STORE_NAME = 'sessions';
const SESSION_KEY = 'current';

const openDB = (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = (e) => {
            const db = (e.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        request.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
        request.onerror = (e) => reject((e.target as IDBOpenDBRequest).error);
    });
};

export const saveSession = async (session: AppSession): Promise<void> => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(session, SESSION_KEY);
};

export const loadSession = async (): Promise<AppSession | null> => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(SESSION_KEY);
    return new Promise((resolve) => {
        request.onsuccess = () => resolve(request.result || null);
    });
};

export const clearSession = async (): Promise<void> => {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(SESSION_KEY);
};

export const exportSessionToFile = (session: AppSession) => {
    const blob = new Blob([JSON.stringify(session)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session-${new Date().getTime()}.banana`;
    a.click();
};

export const importSessionFromFile = (file: File): Promise<AppSession> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(JSON.parse(e.target?.result as string));
        reader.onerror = reject;
        reader.readAsText(file);
    });
};
