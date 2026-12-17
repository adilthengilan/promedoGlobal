import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query
} from 'firebase/firestore';
import { db } from './firebase';

export interface ImageBankItem {
  id: string;
  code: string;
  title: string;
  subject: string;
  authority: string;
  imageUrl: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  clinicalPearl: string;
  isActive?: boolean;
  isCustom?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const STANDARD_IMAGE_SUBJECTS = [
  'Orthopaedics & Trauma',
  'Internal Medicine & Cardiology',
  'Radiology & Imaging',
  'Dermatology & Skin Lesions',
  'Ophthalmology',
  'General Surgery & Trauma',
  'Paediatrics & Neonatology',
  'Obstetrics & Gynaecology',
  'Pathology & Hematology',
  'Emergency & Neurosurgery'
];

const LOCAL_STORAGE_KEY = 'promedo_custom_image_questions';
const IMAGE_BANK_UPDATED_EVENT = 'promedo:image_bank_updated';

function readLocalImageQuestions(): ImageBankItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalImageQuestions(items: ImageBankItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(IMAGE_BANK_UPDATED_EVENT, { detail: items }));
  } catch (err) {
    console.warn('Could not cache image bank questions in localStorage:', err);
  }
}

/**
 * Compresses large data URLs via HTML5 canvas so Firestore documents always stay under 1MB.
 */
export async function compressImageForFirestore(imageUrl: string): Promise<string> {
  if (!imageUrl || !imageUrl.startsWith('data:image/')) {
    return imageUrl;
  }

  // If already reasonably small (< 450 KB), keep as-is
  if (imageUrl.length < 450 * 1024) {
    return imageUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let width = img.width;
      let height = img.height;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/jpeg', 0.82);
      if (compressed.length > 750 * 1024) {
        compressed = canvas.toDataURL('image/jpeg', 0.65);
      }
      resolve(compressed);
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}

function sortImageQuestions(items: ImageBankItem[]): ImageBankItem[] {
  return [...items].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeB - timeA;
    return (a.code || '').localeCompare(b.code || '');
  });
}

export function subscribeToImageBank(onUpdate: (items: ImageBankItem[]) => void): () => void {
  // Emit cached items immediately for fast initial render
  const initialLocal = readLocalImageQuestions();
  if (initialLocal.length > 0) {
    onUpdate(sortImageQuestions(initialLocal));
  }

  let latestFirestoreItems: ImageBankItem[] | null = null;

  const emitMerged = () => {
    if (latestFirestoreItems !== null) {
      writeLocalImageQuestions(latestFirestoreItems);
      onUpdate(sortImageQuestions(latestFirestoreItems));
    } else {
      onUpdate(sortImageQuestions(readLocalImageQuestions()));
    }
  };

  let unsubFirestore = () => {};
  try {
    const q = query(collection(db, 'imageBank'));
    unsubFirestore = onSnapshot(
      q,
      (snapshot) => {
        const docs: ImageBankItem[] = snapshot.docs.map((d) => {
          const data = d.data() as Omit<ImageBankItem, 'id'>;
          return {
            id: d.id,
            code: data.code || 'Q-IMG',
            title: data.title || '',
            subject: data.subject || 'General Medicine',
            authority: data.authority || 'DHA / SMLE / Prometric Exam Grade',
            imageUrl: data.imageUrl || '',
            options: Array.isArray(data.options) ? data.options : [],
            correctAnswer: data.correctAnswer || '',
            explanation: data.explanation || '',
            clinicalPearl: data.clinicalPearl || '',
            isActive: data.isActive !== false,
            isCustom: true,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt
          };
        });
        latestFirestoreItems = docs;
        emitMerged();
      },
      (err) => {
        console.warn('[ImageBank] Firestore listener error, using cached items:', err);
        onUpdate(sortImageQuestions(readLocalImageQuestions()));
      }
    );
  } catch (err) {
    console.warn('[ImageBank] Could not subscribe to Firestore:', err);
  }

  const handleLocalEvent = (e: Event) => {
    if (latestFirestoreItems === null) {
      const detail = (e as CustomEvent).detail;
      if (Array.isArray(detail)) {
        onUpdate(sortImageQuestions(detail));
      } else {
        onUpdate(sortImageQuestions(readLocalImageQuestions()));
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(IMAGE_BANK_UPDATED_EVENT, handleLocalEvent);
  }

  return () => {
    unsubFirestore();
    if (typeof window !== 'undefined') {
      window.removeEventListener(IMAGE_BANK_UPDATED_EVENT, handleLocalEvent);
    }
  };
}

export async function addImageBankQuestion(
  input: Omit<ImageBankItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<ImageBankItem> {
  const now = new Date().toISOString();
  const id = `imgq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const safeImageUrl = await compressImageForFirestore(input.imageUrl);

  const newItem: ImageBankItem = {
    ...input,
    id,
    imageUrl: safeImageUrl,
    isActive: input.isActive !== false,
    isCustom: true,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, 'imageBank', id), {
    code: newItem.code,
    title: newItem.title,
    subject: newItem.subject,
    authority: newItem.authority,
    imageUrl: newItem.imageUrl,
    options: newItem.options,
    correctAnswer: newItem.correctAnswer,
    explanation: newItem.explanation,
    clinicalPearl: newItem.clinicalPearl,
    isActive: newItem.isActive,
    isCustom: true,
    createdAt: now,
    updatedAt: now
  });

  const existing = readLocalImageQuestions().filter((item) => item.id !== id);
  writeLocalImageQuestions([newItem, ...existing]);

  return newItem;
}

export async function updateImageBankQuestion(
  id: string,
  updates: Partial<ImageBankItem>
): Promise<void> {
  const now = new Date().toISOString();
  const payload: Record<string, any> = {
    ...updates,
    updatedAt: now
  };

  if (typeof updates.imageUrl === 'string') {
    payload.imageUrl = await compressImageForFirestore(updates.imageUrl);
  }

  await updateDoc(doc(db, 'imageBank', id), payload);

  const existing = readLocalImageQuestions();
  const next = existing.map((item) =>
    item.id === id ? { ...item, ...payload } : item
  );
  writeLocalImageQuestions(next);
}

export async function deleteImageBankQuestion(id: string): Promise<void> {
  await deleteDoc(doc(db, 'imageBank', id));

  const existing = readLocalImageQuestions();
  const next = existing.filter((item) => item.id !== id);
  writeLocalImageQuestions(next);
}
