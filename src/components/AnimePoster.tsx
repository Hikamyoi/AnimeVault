import React, { useEffect, useState } from 'react';

interface AnimePosterProps {
  src?: string | null;
  alt: string;
  className?: string;
  title?: string;
  malId?: number;
  loading?: 'lazy' | 'eager';
  onResolvedUrl?: (newUrl: string) => void;
}

const resolvedUrlCache = new Map<string, string>();
const failedLookupCache = new Set<string>();

async function fetchFallbackPoster(title: string, malId?: number): Promise<string | null> {
  const cacheKey = `${malId || 0}:${title.toLowerCase().trim()}`;
  const cached = resolvedUrlCache.get(cacheKey);
  if (cached) return cached;
  if (failedLookupCache.has(cacheKey)) return null;

  try {
    const query = `
      query ($search: String) {
        Media(search: $search, type: ANIME, isAdult: false) {
          coverImage {
            extraLarge
            large
            medium
          }
        }
      }
    `;
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables: { search: title } }),
    });
    if (!res.ok) {
      failedLookupCache.add(cacheKey);
      return null;
    }
    const json = await res.json();
    const cover =
      json?.data?.Media?.coverImage?.extraLarge ||
      json?.data?.Media?.coverImage?.large ||
      json?.data?.Media?.coverImage?.medium ||
      null;
    if (cover) {
      resolvedUrlCache.set(cacheKey, cover);
      return cover;
    }
  } catch {
    // Ignore network failures
  }

  failedLookupCache.add(cacheKey);
  return null;
}

export const AnimePoster: React.FC<AnimePosterProps> = ({
  src,
  alt,
  className = '',
  title,
  malId,
  loading = 'lazy',
  onResolvedUrl,
}) => {
  const [imgSrc, setImgSrc] = useState<string>(src || '');
  const [triedFallback, setTriedFallback] = useState(false);
  const [broken, setBroken] = useState(!src);

  useEffect(() => {
    setImgSrc(src || '');
    setTriedFallback(false);
    setBroken(!src);
  }, [src]);

  useEffect(() => {
    if ((!src || broken) && !triedFallback && (title || alt)) {
      let active = true;
      setTriedFallback(true);
      fetchFallbackPoster(title || alt, malId).then((url) => {
        if (!active || !url) return;
        setImgSrc(url);
        setBroken(false);
        onResolvedUrl?.(url);
      });
      return () => {
        active = false;
      };
    }
  }, [src, broken, triedFallback, title, alt, malId, onResolvedUrl]);

  const handleError = () => {
    if (!triedFallback && (title || alt)) {
      setTriedFallback(true);
      setBroken(true);
      fetchFallbackPoster(title || alt, malId).then((url) => {
        if (url) {
          setImgSrc(url);
          setBroken(false);
          onResolvedUrl?.(url);
        }
      });
    } else {
      setBroken(true);
    }
  };

  if (broken || !imgSrc) {
    return (
      <div
        className={`flex items-center justify-center p-3 text-center bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 ${className}`}
      >
        <span className="text-xs font-bold text-slate-300 line-clamp-3 leading-snug">
          {title || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      onError={handleError}
      className={className}
    />
  );
};
