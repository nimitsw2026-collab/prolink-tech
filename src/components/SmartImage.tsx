import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SmartImage({ src, alt, className = '', fallbackLabel }: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-blue-900 via-blue-800 to-sky-700 text-white/90 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Wrench className="h-7 w-7 opacity-80" strokeWidth={1.6} />
        {fallbackLabel && (
          <span className="mt-2 px-3 text-center text-xs font-medium text-sky-100 line-clamp-1">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
