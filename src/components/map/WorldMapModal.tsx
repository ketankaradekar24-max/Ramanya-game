import React, { useMemo, useRef, useState } from 'react';
import {
  Compass,
  MapPin,
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Play,
  Lock,
  BookOpen,
  Route,
} from 'lucide-react';
import {
  EXILE_ROUTE_IDS,
  KANDA_LABELS,
  RAMAYANA_WORLD_LOCATIONS,
  WORLD_MAP_KINGDOMS,
  WORLD_MAP_RIVERS,
} from '../../data/worldMapData';
import type { KandaId, RegionBiomeId, WorldLocationEntry } from '../../game/core/types';

interface WorldMapModalProps {
  currentRegionId: RegionBiomeId;
  onExploreBiome: (biomeId: RegionBiomeId) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  currentRegionId,
  onExploreBiome,
  onClose,
}) => {
  const [selectedKanda, setSelectedKanda] = useState<KandaId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRoute, setShowRoute] = useState(true);
  const [selectedLocId, setSelectedLocId] = useState<string>('dandakaranya');

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1.15);
  const [pan, setPan] = useState({ x: 0, y: -60 });
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RAMAYANA_WORLD_LOCATIONS.filter((loc) => {
      if (selectedKanda !== 'all' && loc.kanda !== selectedKanda) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.kandaLabel.toLowerCase().includes(q) ||
        loc.characters.some((c) => c.toLowerCase().includes(q)) ||
        loc.regionType.toLowerCase().includes(q)
      );
    });
  }, [selectedKanda, searchQuery]);

  const selectedLocation: WorldLocationEntry = useMemo(() => {
    return (
      RAMAYANA_WORLD_LOCATIONS.find((l) => l.id === selectedLocId) ??
      filteredLocations[0] ??
      RAMAYANA_WORLD_LOCATIONS[0]
    );
  }, [selectedLocId, filteredLocations]);

  const routePolyline = useMemo(() => {
    return EXILE_ROUTE_IDS.map((id) => {
      const loc = RAMAYANA_WORLD_LOCATIONS.find((l) => l.id === id);
      return loc ? `${loc.mapCoords.x},${loc.mapCoords.y}` : null;
    })
      .filter(Boolean)
      .join(' ');
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom((z) => Math.max(0.75, Math.min(3.4, Number((z * factor).toFixed(2)))));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-420, Math.min(420, dragStartRef.current.panX + dx)),
      y: Math.max(-540, Math.min(420, dragStartRef.current.panY + dy)),
    });
  };

  const handleMouseUp = () => {
    dragStartRef.current = null;
  };

  const pinColor = (loc: WorldLocationEntry) => {
    if (loc.explorableBiomeId === currentRegionId) return '#34d399'; // currently here
    if (loc.unlockedStatus === 'explorable-3d') return '#fbbf24'; // explorable 3D
    if (loc.unlockedStatus === 'story-preview') return '#cbd5e1'; // story preview
    return '#64748b'; // planned stage
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-2 sm:p-5">
      <div className="flex h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#0d1210] shadow-2xl">
        {/* Top Bar: Atlas Title, Search, Kanda Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#121815] px-4 py-3">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-lg font-semibold tracking-wide text-stone-100">
                Ramayana Geographical Atlas
              </h2>
              <p className="text-[11px] text-stone-400">
                {RAMAYANA_WORLD_LOCATIONS.length} Sacred &amp; Epic Locations · Valmiki Text + IGNCA Puratattva Reference
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search place or character..."
                className="w-48 sm:w-56 rounded-md border border-white/15 bg-[#0b0e0d] py-1.5 pr-3 pl-8 text-xs text-stone-100 placeholder:text-stone-500 focus:border-amber-400/50 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowRoute((v) => !v)}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                showRoute
                  ? 'border-amber-300/45 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-stone-900 text-stone-400'
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              <span>Exile Route</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
              aria-label="Close World Map"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 7-Kanda Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#101513] px-4 py-2 text-[11px]">
          <button
            type="button"
            onClick={() => setSelectedKanda('all')}
            className={`shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
              selectedKanda === 'all'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
            }`}
          >
            All 7 Kandas ({RAMAYANA_WORLD_LOCATIONS.length})
          </button>
          {(Object.keys(KANDA_LABELS) as KandaId[]).map((kId) => (
            <button
              key={kId}
              type="button"
              onClick={() => setSelectedKanda(kId)}
              className={`shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                selectedKanda === kId
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {KANDA_LABELS[kId]}
            </button>
          ))}
        </div>

        {/* Main Split: Interactive SVG Map Canvas (Left) + Location Inspector (Right) */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* Interactive Pan & Zoom Map Canvas */}
          <div
            className="relative min-h-[340px] flex-1 cursor-grab overflow-hidden bg-[#0a1114] active:cursor-grabbing"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* Map Legend & Compass Controls */}
            <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 rounded-lg border border-amber-200/15 bg-[#0c100e]/88 p-2.5 text-[11px] text-stone-300">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <Compass className="h-4 w-4" />
                <span>N ↑ · Ancient Jambudvipa Cartography</span>
              </div>
              <div className="flex flex-wrap gap-3 text-[10px]">
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" /> Current 3D Region
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-400" /> Explorable 3D
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-300" /> Story Region
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-500" /> Future Stage
                </span>
              </div>
            </div>

            {/* Zoom Controls */}
            <div className="absolute right-3 bottom-3 z-10 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.4, Number((z * 1.2).toFixed(2))))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0c100e]/90 text-stone-200 hover:border-amber-300/45"
                aria-label="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z / 1.2).toFixed(2))))}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0c100e]/90 text-stone-200 hover:border-amber-300/45"
                aria-label="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1.15);
                  setPan({ x: 0, y: -60 });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0c100e]/90 text-stone-200 hover:border-amber-300/45"
                aria-label="Reset Map View"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* Transformable SVG Subcontinent Cartography */}
            <div
              className="flex h-full w-full items-center justify-center transition-transform duration-75"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              <svg
                viewBox="120 40 760 950"
                className="h-full max-h-[820px] w-auto select-none"
              >
                <defs>
                  <radialGradient id="oceanGlow" cx="50%" cy="62%" r="55%">
                    <stop offset="0%" stopColor="#143242" />
                    <stop offset="100%" stopColor="#09151d" />
                  </radialGradient>
                  <linearGradient id="landGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#2b3324" />
                    <stop offset="50%" stopColor="#232d21" />
                    <stop offset="100%" stopColor="#262c22" />
                  </linearGradient>
                </defs>

                {/* Southern & Coastal Oceans */}
                <rect x="120" y="40" width="760" height="950" fill="url(#oceanGlow)" />
                <text x="230" y="760" fill="#467c96" fontSize="13" letterSpacing="4" opacity="0.65">
                  WESTERN SEA
                </text>
                <text x="655" y="740" fill="#467c96" fontSize="13" letterSpacing="4" opacity="0.65">
                  EASTERN SEA
                </text>
                <text x="415" y="968" fill="#5da0bf" fontSize="13" letterSpacing="5" opacity="0.72">
                  SOUTHERN OCEAN
                </text>

                {/* Stylized Indian Subcontinent Landmass */}
                <path
                  d="M 320 90 L 470 72 L 620 95 L 745 135 L 785 205 L 750 285 L 675 380 L 620 515 L 570 675 L 516 832 L 475 815 L 405 680 L 340 505 L 285 375 L 245 270 L 295 190 Z"
                  fill="url(#landGrad)"
                  stroke="#5b694c"
                  strokeWidth="2.5"
                />

                {/* Sri Lanka / Lanka Island */}
                <path
                  d="M 555 868 Q 598 860, 622 895 Q 635 935, 595 950 Q 552 945, 545 908 Z"
                  fill="#2d2621"
                  stroke="#916843"
                  strokeWidth="2"
                />

                {/* Northern Himalayas & Vindhya Mountain Ridges */}
                <path
                  d="M 295 108 L 325 84 L 355 106 L 395 76 L 435 102 L 480 74 L 525 100 L 575 78 L 625 104 L 675 88 L 725 124"
                  fill="none"
                  stroke="#9aa39c"
                  strokeWidth="2.2"
                  opacity="0.55"
                />
                <text x="472" y="72" fill="#cbd5e1" fontSize="11" letterSpacing="3" opacity="0.65">
                  HIMALAYAN RANGES
                </text>

                {/* Kingdom / Region Zones */}
                {WORLD_MAP_KINGDOMS.map((z) => (
                  <g key={z.id}>
                    <ellipse
                      cx={z.cx}
                      cy={z.cy}
                      rx={z.rx}
                      ry={z.ry}
                      fill={z.color}
                      stroke="rgba(255,255,255,0.14)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={z.cx}
                      y={z.cy - z.ry + 15}
                      textAnchor="middle"
                      fill="#e7e5e4"
                      fontSize="10"
                      opacity="0.72"
                    >
                      {z.name}
                    </text>
                  </g>
                ))}

                {/* Sacred Rivers */}
                {WORLD_MAP_RIVERS.map((r) => (
                  <g key={r.id}>
                    <path
                      d={r.d}
                      fill="none"
                      stroke="#3d9dc4"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.78"
                    />
                    <text
                      x={r.labelPos.x}
                      y={r.labelPos.y}
                      fill="#7dd3fc"
                      fontSize="9"
                      fontStyle="italic"
                      opacity="0.85"
                    >
                      {r.name}
                    </text>
                  </g>
                ))}

                {/* Valmiki Exile & Expedition Route */}
                {showRoute && (
                  <polyline
                    points={routePolyline}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2.4"
                    strokeDasharray="6 4"
                    opacity="0.85"
                  />
                )}

                {/* All 32+ Location Pins */}
                {filteredLocations.map((loc) => {
                  const active = loc.id === selectedLocation.id;
                  const fill = pinColor(loc);
                  return (
                    <g
                      key={loc.id}
                      transform={`translate(${loc.mapCoords.x}, ${loc.mapCoords.y})`}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLocId(loc.id);
                      }}
                    >
                      {active && (
                        <circle
                          r={14}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2"
                          opacity="0.9"
                        />
                      )}
                      {loc.explorableBiomeId && (
                        <circle r={9.5} fill={fill} opacity="0.24" />
                      )}
                      <circle
                        r={active ? 6.5 : 5}
                        fill={fill}
                        stroke="#0c100e"
                        strokeWidth="1.6"
                      />
                      <text
                        x={9}
                        y={3}
                        fill={active ? '#fde68a' : '#e7e5e4'}
                        fontSize={active ? '11.5' : '9.5'}
                        fontWeight={active ? '700' : '500'}
                        style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
                      >
                        {loc.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right Location Inspector Panel */}
          <div className="flex w-full lg:w-[410px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-[#121714]">
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* Location Header */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-300">
                    {selectedLocation.kandaLabel} · {selectedLocation.regionType}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      selectedLocation.unlockedStatus === 'explorable-3d'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : selectedLocation.unlockedStatus === 'story-preview'
                          ? 'bg-stone-700/60 text-stone-200'
                          : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {selectedLocation.unlockedStatus === 'explorable-3d'
                      ? 'Explorable in 3D'
                      : selectedLocation.unlockedStatus === 'story-preview'
                        ? 'Lore Preview'
                        : 'Upcoming Stage'}
                  </span>
                </div>
                <h3 className="font-display mt-2 text-2xl font-semibold text-stone-100">
                  {selectedLocation.name}
                </h3>
              </div>

              {/* Action: Travel / Launch 3D Biome */}
              {selectedLocation.explorableBiomeId ? (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedLocation.explorableBiomeId) {
                      onExploreBiome(selectedLocation.explorableBiomeId);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-400"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {selectedLocation.explorableBiomeId === currentRegionId
                      ? `Currently Exploring ${selectedLocation.name}`
                      : `Travel & Explore ${selectedLocation.name} in 3D`}
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0d110f] px-3 py-2 text-[11px] text-stone-400">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                  <span>
                    3D region scheduled in upcoming campaign stage. Currently playable 3D regions: Dandakaranya, Panchavati &amp; Chitrakuta.
                  </span>
                </div>
              )}

              {/* Strict Literary & Geographical Attribution Boxes */}
              <div className="space-y-2.5">
                <div className="rounded-lg border border-amber-200/15 bg-[#161c18] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Valmiki Ramayana Textual Basis</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-300">
                    {selectedLocation.valmikiSource}
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#161c18] p-3">
                  <div className="text-[11px] font-semibold text-emerald-300">
                    Traditional Geographical Identification
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-300">
                    {selectedLocation.traditionalIdentification}
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#161c18] p-3">
                  <div className="text-[11px] font-semibold text-sky-300">
                    Scholarly &amp; Geographical Notes (IGNCA)
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-300">
                    {selectedLocation.debatedGeography}
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#161c18] p-3">
                  <div className="text-[11px] font-semibold text-stone-200">
                    Creative Game World Reconstruction
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-400">
                    {selectedLocation.creativeReconstruction}
                  </p>
                </div>
              </div>

              {/* Characters & Story Events */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div>
                  <div className="text-[11px] font-semibold text-stone-300">
                    Associated Characters
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {selectedLocation.characters.map((ch) => (
                      <span
                        key={ch}
                        className="rounded border border-white/10 bg-[#0d110f] px-2 py-0.5 text-[11px] text-stone-300"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-stone-300">
                    Key Epic Episodes
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-stone-400">
                    {selectedLocation.storyEvents.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-stone-300">
                    Missions &amp; Stage Mapping
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-amber-200/90">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{selectedLocation.missions.join(' · ')}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
