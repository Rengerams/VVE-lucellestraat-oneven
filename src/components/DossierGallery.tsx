import React from 'react';
import { DAMAGE_PHOTOS, type DamagePhotoEntry } from '../data/damagePhotos';
import { assetUrl } from '../utils/assetUrl';

interface DossierGalleryProps {
  variant: 'detailed' | 'compact';
  onSelectPhoto: (photo: { src: string; title: string; caption?: string }) => void;
  lang?: 'en' | 'nl';
}

export const DossierGallery: React.FC<DossierGalleryProps> = ({
  variant,
  onSelectPhoto,
  lang = 'en',
}) => {
  const isCompact = variant === 'compact';
  const en = lang === 'en';

  return (
    <div
      className={
        isCompact
          ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
          : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
      }
    >
      {DAMAGE_PHOTOS.map((photo: DamagePhotoEntry) => (
        <figure
          key={photo.src}
          className={
            isCompact
              ? 'overflow-hidden rounded border border-stone-200'
              : 'overflow-hidden rounded-lg border border-stone-200 bg-white'
          }
        >
          <button
            type="button"
            onClick={() =>
              onSelectPhoto({
                src: photo.src,
                title: isCompact ? photo.label : photo.title,
                caption: photo.caption,
              })
            }
            className="group relative block w-full cursor-zoom-in overflow-hidden bg-stone-900 text-left"
            aria-label={`${en ? 'Enlarge photo' : 'Vergroot foto'}: ${photo.title}`}
          >
            <img
              src={assetUrl(photo.src)}
              alt={isCompact ? photo.label : photo.title}
              loading="lazy"
              decoding="async"
              className={`${
                isCompact ? 'h-48' : 'h-56'
              } w-full object-cover transition-transform duration-200 group-hover:scale-105`}
            />
            <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
              {en ? 'Enlarge' : 'Vergroot'}
            </span>
          </button>
          {isCompact ? (
            <figcaption className="bg-stone-50 px-3 py-1.5 font-mono text-[11px] text-stone-600">
              {photo.label}
            </figcaption>
          ) : (
            <figcaption className="space-y-1 p-4">
              <h4 className="text-sm font-semibold text-stone-900">{photo.title}</h4>
              <p className="text-xs leading-relaxed text-stone-600">{photo.caption}</p>
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
};
