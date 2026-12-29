import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Layers, Loader2, MapPin, Search } from 'lucide-react';

interface DossierPin {
  id: string;
  label: string;
  roleTag: string;
  note: string;
  pinColor: string;
  borderColor: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  googleMapsURI?: string;
}

interface PresetQuery {
  id: string;
  buttonLabel: string;
  query: string;
  roleTag: string;
  note: string;
  pinColor: string;
  borderColor: string;
  autoLoad?: boolean;
}

const DOSSIER_PRESETS: PresetQuery[] = [
  {
    id: 'lucellestraat-23',
    buttonLabel: 'Lucellestraat 23-1',
    query: 'Lucellestraat 23, 1055 HV Amsterdam, Netherlands',
    roleTag: 'Dossierwoning · 23-1',
    note: 'Betreft o.a. het € 4.906,36 schadedossier, de foto’s van het rietplafond en het Hageman-rapport (2019).',
    pinColor: '#1E3A8A',
    borderColor: '#0F172A',
    autoLoad: true,
  },
  {
    id: 'lucellestraat-1',
    buttonLabel: 'Hekwerk nr. 1',
    query: 'Lucellestraat 1, 1055 HV Amsterdam, Netherlands',
    roleTag: 'Poort & Deurdranger',
    note: 'Souterrain-poort waar na 125 gestolen VanMoof-fietsen (2025) unaniem een deurdranger is besloten.',
    pinColor: '#059669',
    borderColor: '#064E3B',
    autoLoad: true,
  },
  {
    id: 'blauw-wit',
    buttonLabel: 'Clubhuis Blauw Wit (ALV)',
    query: 'Blauw-Wit Amsterdam',
    roleTag: 'ALV-locatie 9 dec 2026',
    note: 'Vergaderlocatie volgens de agenda en notulen van de betwiste ALV van 9 december 2026.',
    pinColor: '#DC2626',
    borderColor: '#7F1D1D',
  },
  {
    id: 'granidastraat-46',
    buttonLabel: 'Granidastraat 46 (Ceder)',
    query: 'Granidastraat 46, Amsterdam, Netherlands',
    roleTag: 'Buren VvE · 2017',
    note: 'Aangrenzende VvE waarmee in 2017 de snoeikosten van de ceder (€ 1.288,65) werden gedeeld.',
    pinColor: '#7C3AED',
    borderColor: '#4C1D95',
  },
];

function isQuotaError(err: unknown): boolean {
  const text = String(
    err instanceof Error ? err.message : typeof err === 'object' && err ? JSON.stringify(err) : err
  );
  return /429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|OverQuotaMapError|QuotaExceededError/i.test(text);
}

interface PinMarkerProps {
  pin: DossierPin;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
}

