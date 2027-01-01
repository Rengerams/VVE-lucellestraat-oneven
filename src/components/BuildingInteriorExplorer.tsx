import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Armchair,
  ArrowDownToLine,
  BatteryCharging,
  BellRing,
  Bike,
  BrickWall,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Fan,
  FileText,
  Flame,
  Flashlight,
  Frame,
  Gauge,
  KeyRound,
  Lightbulb,
  Navigation,
  Package,
  Printer,
  Wrench,
  X,
} from 'lucide-react';
import {
  BUILDING_ROOMS,
  BuildingEntranceId,
  ENTRANCE_BY_ID,
  InteriorUnitId,
  LUCELLESTRAAT_PORTIEKEN,
  PortiekId,
  RoomHotspot,
  BuildingRoom,
  getHouseUnits,
  getIntercomReply,
  getPortiekForEntrance,
  getUnitClueIds,
  isPortiekId,
} from '../game/buildingInteriors';
import { DAMAGE_PHOTOS } from '../data/damagePhotos';
import { gameAudio } from '../game/audio';
import { House231Interior } from './House231Interior';

interface BuildingInteriorExplorerProps {
  initialEntranceId: BuildingEntranceId;
  capturedHouse231Photos: number[];
  inspectedClueIds: string[];
  onCaptureHouse231Photo: (photoIndex: number, allCaptured: boolean) => void;
  onInspectClue: (
    clueId: string,
    points: number,
    unitId: Exclude<InteriorUnitId, 'house-23-1'>,
    unitCompleted: boolean
  ) => void;
  onClose: () => void;
}

function renderHotspotIcon(icon: RoomHotspot['icon']) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (icon) {
    case 'lamp':
      return <Lightbulb className={cls} aria-hidden="true" />;
    case 'bike':
      return <Bike className={cls} aria-hidden="true" />;
    case 'pipe':
      return <Wrench className={cls} aria-hidden="true" />;
    case 'valve':
      return <Gauge className={cls} aria-hidden="true" />;
    case 'box':
      return <Package className={cls} aria-hidden="true" />;
    case 'brick':
      return <BrickWall className={cls} aria-hidden="true" />;
    case 'fan':
      return <Fan className={cls} aria-hidden="true" />;
    case 'battery':
      return <BatteryCharging className={cls} aria-hidden="true" />;
    case 'boiler':
      return <Flame className={cls} aria-hidden="true" />;
    case 'art':
      return <Frame className={cls} aria-hidden="true" />;
    case 'chair':
      return <Armchair className={cls} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={cls} aria-hidden="true" />;
    case 'printer':
      return <Printer className={cls} aria-hidden="true" />;
    case 'key':
      return <KeyRound className={cls} aria-hidden="true" />;
    default:
      return <FileText className={cls} aria-hidden="true" />;
  }
}

function playHotspotSound(sound?: RoomHotspot['sound']) {
  switch (sound) {
    case 'switch':
      gameAudio.playTick(680);
      window.setTimeout(() => gameAudio.playTick(520), 60);
      break;
    case 'drip':
      gameAudio.playTick(920);
      window.setTimeout(() => gameAudio.playTick(610), 120);
      break;
    case 'bell':
      gameAudio.playTick(1180);
      window.setTimeout(() => gameAudio.playTick(1420), 75);
      break;
    case 'stamp':
      gameAudio.playRubberStamp();
      break;
    case 'paper':
      gameAudio.playTick(360);
      break;
    default:
      gameAudio.playWackyPop(true);
      break;
  }
}

