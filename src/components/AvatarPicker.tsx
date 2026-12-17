import React from 'react';
import { Check } from 'lucide-react';

export interface AvatarOption {
  id: string;
  name: string;
  gender: 'male' | 'female';
  description: string;
  url: string;
}

// Clean Standard Person Avatar (Soft Blue)
export const MALE_AVATAR: AvatarOption = {
  id: 'person_blue',
  name: 'Person Avatar (Blue)',
  gender: 'male',
  description: 'Standard person profile icon',
  url: `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <circle cx="60" cy="60" r="60" fill="#EFF4FF"/>
      <circle cx="60" cy="44" r="18" fill="#3853A4"/>
      <path d="M26 108 C26 84 41 72 60 72 C79 72 94 84 94 108 Z" fill="#3853A4"/>
    </svg>
  `)}`
};

// Clean Standard Person Avatar (Neutral Slate)
export const FEMALE_AVATAR: AvatarOption = {
  id: 'person_neutral',
  name: 'Person Avatar (Neutral)',
  gender: 'female',
  description: 'Standard person profile icon',
  url: `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <circle cx="60" cy="60" r="60" fill="#F1F5F9"/>
      <circle cx="60" cy="44" r="18" fill="#475569"/>
      <path d="M26 108 C26 84 41 72 60 72 C79 72 94 84 94 108 Z" fill="#475569"/>
    </svg>
  `)}`
};

export const DEFAULT_PERSON_AVATAR: AvatarOption = MALE_AVATAR;

// Compatibility exports
export const MALE_CARTOON_AVATARS: AvatarOption[] = [MALE_AVATAR];
export const FEMALE_CARTOON_AVATARS: AvatarOption[] = [FEMALE_AVATAR];

/**
 * Ensures any legacy cartoon SVG or placeholder URL resolves to a clean normal person avatar.
 */
export function resolvePersonAvatar(avatarUrl?: string): string {
  if (!avatarUrl || !avatarUrl.trim()) {
    return DEFAULT_PERSON_AVATAR.url;
  }
  const lower = avatarUrl.toLowerCase();
  if (
    lower.includes('picsum.photos') ||
    lower.includes('stethoscope') ||
    lower.includes('%23fce7d0') ||
    lower.includes('%23fed7aa') ||
    lower.includes('lab%20coat') ||
    lower.includes('scrubs')
  ) {
    return DEFAULT_PERSON_AVATAR.url;
  }
  return avatarUrl;
}

interface AvatarPickerProps {
  value: string;
  onChange: (avatarUrl: string) => void;
  label?: string;
  compact?: boolean;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  value,
  onChange,
  label = 'Person Avatar',
}) => {
  const isNeutralSelected = value === FEMALE_AVATAR.url;
  const isBlueSelected = !isNeutralSelected;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-extrabold text-brand-dark uppercase tracking-wider">
          {label}
        </label>
        <span className="text-[11px] text-brand-blue font-bold">
          {isNeutralSelected ? 'Neutral Person Selected' : 'Blue Person Selected'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* 1. Blue Person Avatar */}
        <button
          type="button"
          onClick={() => onChange(MALE_AVATAR.url)}
          className={`relative group flex items-center gap-3.5 p-3 rounded-2xl border-2 transition-all cursor-pointer text-left ${
            isBlueSelected
              ? 'border-brand-blue bg-blue-50/50 shadow-xs ring-2 ring-brand-blue/20'
              : 'border-gray-200 hover:border-brand-blue/40 bg-white hover:bg-gray-50/60'
          }`}
        >
          <div className="w-12 h-12 rounded-full overflow-hidden bg-[#EFF4FF] border-2 border-white shadow-2xs shrink-0 flex items-center justify-center">
            <img
              src={MALE_AVATAR.url}
              alt="Blue Person Avatar"
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-black text-brand-dark block truncate">
              Blue Person
            </span>
            <span className="text-[10px] text-gray-500 font-medium block">
              Standard profile icon
            </span>
          </div>

          <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
            isBlueSelected ? 'bg-brand-blue text-white shadow-xs' : 'border-2 border-gray-300'
          }`}>
            {isBlueSelected && <Check size={12} strokeWidth={3} />}
          </div>
        </button>

        {/* 2. Neutral Person Avatar */}
        <button
          type="button"
          onClick={() => onChange(FEMALE_AVATAR.url)}
          className={`relative group flex items-center gap-3.5 p-3 rounded-2xl border-2 transition-all cursor-pointer text-left ${
            isNeutralSelected
              ? 'border-brand-blue bg-blue-50/50 shadow-xs ring-2 ring-brand-blue/20'
              : 'border-gray-200 hover:border-brand-blue/40 bg-white hover:bg-gray-50/60'
          }`}
        >
          <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 border-2 border-white shadow-2xs shrink-0 flex items-center justify-center">
            <img
              src={FEMALE_AVATAR.url}
              alt="Neutral Person Avatar"
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-black text-brand-dark block truncate">
              Neutral Person
            </span>
            <span className="text-[10px] text-gray-500 font-medium block">
              Standard profile icon
            </span>
          </div>

          <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
            isNeutralSelected ? 'bg-brand-blue text-white shadow-xs' : 'border-2 border-gray-300'
          }`}>
            {isNeutralSelected && <Check size={12} strokeWidth={3} />}
          </div>
        </button>
      </div>
    </div>
  );
};

export default AvatarPicker;