const PinMarker: React.FC<PinMarkerProps> = ({ pin, isSelected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={pin.location}
        title={pin.displayName}
        onClick={() => onSelect(isSelected ? null : pin.id)}
      >
        <Pin
          background={pin.pinColor}
          borderColor={pin.borderColor}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={280}
          onCloseClick={() => onSelect(null)}
        >
          <div className="space-y-1.5 p-1 text-stone-900">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
              {pin.roleTag}
            </p>
            <h4 className="text-sm font-semibold leading-snug">{pin.displayName}</h4>
            <p className="text-xs text-stone-600">{pin.formattedAddress}</p>
            <p className="text-xs leading-relaxed text-stone-700">{pin.note}</p>
            {pin.googleMapsURI && (
              <a
                href={pin.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-[#1E3A8A] underline underline-offset-2"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapWorkspaceProps {
  onQuotaExceeded: () => void;
}

const MapWorkspace: React.FC<MapWorkspaceProps> = ({ onQuotaExceeded }) => {
  const placesLib = useMapsLibrary('places');
  const map = useMap();

  const [pins, setPins] = useState<DossierPin[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [mapType, setMapType] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [searchText, setSearchText] = useState('');
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inFlightRef = useRef<Record<string, boolean>>({});
  const loadedIdsRef = useRef<Record<string, boolean>>({});
  const onQuotaRef = useRef(onQuotaExceeded);
  onQuotaRef.current = onQuotaExceeded;

  const lookupPlace = useCallback(
    async (preset: PresetQuery, focusOnFind: boolean) => {
      if (!placesLib) return;
      if (inFlightRef.current[preset.id]) return;
      inFlightRef.current[preset.id] = true;
      setLoadingText(`Zoekt “${preset.buttonLabel}”…`);
      setErrorMsg(null);

      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: preset.query,
          fields: ['displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          maxResultCount: 1,
          language: 'nl',
          region: 'NL',
        });

        const found = places?.[0];
        if (!found || !found.location) {
          setErrorMsg(`Geen locatie gevonden voor “${preset.buttonLabel}”.`);
          return;
        }

        const lat = found.location.lat();
        const lng = found.location.lng();
        const newPin: DossierPin = {
          id: preset.id,
          label: preset.buttonLabel,
          roleTag: preset.roleTag,
          note: preset.note,
          pinColor: preset.pinColor,
          borderColor: preset.borderColor,
          displayName: found.displayName || preset.buttonLabel,
          formattedAddress: found.formattedAddress || preset.query,
          location: { lat, lng },
          googleMapsURI: found.googleMapsURI ?? undefined,
        };

        loadedIdsRef.current[preset.id] = true;
        setPins((prev) => {
          const rest = prev.filter((p) => p.id !== newPin.id);
          return [...rest, newPin];
        });

        if (focusOnFind) {
          setSelectedPinId(newPin.id);
          if (map) {
            map.panTo({ lat, lng });
            map.setZoom(18);
          }
        }
      } catch (err) {
        if (isQuotaError(err)) {
          onQuotaRef.current();
          setErrorMsg(
            'De tijdelijke Google Maps-limiet is bereikt. Probeer het later opnieuw of bekijk het dossier.'
          );
        } else {
          setErrorMsg('Kan locatiegegevens nu niet ophalen. Controleer uw verbinding.');
        }
      } finally {
        inFlightRef.current[preset.id] = false;
        setLoadingText(null);
      }
    },
    [map, placesLib]
  );

  // Auto-load the 2 core VvE Lucellestraat pins once Places library is ready
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;
    const autoPresets = DOSSIER_PRESETS.filter((p) => p.autoLoad);

    const run = async () => {
      for (const preset of autoPresets) {
        if (cancelled || loadedIdsRef.current[preset.id]) continue;
        await lookupPlace(preset, preset.id === 'lucellestraat-23');
      }
    };
    void run();

    return () => {
      cancelled = true;
    };
  }, [lookupPlace, placesLib]);

  // Fit bounds when both initial pins exist
  const initialCenter = pins.find((p) => p.id === 'lucellestraat-23')?.location ?? pins[0]?.location;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    void lookupPlace(
      {
        id: `custom-${q.toLowerCase().replace(/\s+/g, '-')}`,
        buttonLabel: q,
        query: q,
        roleTag: 'Zoekresultaat',
        note: 'Opgezocht via Google Maps Platform Places API (New).',
        pinColor: '#D97706',
        borderColor: '#78350F',
      },
      true
    );
  };

  return (
    <div className="space-y-4">
      {/* Controls & Search Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {DOSSIER_PRESETS.map((preset) => {
              const existing = pins.find((p) => p.id === preset.id);
              const isSelected = selectedPinId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    if (existing) {
                      setSelectedPinId(existing.id);
                      if (map) {
                        map.panTo(existing.location);
                        map.setZoom(18);
                      }
                    } else {
                      void lookupPlace(preset, true);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                      : existing
                      ? 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
                      : 'border-dashed border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{preset.buttonLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMapType((m) => (m === 'hybrid' ? 'roadmap' : 'hybrid'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 whitespace-nowrap hover:bg-stone-50"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{mapType === 'hybrid' ? 'Straatkaart' : 'Satelliet'}</span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Zoek een adres of plek in Amsterdam (bijv. Wiltzanghlaan 10)…"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!searchText.trim() || !!loadingText}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-[#172D6E] disabled:opacity-50"
          >
            {loadingText ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Zoeken…</span>
              </>
            ) : (
              <span>Zoek op kaart</span>
            )}
          </button>
        </form>

        {errorMsg && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Interactive Google Map Container (explicit height prevents 0x0 collapse) */}
      <div className="overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
        {initialCenter ? (
          <div className="h-[520px] w-full">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={initialCenter}
              defaultZoom={18}
              mapTypeId={mapType}
              gestureHandling="greedy"
              streetViewControl={true}
              fullscreenControl={true}
            >
              {pins.map((pin) => (
                <PinMarker
                  key={pin.id}
                  pin={pin}
                  isSelected={selectedPinId === pin.id}
                  onSelect={setSelectedPinId}
                />
              ))}
            </GoogleMap>
          </div>
        ) : (
          <div className="flex h-[520px] w-full flex-col items-center justify-center gap-2 p-6 text-center text-stone-600">
            {errorMsg ? (
              <p className="max-w-md text-sm">{errorMsg}</p>
            ) : (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-[#1E3A8A]" aria-hidden="true" />
                <p className="text-sm font-medium">
                  Locatie van Lucellestraat 1–35 ophalen via Google Maps…
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Found Locations List */}
      {pins.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {pins.map((pin) => (
            <div
              key={pin.id}
              className={`rounded-lg border p-4 transition-colors ${
                selectedPinId === pin.id
                  ? 'border-[#1E3A8A] bg-blue-50/40'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase text-stone-500">
                    {pin.roleTag}
                  </p>
                  <h4 className="mt-0.5 text-sm font-semibold text-stone-900">
                    {pin.displayName}
                  </h4>
                  <p className="text-xs text-stone-600">{pin.formattedAddress}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPinId(pin.id);
                    if (map) {
                      map.panTo(pin.location);
                      map.setZoom(18);
                    }
                  }}
                  className="rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 whitespace-nowrap hover:bg-stone-50"
                >
                  Toon pin
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-700">{pin.note}</p>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-stone-500">
        Alle adressen en coördinaten worden live opgehaald via de Google Maps Platform Places API
        (New). Klik op het gele poppetje op de kaart voor Street View.
      </p>
    </div>
  );
};

interface LucellestraatMapProps {
  onQuotaExceeded: () => void;
}

export const LucellestraatMap: React.FC<LucellestraatMapProps> = ({ onQuotaExceeded }) => {
  const rawApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  const apiKey =
    rawApiKey && !/^(MY_|YOUR_)/i.test(rawApiKey) ? rawApiKey : undefined;

  if (!apiKey) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        Google Maps is nog niet geactiveerd voor deze omgeving. Zodra de kaartsleutel actief is,
        verschijnt hier de interactieve satelliet- en straatkaart van VvE Lucellestraat 1–35.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-[var(--font-display)] text-2xl font-medium text-stone-900">
          Omgevingskaart VvE Lucellestraat 1–35
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Interactieve satelliet- en straatkaart van het complex, het hekwerk bij nr. 1, de
          ALV-locatie en omliggende dossierplekken in Amsterdam.
        </p>
      </div>

      <APIProvider apiKey={apiKey} libraries={['places', 'marker']} language="nl" region="NL">
        <MapWorkspace onQuotaExceeded={onQuotaExceeded} />
      </APIProvider>
    </div>
  );
};