/** Crisp perspective 2.5D room illustration tailored per souterrain/apartment theme */
const RoomBackdropSvg: React.FC<{ theme: BuildingRoom['theme']; lightOn: boolean }> = ({
  theme,
  lightOn,
}) => {
  if (theme === 'berging') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="bgWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="bgFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18202c" />
            <stop offset="100%" stopColor="#090d14" />
          </linearGradient>
        </defs>
        <rect width="800" height="420" fill="url(#bgWall)" />
        <polygon points="0,0 140,85 660,85 800,0" fill="#111827" />
        <polygon points="0,0 140,85 140,300 0,420" fill="#172131" />
        <polygon points="800,0 660,85 660,300 800,420" fill="#141d2b" />
        <polygon points="140,300 660,300 800,420 0,420" fill="url(#bgFloor)" />
        <g stroke="#293548" strokeWidth="1.5" opacity="0.65">
          <line x1="140" y1="85" x2="660" y2="85" />
          <line x1="140" y1="300" x2="660" y2="300" />
          <line x1="140" y1="150" x2="660" y2="150" />
          <line x1="140" y1="220" x2="660" y2="220" />
        </g>
        {[175, 290, 405, 520].map((dx, i) => (
          <g key={dx}>
            <rect x={dx} y="120" width="90" height="180" rx="2" fill="#334155" stroke="#0f172a" strokeWidth="4" />
            <rect x={dx + 10} y="135" width="70" height="22" fill="#0f172a" opacity="0.7" />
            <text x={dx + 45} y="198" textAnchor="middle" fill="#cbd5e1" fontSize="14" fontWeight="700" fontFamily="monospace">
              #{11 + i}
            </text>
            <circle cx={dx + 74} cy="222" r="4" fill="#94a3b8" />
          </g>
        ))}
        <line x1="416" y1="0" x2="416" y2="82" stroke="#475569" strokeWidth="3" />
        <rect x="406" y="78" width="20" height="12" rx="2" fill="#334155" />
        {lightOn && (
          <>
            <polygon points="416,96 170,420 662,420" fill="#fbbf24" opacity="0.06" />
            <circle cx="416" cy="96" r="88" fill="#fbbf24" opacity="0.12" />
            <circle cx="416" cy="96" r="42" fill="#fde68a" opacity="0.22" />
          </>
        )}
        <circle cx="416" cy="96" r="11" fill={lightOn ? '#fde68a' : '#64748b'} />
        <g stroke="#0f172a" strokeWidth="4" fill="none">
          {[140, 178, 215].map((bx, i) => (
            <g key={bx} transform={`translate(${bx - 30}, ${265 + i * 10}) rotate(${-14 + i * 11})`}>
              <circle cx="0" cy="40" r="24" stroke="#64748b" strokeWidth="4" />
              <circle cx="70" cy="40" r="24" stroke="#64748b" strokeWidth="4" />
              <path d="M0,40 L26,12 L68,12 L70,40 M26,12 L34,40 L70,40" stroke={i === 1 ? '#1e293b' : '#475569'} strokeWidth="5" />
            </g>
          ))}
        </g>
        <g>
          <rect x="560" y="255" width="76" height="58" fill="#92400e" stroke="#451a03" strokeWidth="2.5" />
          <rect x="615" y="275" width="84" height="68" fill="#b45309" stroke="#451a03" strokeWidth="2.5" />
          <rect x="585" y="210" width="60" height="48" fill="#a16207" stroke="#451a03" strokeWidth="2.5" />
          <line x1="615" y1="295" x2="699" y2="295" stroke="#fcd34d" strokeWidth="3" opacity="0.6" />
        </g>
        <ellipse cx="420" cy="348" rx="95" ry="18" fill="#0ea5e9" opacity={lightOn ? 0.24 : 0.14} />
        <rect x="440" y="138" width="46" height="18" rx="3" fill="#064e3b" opacity="0.85" />
        <text x="463" y="151" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontFamily="monospace" fontWeight="700">
          0W
        </text>
      </svg>
    );
  }
  if (theme === 'meterkast') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="420" fill="#131c28" />
        <polygon points="0,0 120,70 680,70 800,0" fill="#0d131c" />
        <polygon points="0,305 800,305 800,420 0,420" fill="#0b1018" />
        {lightOn && <polygon points="405,20 150,420 660,420" fill="#fde68a" opacity="0.05" />}
        <rect x="330" y="105" width="150" height="165" rx="6" fill="#334155" stroke="#1e293b" strokeWidth="5" />
        <rect x="346" y="126" width="118" height="60" rx="3" fill="#0f172a" />
        <text x="405" y="153" textAnchor="middle" fill="#10b981" fontSize="14" fontFamily="monospace" fontWeight="700">0.00 kWh</text>
        <text x="405" y="175" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="monospace">BUDGET: € 0</text>
        {[355, 378, 401, 424, 447].map((sx) => (
          <rect key={sx} x={sx} y="205" width="14" height="32" rx="2" fill="#64748b" />
        ))}
        <rect x="215" y="0" width="42" height="315" fill="#475569" stroke="#1e293b" strokeWidth="3" />
        <rect x="206" y="135" width="60" height="18" rx="4" fill="#64748b" />
        <rect x="206" y="235" width="60" height="18" rx="4" fill="#64748b" />
        <polygon points="205,305 268,305 258,365 215,365" fill="#0284c7" stroke="#0c4a6e" strokeWidth="3" />
        <ellipse cx="236" cy="312" rx="26" ry="5" fill="#38bdf8" opacity="0.65" />
        <circle cx="236" cy="272" r="4" fill="#38bdf8">
          <animate attributeName="cy" values="254;308" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0.2" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle cx="450" cy="268" r="22" fill="none" stroke="#dc2626" strokeWidth="7" />
        <line x1="428" y1="268" x2="472" y2="268" stroke="#dc2626" strokeWidth="4" />
        <line x1="450" y1="246" x2="450" y2="290" stroke="#dc2626" strokeWidth="4" />
        <rect x="545" y="140" width="150" height="14" fill="#78350f" />
        <rect x="556" y="88" width="44" height="52" fill="#991b1b" />
        <rect x="606" y="92" width="76" height="48" fill="#b45309" />
        <text x="644" y="121" textAnchor="middle" fill="#fef3c7" fontSize="11" fontFamily="monospace" fontWeight="700">E&amp;E ‘20</text>
      </svg>
    );
  }
  if (theme === 'kruipruimte') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="420" fill="#121417" />
        {[0, 48, 96].map((by) => (
          <rect key={by} x="0" y={by} width="800" height="22" fill="#292524" opacity={0.85 - by * 0.004} />
        ))}
        <polygon points="0,285 260,260 540,270 800,295 800,420 0,420" fill="#1c1917" />
        <ellipse cx="340" cy="340" rx="180" ry="30" fill="#0ea5e9" opacity={lightOn ? 0.22 : 0.14}>
          <animate attributeName="rx" values="172;186;172" dur="4.2s" repeatCount="indefinite" />
        </ellipse>
        <rect x="290" y="110" width="90" height="42" fill="#991b1b" stroke="#450a0a" strokeWidth="3" />
        <rect x="386" y="116" width="44" height="28" fill="#166534" opacity="0.7" />
        <rect x="130" y="110" width="56" height="190" fill="#44403c" />
        <rect x="615" y="110" width="56" height="190" fill="#44403c" />
        <rect x="520" y="286" width="90" height="58" rx="4" transform="rotate(-12 565 315)" fill="#d6d3d1" stroke="#78716c" strokeWidth="3" />
        <rect x="545" y="280" width="38" height="12" rx="2" transform="rotate(-12 565 315)" fill="#57534e" />
      </svg>
    );
  }
  if (theme === 'scandi131') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="420" fill="#0c2638" />
        <polygon points="0,300 800,300 800,420 0,420" fill="#1e3a4f" />
        <g stroke="#38bdf8" strokeWidth="1" opacity="0.22">
          {[60, 120, 180, 240].map((y) => (
            <line key={y} x1="0" y1={y} x2="800" y2={y} />
          ))}
          {[100, 200, 300, 400, 500, 600, 700].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="300" />
          ))}
        </g>
        <circle cx="272" cy="142" r="56" fill="#cbd5e1" stroke="#64748b" strokeWidth="6" />
        <circle cx="272" cy="142" r="40" fill="#0f172a" />
        <g stroke="#38bdf8" strokeWidth="6" strokeLinecap="round">
          <line x1="272" y1="108" x2="272" y2="176" />
          <line x1="238" y1="142" x2="306" y2="142" />
        </g>
        <rect x="468" y="128" width="160" height="122" rx="4" fill="#1d4ed8" stroke="#f8fafc" strokeWidth="6" />
        <g stroke="#bfdbfe" strokeWidth="1.5" opacity="0.7">
          <rect x="492" y="150" width="112" height="78" fill="none" />
          <line x1="492" y1="188" x2="604" y2="188" />
          <line x1="548" y1="150" x2="548" y2="228" />
        </g>
        <rect x="290" y="290" width="230" height="18" rx="4" fill="#b45309" />
        <rect x="315" y="308" width="14" height="80" fill="#78350f" />
        <rect x="480" y="308" width="14" height="80" fill="#78350f" />
      </svg>
    );
  }
  if (theme === 'battery3h') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="420" fill="#1d1233" />
        <polygon points="0,305 800,305 800,420 0,420" fill="#2e1a4a" />
        <rect x="320" y="58" width="200" height="165" rx="4" fill="#312e81" stroke="#f1f5f9" strokeWidth="9" />
        <line x1="420" y1="58" x2="420" y2="223" stroke="#f1f5f9" strokeWidth="6" />
        <line x1="320" y1="142" x2="520" y2="142" stroke="#f1f5f9" strokeWidth="5" />
        <g stroke="#e9d5ff" strokeWidth="5" fill="none">
          <circle cx="235" cy="285" r="34" />
          <path d="M235,285 L278,225 L322,225 L302,285 M278,225 L268,200 M322,225 L335,195" />
          <line x1="205" y1="325" x2="335" y2="325" stroke="#a855f7" strokeWidth="7" />
        </g>
        <path d="M235,285 Q380,335 560,185" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray="8 5" />
        <circle cx="560" cy="182" r="24" fill="#fde047" opacity="0.25" />
        <circle cx="560" cy="182" r="11" fill="#fde047" />
        <ellipse cx="430" cy="355" rx="220" ry="30" fill="#7e22ce" opacity="0.45" />
      </svg>
    );
  }
  if (theme === 'lucky311') {
    return (
      <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <rect width="800" height="420" fill="#0d291b" />
        <polygon points="0,300 800,300 800,420 0,420" fill="#143823" />
        <g transform="translate(268, 165) rotate(180)">
          <rect x="-56" y="-82" width="112" height="164" rx="10" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="4" />
          <circle cx="0" cy="40" r="16" fill="#22c55e" />
          <rect x="-36" y="-56" width="72" height="32" rx="4" fill="#1e293b" />
        </g>
        <text x="268" y="64" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="700" fontFamily="monospace">
          ★ ACHTERAF AKKOORD ★
        </text>
        <rect x="435" y="96" width="150" height="190" fill="#ffffff" stroke="#b45309" strokeWidth="14" />
        <text x="510" y="310" textAnchor="middle" fill="#bbf7d0" fontSize="11" fontFamily="monospace">
          Notulen Blz. 4 — € 75.000
        </text>
        <rect x="615" y="218" width="52" height="72" rx="10" fill="#fef08a" opacity="0.5" stroke="#ca8a04" strokeWidth="3" />
        <rect x="622" y="206" width="38" height="14" rx="3" fill="#78350f" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <rect width="800" height="420" fill="#261018" />
      <polygon points="0,300 800,300 800,420 0,420" fill="#1b0b12" />
      <rect x="485" y="70" width="140" height="135" rx="6" fill="#fff1f2" stroke="#9f1239" strokeWidth="5" />
      <rect x="485" y="70" width="140" height="34" fill="#be123c" />
      <text x="555" y="93" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">JAN 2027</text>
      <text x="555" y="152" textAnchor="middle" fill="#1e293b" fontSize="32" fontWeight="800">11</text>
      <line x1="505" y1="118" x2="605" y2="188" stroke="#dc2626" strokeWidth="6" />
      <line x1="605" y1="118" x2="505" y2="188" stroke="#dc2626" strokeWidth="6" />
      <g transform="translate(220, 200)">
        <rect x="-42" y="-32" width="84" height="110" rx="18" fill="#1f2937" stroke="#475569" strokeWidth="4" />
        <rect x="-50" y="72" width="100" height="22" rx="8" fill="#334155" />
        <line x1="0" y1="94" x2="0" y2="132" stroke="#64748b" strokeWidth="8" />
        <line x1="-38" y1="132" x2="38" y2="132" stroke="#64748b" strokeWidth="6" />
      </g>
      <g transform="translate(285, 225)">
        <rect x="120" y="-12" width="115" height="62" rx="6" fill="#e2e8f0" stroke="#475569" strokeWidth="3" />
        <rect x="142" y="-44" width="70" height="36" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <rect x="146" y="42" width="64" height="28" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <text x="178" y="60" textAnchor="middle" fill="#b91c1c" fontSize="11" fontFamily="monospace" fontWeight="700">Ctrl+V!</text>
      </g>
    </svg>
  );
};

