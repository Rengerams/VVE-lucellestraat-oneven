import { assetUrl } from '../utils/assetUrl';

export interface DamagePhotoEntry {
  src: string;
  label: string;
  title: string;
  caption: string;
}

export const DAMAGE_PHOTOS: DamagePhotoEntry[] = [
  {
    src: assetUrl('/assets/aistudio/IMG_0271_3ad549ca.JPG'),
    label: 'IMG_0271 · Plafondgat & CV-ketel',
    title: 'Gapend gat in rietplafond',
    caption:
      'Opengebroken rietplafond en zichtbare balklaag direct boven de CV-ketel — tijdelijk "gerepareerd" met een losse plank en tape.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_0274_991e35ab.JPG'),
    label: 'IMG_0274 · Overzicht CV-ruimte',
    title: 'Overzicht CV-ruimte & plafondgat',
    caption:
      'Totaalbeeld van de CV-kast bij 23-1: opengebroken houten plafond, afgeplakte ketel, losse plank, expansievat en verwijderde aftimmering.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_0281_12e81c02.JPG'),
    label: 'IMG_0281 · Scheur onder kozijn',
    title: 'Close-up muurscheur onder kozijn',
    caption:
      'Diepe horizontale scheur en afgebladderde verflaag direct onder het witte raamkozijn bij Lucellestraat 23-1.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_6829_296e93d1.JPG'),
    label: 'IMG_6829 · Schacht & rode baksteen',
    title: 'Open standleiding-schacht & rode baksteen',
    caption:
      'Oude gietijzeren standleiding, groene schuimflarden, oranje vochtplekken bij het plafond en één losse rode baksteen als “herstelwerk”.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_6834_4deccd60.JPG'),
    label: 'IMG_6834 · Beton & gordijnroede',
    title: 'Kaal beton & oranje strip boven kozijn',
    caption:
      'Gestripte betonstrook met houten klosjes, zichtbare oranje latei en de zwarte gordijnroede boven het kunststof kozijn bij 23-1.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_0284_2938464f.JPG'),
    label: 'IMG_0284 · Overzicht dagkant & kozijn',
    title: 'Gescheurde dagkant & linker kozijnhoek',
    caption:
      'Breder overzicht langs het kunststof kozijn: afgebroken stucrand, zichtbaar metselwerk/mortel en loslatende verf tot aan de linker dagkant.',
  },
  {
    src: assetUrl('/assets/aistudio/IMG_6831_cc59f23c.JPG'),
    label: 'IMG_6831 · Vocht in raamhoek',
    title: 'Vochtsporen & scheur in raamhoek',
    caption:
      'Verkleuring, afgebladderde verf en gescheurd houtwerk in de hoek bij de gordijnrail.',
  },
];
