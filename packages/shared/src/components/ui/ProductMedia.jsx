import React, { useState } from 'react';
import { Coffee, CupSoda, Droplets, Flame, Sparkles, Wine } from 'lucide-react';

function getVisualProfile(name = '', requiresAge = false) {
  const lower = name.toLowerCase();
  if (requiresAge || lower.includes('smoke') || lower.includes('virginia') || lower.includes('mint blend') || lower.includes('lighter')) {
    return { bg: 'from-[#F5F3EF] to-[#E9E4DB]', accent: '#3E2723', Icon: Flame, label: '18+ Lounge' };
  }
  if (lower.includes('shake') || lower.includes('vanilla') || lower.includes('strawberry') || lower.includes('chocolate')) {
    return { bg: 'from-[#FAF3EE] to-[#F1E4DA]', accent: '#6D3B2A', Icon: CupSoda, label: 'Craft Shake' };
  }
  if (lower.includes('water') || lower.includes('sparkling')) {
    return { bg: 'from-[#EFF6F8] to-[#E0EEF2]', accent: '#1E5F74', Icon: Droplets, label: 'Spring Water' };
  }
  if (lower.includes('energy') || lower.includes('boost')) {
    return { bg: 'from-[#EDF4F0] to-[#DCE8E1]', accent: '#1B4D3E', Icon: Sparkles, label: 'Chilled Energy' };
  }
  if (lower.includes('soda') || lower.includes('cola') || lower.includes('ginger')) {
    return { bg: 'from-[#F7F4EC] to-[#EBE4D5]', accent: '#8C4A1C', Icon: Wine, label: 'Sparkling' };
  }
  return { bg: 'from-[#F4EFEA] to-[#E8DFD5]', accent: '#3E2723', Icon: Coffee, label: 'House Brew' };
}

export function ProductMedia({ src, name = '', requiresAge = false, className = '', aspectClass = 'aspect-[4/3]' }) {
  const [failed, setFailed] = useState(false);
  const profile = getVisualProfile(name, requiresAge);
  const Icon = profile.Icon;

  if (src && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#F3F2EE] ${aspectClass} ${className}`}>
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${profile.bg} flex flex-col items-center justify-center p-3 select-none ${aspectClass} ${className}`}
      aria-label={name}
    >
      <div
        className="w-10 h-10 rounded-full bg-white/80 border border-black/5 flex items-center justify-center shadow-xs mb-1.5"
        style={{ color: profile.accent }}
      >
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-[11px] font-medium tracking-tight text-[#44403C] text-center line-clamp-1">
        {profile.label}
      </span>
    </div>
  );
}
