import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductImageProps {
  src?: string;
  alt: string;
  category: string;
  title: string;
  className?: string;
}

export function ProductImage({ src, alt, category, title, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    // Bespoke minimalist woven cotton textile motif for non-photo catalog slot
    if (title.toLowerCase().includes('cotton') || title.toLowerCase().includes('waffle')) {
      return (
        <div
          className={`w-full h-full bg-[#ECEAE4] flex items-center justify-center relative overflow-hidden ${className}`}
          role="img"
          aria-label={alt}
        >
          <svg
            viewBox="0 0 400 300"
            className="w-full h-full"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <pattern id="waffleGrid" width="16" height="16" patternUnits="userSpaceOnUse">
                <rect width="16" height="16" fill="#F2EFE8" />
                <rect x="2" y="2" width="12" height="12" rx="1.5" fill="#E3DFD6" />
                <rect x="3.5" y="3.5" width="9" height="9" rx="1" fill="#EDEAE2" />
              </pattern>
            </defs>
            <rect width="400" height="300" fill="#E6E2DA" />
            <rect x="52" y="64" width="296" height="176" rx="14" fill="url(#waffleGrid)" stroke="#CFCAC0" strokeWidth="1.5" />
            <rect x="76" y="48" width="248" height="156" rx="12" fill="url(#waffleGrid)" stroke="#C6C1B6" strokeWidth="1.5" />
            <line x1="76" y1="184" x2="324" y2="184" stroke="#B7B1A6" strokeWidth="2" strokeDasharray="3 5" />
          </svg>
        </div>
      );
    }

    return (
      <div
        className={`w-full h-full bg-[#ECEAE4] flex flex-col items-center justify-center text-[#63605A] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 stroke-[1.5] mb-2 text-[#8C887F]" />
        <span className="text-xs tracking-wide">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