export const BuildingInteriorExplorer: React.FC<BuildingInteriorExplorerProps> = ({
  initialEntranceId,
  capturedHouse231Photos,
  inspectedClueIds,
  onCaptureHouse231Photo,
  onInspectClue,
  onClose,
}) => {
  const [activeId, setActiveId] = useState<BuildingEntranceId>(initialEntranceId);
  const [roomIdx, setRoomIdx] = useState(0);
  const [selectedSpot, setSelectedSpot] = useState<RoomHotspot | null>(null);
  const [cellarLightOn, setCellarLightOn] = useState(false);
  const [intercomMessage, setIntercomMessage] = useState<string | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  const inspectedSet = new Set(inspectedClueIds);
  const onPortiek = isPortiekId(activeId);
  const currentPortiek = getPortiekForEntrance(activeId);
  const currentUnit = onPortiek ? null : ENTRANCE_BY_ID[activeId];
  const isCustomUnit = !onPortiek && activeId !== 'house-23-1';
  const rooms = isCustomUnit ? BUILDING_ROOMS[activeId] : [];
  const room = rooms[roomIdx] ?? rooms[0];

  const accentHex = onPortiek ? currentPortiek.accentHex : currentUnit!.accentHex;
  const [feedback, setFeedback] = useState<string>(
    onPortiek ? currentPortiek.note : currentUnit!.quote
  );

  const goTo = useCallback((nextId: BuildingEntranceId) => {
    setActiveId(nextId);
    setRoomIdx(0);
    setSelectedSpot(null);
    setIntercomMessage(null);
    if (isPortiekId(nextId)) {
      setFeedback(getPortiekForEntrance(nextId).note);
    } else {
      setFeedback(ENTRANCE_BY_ID[nextId].quote);
    }
    gameAudio.playTick(440);
  }, []);

  const ringDoorbell = useCallback(
    (address: string) => {
      const targetUnit = currentPortiek.featuredUnits[address];
      gameAudio.playTick(980);
      window.setTimeout(() => gameAudio.playTick(740), 90);
      if (targetUnit) {
        goTo(targetUnit);
        return;
      }
      const reply = getIntercomReply(address, currentPortiek);
      setIntercomMessage(`${address} — ${reply}`);
      setFeedback(reply);
    },
    [currentPortiek, goTo]
  );

  const cycleRoom = useCallback(
    (delta: number) => {
      if (!isCustomUnit || rooms.length === 0) return;
      setSelectedSpot(null);
      setRoomIdx((prev) => (prev + delta + rooms.length) % rooms.length);
      gameAudio.playTick(520);
    },
    [isCustomUnit, rooms.length]
  );

  const inspectHotspot = useCallback(
    (spot: RoomHotspot) => {
      if (!isCustomUnit) return;
      playHotspotSound(spot.sound);
      setSelectedSpot(spot);
      const already = inspectedSet.has(spot.id);
      const unitClues = getUnitClueIds(activeId);
      const willCount = unitClues.filter((id) => inspectedSet.has(id) || id === spot.id).length;
      const unitCompleted = !already && willCount >= unitClues.length;
      setFeedback(
        unitCompleted
          ? `${ENTRANCE_BY_ID[activeId].title} volledig verkend! (+${spot.points + 80} bonuspunten)`
          : spot.sarcasm
      );
      if (!already) {
        onInspectClue(spot.id, spot.points, activeId, unitCompleted);
      }
    },
    [activeId, inspectedSet, isCustomUnit, onInspectClue]
  );

  const unitClueIds = isCustomUnit ? getUnitClueIds(activeId) : [];
  const unitDoneCount = unitClueIds.filter((id) => inspectedSet.has(id)).length;
  const unitProgressPct = unitClueIds.length > 0 ? Math.round((unitDoneCount / unitClueIds.length) * 100) : 0;
  const nextUninspectedRoomIdx = isCustomUnit
    ? rooms.findIndex((r, idx) => idx !== roomIdx && r.hotspots.some((h) => !inspectedSet.has(h.id)))
    : -1;

  const jumpToNextClue = useCallback(() => {
    if (!isCustomUnit) return;
    if (nextUninspectedRoomIdx >= 0) {
      setSelectedSpot(null);
      setRoomIdx(nextUninspectedRoomIdx);
      gameAudio.playTick(620);
      setFeedback(`Door naar ${rooms[nextUninspectedRoomIdx].name} — hier ligt nog een aanwijzing.`);
      return;
    }
    const localSpot = room?.hotspots.find((h) => !inspectedSet.has(h.id));
    if (localSpot) {
      inspectHotspot(localSpot);
    }
  }, [inspectHotspot, inspectedSet, isCustomUnit, nextUninspectedRoomIdx, room?.hotspots, rooms]);

  useEffect(() => {
    if (!onPortiek && activeId === 'house-23-1') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (selectedSpot) setSelectedSpot(null);
        else if (!onPortiek) goTo(currentPortiek.id);
        else onClose();
      } else if (e.code === 'KeyL' && room?.darkByDefault) {
        setCellarLightOn((prev) => !prev);
        gameAudio.playTick(680);
      } else if (e.code === 'KeyN' && isCustomUnit) {
        jumpToNextClue();
      } else if (isCustomUnit && /^[1-9]$/.test(e.key)) {
        const target = Number(e.key) - 1;
        if (target >= 0 && target < rooms.length) {
          setSelectedSpot(null);
          setRoomIdx(target);
          gameAudio.playTick(480 + target * 70);
        }
      } else if (isCustomUnit && !selectedSpot && (e.code === 'ArrowRight' || e.code === 'KeyD')) {
        cycleRoom(1);
      } else if (isCustomUnit && !selectedSpot && (e.code === 'ArrowLeft' || e.code === 'KeyA')) {
        cycleRoom(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeId, currentPortiek.id, cycleRoom, goTo, isCustomUnit, jumpToNextClue, onClose, onPortiek, room?.darkByDefault, rooms.length, selectedSpot]);

  const handleStageMove = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    setPointer({ x, y });
  }, []);

  const renderPortiekColumn = (houseNum: number) => {
    const units = getHouseUnits(houseNum);
    return (
      <div className="rounded-xl border border-white/15 bg-black/35 p-3.5">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Huisnummer
            </p>
            <h3 className="font-[var(--font-display)] text-lg font-bold text-white">
              Lucellestraat {houseNum}
            </h3>
          </div>
          <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-300">
            {houseNum}HS – {houseNum}-3
          </span>
        </div>
        <div className="space-y-2">
          {units.map((addr) => {
            const targetUnit = currentPortiek.featuredUnits[addr];
            const isFeatured = Boolean(targetUnit);
            let badgeText = 'Aanbellen';
            let badgeDone = false;
            if (targetUnit === 'house-23-1') {
              badgeText = `Binnen (${capturedHouse231Photos.length}/${DAMAGE_PHOTOS.length})`;
              badgeDone = capturedHouse231Photos.length >= DAMAGE_PHOTOS.length;
            } else if (targetUnit) {
              const clues = getUnitClueIds(targetUnit);
              const done = clues.filter((c) => inspectedSet.has(c)).length;
              badgeText = `Binnen (${done}/${clues.length})`;
              badgeDone = done >= clues.length;
            }
            const unitCfg = targetUnit ? ENTRANCE_BY_ID[targetUnit] : null;
            return (
              <button
                key={addr}
                type="button"
                onClick={() => ringDoorbell(addr)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition ${
                  isFeatured
                    ? 'bg-white/10 hover:bg-white/18'
                    : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                }`}
                style={isFeatured && unitCfg ? { borderColor: `${unitCfg.accentHex}99` } : undefined}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-7 w-12 items-center justify-center rounded font-mono text-xs font-bold"
                    style={{
                      backgroundColor: unitCfg ? `${unitCfg.accentHex}30` : 'rgba(255,255,255,0.08)',
                      color: unitCfg ? unitCfg.accentHex : '#e2e8f0',
                    }}
                  >
                    {addr}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      {unitCfg ? unitCfg.title : `Woning ${addr}`}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      {unitCfg
                        ? unitCfg.subtitle
                        : addr.endsWith('HS')
                        ? 'Begane grond / souterrain'
                        : `${addr.split('-')[1]}e verdieping`}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold ${
                    badgeDone
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : isFeatured
                      ? 'bg-white/15 text-white'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  {isFeatured ? (
                    <DoorOpen className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <BellRing className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{badgeText}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Lucellestraat 1–35 — Portiek ${currentPortiek.number} (${currentPortiek.label})`}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/92 safe-p-2 backdrop-blur-sm sm:safe-p-4"
    >
      <div
        className="flex max-h-[95dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-2 bg-[#0e131b] text-white shadow-2xl"
        style={{ borderColor: `${accentHex}99` }}
      >
        {/* Top 9-Portieken + Kelder (-1) Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#121824] px-3 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => goTo('souterrain')}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                activeId === 'souterrain'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-emerald-400/35 bg-emerald-950/45 text-emerald-200/90 hover:bg-emerald-900/60'
              }`}
            >
              <ArrowDownToLine className="h-3 w-3" aria-hidden="true" />
              <span>Kelder (-1)</span>
            </button>
            <span className="h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />
            {LUCELLESTRAAT_PORTIEKEN.map((p) => {
              const selected = p.id === currentPortiek.id && activeId !== 'souterrain';
              const hasFeatured = Object.keys(p.featuredUnits).length > 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goTo(p.id as PortiekId)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                    selected
                      ? 'bg-white/15 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                  style={selected ? { borderColor: p.accentHex } : undefined}
                >
                  {hasFeatured && (
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: p.accentHex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{p.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!onPortiek && (
              <button
                type="button"
                onClick={() => goTo(currentPortiek.id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15"
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bellenbord {currentPortiek.label}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/15"
            >
              <DoorOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Straat [Esc]</span>
            </button>
          </div>
        </div>

        {/* View 1: Portiek Bellenbord (2 House Numbers × 4 Floors = 8 Units) */}
        {onPortiek ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151b26] px-4 py-3">
              <div>
                <p
                  className="font-mono text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: currentPortiek.accentHex }}
                >
                  Lucellestraat 1–35 · 9 Portieken · 72 Woningen
                </p>
                <h2 className="font-[var(--font-display)] text-base font-bold leading-tight sm:text-lg">
                  Portiek {currentPortiek.number}: huisnummers {currentPortiek.label}{' '}
                  <span className="text-sm font-normal text-slate-300">
                    ({currentPortiek.leftHouse}HS–{currentPortiek.leftHouse}-3 &amp;{' '}
                    {currentPortiek.rightHouse}HS–{currentPortiek.rightHouse}-3)
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => goTo('souterrain')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trap naar Kelder &amp; Souterrain (-1)</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-gradient-to-br from-[#101722] via-[#0c1118] to-black p-4">
              <div className="grid gap-3.5 md:grid-cols-2">
                {renderPortiekColumn(currentPortiek.leftHouse)}
                {renderPortiekColumn(currentPortiek.rightHouse)}
              </div>

              <AnimatePresence>
                {intercomMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-sky-400/45 bg-sky-950/55 px-3.5 py-2.5 text-xs text-sky-100"
                  >
                    <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                    <p className="leading-relaxed">{intercomMessage}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121722] px-4 py-2.5">
              <p className="text-xs leading-relaxed text-slate-200">{currentPortiek.note}</p>
              <span className="font-mono text-[10px] text-slate-400">
                Portiek {currentPortiek.number}/9
              </span>
            </div>
          </>
        ) : activeId === 'house-23-1' ? (
          <House231Interior
            embedded
            capturedIndices={capturedHouse231Photos}
            onCapturePhoto={onCaptureHouse231Photo}
            onClose={() => goTo('portiek-21-23')}
          />
        ) : (
          <>
            {/* Unit Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b1019]/92 px-4 py-2.5">
              <div>
                <p
                  className="font-mono text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: currentUnit!.accentHex }}
                >
                  {currentUnit!.addressLabel} · {currentUnit!.residentName}
                </p>
                <h2 className="font-[var(--font-display)] text-base font-bold leading-tight sm:text-lg">
                  {currentUnit!.title} —{' '}
                  <span className="font-normal text-slate-300">{room.name}</span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {unitDoneCount < unitClueIds.length && (
                  <button
                    type="button"
                    onClick={jumpToNextClue}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/14 bg-white/8 px-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15"
                  >
                    <Navigation className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    <span>{nextUninspectedRoomIdx >= 0 ? 'Volgende ruimte [N]' : 'Aanwijzing [N]'}</span>
                  </button>
                )}
                {room.darkByDefault && (
                  <button
                    type="button"
                    onClick={() => {
                      setCellarLightOn((prev) => !prev);
                      gameAudio.playTick(680);
                    }}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                      cellarLightOn
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    }`}
                  >
                    {cellarLightOn ? (
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Flashlight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{cellarLightOn ? 'Lamp aan (0W) [L]' : 'Zaklamp-modus [L]'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Room Tabs */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#0d131d] px-3 py-2">
              <div className="flex gap-1.5">
                {rooms.map((r, i) => {
                  const doneCount = r.hotspots.filter((h) => inspectedSet.has(h.id)).length;
                  const active = i === roomIdx;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setRoomIdx(i);
                        setSelectedSpot(null);
                        gameAudio.playTick(480 + i * 70);
                      }}
                      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
                        active
                          ? 'border-white/35 bg-white/14 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-mono text-[10px] text-slate-400">[{i + 1}]</span>
                      <span>{r.name}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          doneCount === r.hotspots.length
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {doneCount}/{r.hotspots.length}
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="hidden shrink-0 font-mono text-[10px] text-slate-400 md:inline">
                {unitDoneCount}/{unitClueIds.length} sporen
              </span>
            </div>

            {/* Slim unit progress bar */}
            <div className="h-1 w-full bg-white/8">
              <div
                className={`h-full transition-all duration-300 ${
                  unitDoneCount >= unitClueIds.length ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
                style={{ width: `${unitProgressPct}%` }}
              />
            </div>

            {/* Interactive Room Stage */}
            <div
              ref={stageRef}
              onMouseMove={(e) => handleStageMove(e.clientX, e.clientY)}
              onPointerDown={(e) => handleStageMove(e.clientX, e.clientY)}
              onTouchMove={(e) => {
                const t = e.touches[0];
                if (t) handleStageMove(t.clientX, t.clientY);
              }}
              className={`relative min-h-[270px] flex-1 overflow-hidden bg-gradient-to-br sm:min-h-[370px] ${currentUnit!.bgGradient}`}
            >
              <RoomBackdropSvg theme={room.theme} lightOn={!room.darkByDefault || cellarLightOn} />
              {room.darkByDefault && !cellarLightOn && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle 185px at ${pointer.x}% ${pointer.y}%, rgba(254,243,199,0.14) 0%, rgba(251,191,36,0.05) 38%, rgba(2,6,23,0.78) 68%, rgba(0,0,0,0.93) 100%)`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-amber-400/35 bg-[#0b1019]/85 px-3 py-1 font-mono text-[10px] text-amber-200 backdrop-blur-sm"
                  >
                    Beweeg zaklamp over de ruimte · druk [L] voor noodlamp (0W)
                  </div>
                </>
              )}
              <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/14 bg-[#0b1019]/82 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-sm">
                {room.ambiance}
              </div>
              {room.hotspots.map((spot) => {
                const done = inspectedSet.has(spot.id);
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => inspectHotspot(spot)}
                    style={{
                      left: `${spot.x}%`,
                      top: `${spot.y}%`,
                      borderColor: done ? 'rgba(52,211,153,0.85)' : currentUnit!.accentHex,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] font-bold shadow-xl backdrop-blur-sm transition hover:scale-105 ${
                      done
                        ? 'bg-emerald-950/90 text-emerald-100'
                        : 'bg-[#0b1019]/90 text-white hover:bg-[#131b2a]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      ) : (
                        renderHotspotIcon(spot.icon)
                      )}
                      <span>{spot.label}</span>
                    </span>
                  </button>
                );
              })}
              {rooms.length > 1 && !selectedSpot && (
                <>
                  <button
                    type="button"
                    aria-label="Vorige ruimte"
                    onClick={() => cycleRoom(-1)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg border border-white/14 bg-[#0b1019]/88 p-2 text-white backdrop-blur-sm transition hover:bg-white/15"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Volgende ruimte"
                    onClick={() => cycleRoom(1)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg border border-white/14 bg-[#0b1019]/88 p-2 text-white backdrop-blur-sm transition hover:bg-white/15"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
              <AnimatePresence>
                {selectedSpot && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute inset-x-3 bottom-3 flex flex-col gap-3 rounded-xl border bg-[#0b1019]/94 p-3.5 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center"
                    style={{ borderColor: `${currentUnit!.accentHex}88` }}
                  >
                    {selectedSpot.photoSrc && (
                      <img
                        src={selectedSpot.photoSrc}
                        alt={selectedSpot.photoCaption ?? selectedSpot.title}
                        className="h-24 w-full shrink-0 rounded-lg border border-white/15 object-cover sm:h-24 sm:w-32"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className="font-mono text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: currentUnit!.accentHex }}
                      >
                        {selectedSpot.badge}
                      </p>
                      <h3 className="text-sm font-bold text-white">{selectedSpot.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200">
                        {selectedSpot.detail}
                      </p>
                      {selectedSpot.photoCaption && (
                        <p className="mt-1 text-[10px] italic text-slate-400">
                          {selectedSpot.photoCaption}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSpot(null)}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sluit</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d131d] px-4 py-2.5">
              <p className="text-xs leading-relaxed text-slate-100">{feedback}</p>
              <span className="font-mono text-[10px] text-slate-400">
                {unitDoneCount}/{unitClueIds.length} bekeken
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
