import type { GameSettings, SaveData } from '../core/types';
import { MISSION_DANDAKA_ID } from '../../data/missions/dandakaMissionData';

const DB_NAME = 'RamayanaDharmaDB';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_SETTINGS = 'settings';
const SAVE_KEY = 'phase1_dandaka_slot1';
const SETTINGS_KEY = 'user_settings';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'high',
  mouseSensitivity: 1.0,
  touchSensitivity: 1.15,
  invertY: false,
  masterVolume: 0.75,
  ambienceVolume: 0.65,
  sfxVolume: 0.85,
  showFps: false,
  mobileControlsMode: 'auto',
};

export class SaveManager {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
          db.createObjectStore(STORE_SETTINGS);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
    return this.dbPromise;
  }

  async saveProgress(data: Omit<SaveData, 'id' | 'timestamp' | 'missionId'>): Promise<void> {
    try {
      const db = await this.openDB();
      const record: SaveData = {
        id: SAVE_KEY,
        missionId: MISSION_DANDAKA_ID,
        timestamp: Date.now(),
        ...data,
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Graceful fallback if private browsing blocks IndexedDB
    }
  }

  async loadProgress(): Promise<SaveData | null> {
    try {
      const db = await this.openDB();
      return await new Promise<SaveData | null>((resolve) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const req = tx.objectStore(STORE_SAVES).get(SAVE_KEY);
        req.onsuccess = () => resolve((req.result as SaveData | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async clearProgress(): Promise<void> {
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).delete(SAVE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore
    }
  }

  async saveSettings(settings: GameSettings): Promise<void> {
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_SETTINGS, 'readwrite');
        tx.objectStore(STORE_SETTINGS).put(settings, SETTINGS_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore
    }
  }

  async loadSettings(): Promise<GameSettings> {
    try {
      const db = await this.openDB();
      const loaded = await new Promise<Partial<GameSettings> | null>((resolve) => {
        const tx = db.transaction(STORE_SETTINGS, 'readonly');
        const req = tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY);
        req.onsuccess = () => resolve((req.result as Partial<GameSettings> | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
      return { ...DEFAULT_SETTINGS, ...(loaded ?? {}) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }
}
