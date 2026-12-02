import { ReferenceItem } from '../types';

export const DEFAULT_REFERENCES: ReferenceItem[] = [];

export const STORAGE_KEY_REFERENCES = 'clipa_reference_vault_v3';

export function getStoredReferences(): ReferenceItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_REFERENCES);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredReferences(items: ReferenceItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_REFERENCES, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save references to localStorage:', err);
  }
}
