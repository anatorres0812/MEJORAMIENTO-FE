// Simple utilities for reading/writing arrays to localStorage.
// If anything fails (browser without support, corrupt data, etc.), it falls back to the default values without breaking the app.

export function loadFromStorage<T>(key: string, defaultValues: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      return JSON.parse(saved) as T[];
    }
  } catch {
    // Ignore parse errors or localStorage access errors
  }
  return [...defaultValues];
}

export function saveToStorage<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // If it fails (e.g. incognito mode with blocked storage), the app keeps working in memory
  }
}

export function loadValueFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      return JSON.parse(saved) as T;
    }
  } catch {
    // Ignore
  }
  return defaultValue;
}

export function saveValueToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore
  }
}

export function removeFromStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}
