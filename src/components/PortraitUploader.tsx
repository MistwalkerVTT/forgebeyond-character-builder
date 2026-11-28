import React, { useRef, useState } from 'react';
import { Camera, Plus, User } from 'lucide-react';

interface PortraitUploaderProps {
  avatarUrl?: string;
  name: string;
  variant?: 'builder' | 'sheet';
  onChange: (dataUrl: string) => void;
}

const FANTASY_NAMES = [
  'Stavros Thurston',
  'Aelar Stormwind',
  'Thrain Ironforge',
  'Lyra Nightbreeze',
  'Kaelen Duskwalker',
  'Seraphina Valen',
  'Garrick Ashborne',
  'Vespera Moonshadow',
  'Orin Copperkettle',
  'Brynja Frostbeard',
  'Dorian Blackwood',
  'Sylvaris Dawnstrider',
  'Talia Emberheart',
  'Mordecai Graves',
  'Elowen Briarwood',
  'Ragnar Stonefist'
];

export function getRandomFantasyName(current?: string): string {
  const pool = FANTASY_NAMES.filter((n) => n !== current);
  return pool[Math.floor(Math.random() * pool.length)] || FANTASY_NAMES[0];
}

// Center-crops and compresses any uploaded image to 256x256 JPEG/WebP data URL
// so portraits persist cleanly in Firestore and survive Render ephemeral restarts.
function processPortraitFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));

        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        const webp = canvas.toDataURL('image/webp', 0.86);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const PortraitUploader: React.FC<PortraitUploaderProps> = ({
  avatarUrl,
  name,
  variant = 'builder',
  onChange
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await processPortraitFile(file);
      onChange(dataUrl);
    } catch (err) {
      console.error('Portrait upload failed:', err);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (variant === 'sheet') {
    return (
      <div className="relative group shrink-0">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title="Click to upload character portrait"
          className="relative w-14 h-14 rounded-lg overflow-hidden border-2 border-slate-400/80 bg-[#1a222b] shadow-md flex items-center justify-center cursor-pointer"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
          ) : (
            <span className="font-display font-bold text-2xl text-slate-200">
              {name?.[0]?.toUpperCase() || '?'}
            </span>
          )}
          <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
            <Camera className="w-5 h-5" />
          </div>
        </button>
      </div>
    );
  }

  // Exact D&D Beyond Builder Portrait Box (dashed border + silhouette + blue '+' badge)
  return (
    <div className="relative shrink-0">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        title="Upload character portrait"
        className="group relative w-16 h-16 rounded-md border-2 border-dashed border-slate-400 hover:border-sky-500 bg-[#141a20] overflow-hidden flex items-center justify-center transition cursor-pointer"
      >
        {avatarUrl ? (
          <>
            <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
              <Camera className="w-5 h-5" />
            </div>
          </>
        ) : (
          <div className="relative flex items-center justify-center w-full h-full text-slate-600">
            <User className="w-10 h-10 opacity-70" />
            <span className="absolute inset-0 flex items-center justify-center">
              <Plus className="w-5 h-5 text-sky-400 drop-shadow" strokeWidth={3} />
            </span>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 bg-black/70 text-[10px] text-white font-bold flex items-center justify-center">
            ...
          </div>
        )}
      </button>
    </div>
  );
};
