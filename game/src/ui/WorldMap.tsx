import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ISLANDS, ZONES, canSailInZone, island, mission } from '../content';
import type { IslandDef, ZoneDef } from '../content/types';
import { currentTarget } from '../engine/missions';
import { islandExtent } from '../engine/terrain';
import { tx } from '../i18n';
import { useCaptainLevel, useGame } from '../state/store';
import { Portrait } from './icons';
import { Medal, PrimaryButton } from './kit';
import { LandmarkGlyph } from './mapArt';
import { islandCoasts, mapBounds, type MapBounds } from './mapCoast';
import { IconGlyph, UiIcon } from './UiIcon';
import './map.css';

export interface MapWorldState {
  x: number;
  z: number;
  yaw: number;
  /** `via`: lane waypoints of a long port-to-port trip (the route bends around other ports). */
  dest: { x: number; z: number; port?: string; via?: { x: number; z: number }[] } | null;
}

/** World rectangle of the chart: every zone plus a margin. */
const B = mapBounds(ZONES);
const SEA_RX = 16;

/** Where a port's landmark glyph stands: on the 3D landmark, else the island centre. */
const glyphAt = (is: IslandDef) => ({ x: is.x + (is.landmark?.x ?? 0), z: is.z + (is.landmark?.z ?? 0) });

/** The part of the chart to fit on screen: the open zones and a strip of cloud around them. */
function fitBounds(open: ZoneDef[]): MapBounds {
  let m: MapBounds;
  if (open.length && open.length < ZONES.length) m = mapBounds(open, 40);
  else {
    // everything open: hug the islands (the zones' round edges are mostly empty sea)
    const xs = ISLANDS.flatMap((is) => [is.x - islandExtent(is), is.x + islandExtent(is)]);
    const zs = ISLANDS.flatMap((is) => [is.z - islandExtent(is), is.z + islandExtent(is)]);
    const pad = 26;
    m = { x: Math.min(...xs) - pad, z: Math.min(...zs) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...zs) - Math.min(...zs) + pad * 2 };
  }
  const x0 = Math.max(B.x, m.x), z0 = Math.max(B.z, m.z);
  return { x: x0, z: z0, w: Math.min(B.x + B.w, m.x + m.w) - x0, h: Math.min(B.z + B.h, m.z + m.h) - z0 };
}

/** Tiny deterministic noise for clouds and wave strokes. */
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const inZone = (z: ZoneDef, x: number, y: number, pad = 0) => Math.hypot(x - z.center[0], y - z.center[1]) <= z.radius - pad;

interface Rect { x0: number; y0: number; x1: number; y1: number }
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const box = (cx: number, cy: number, w: number, h: number): Rect => ({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });

let measureCtx: CanvasRenderingContext2D | null | undefined;
function textWidth(s: string, px: number) {
  if (measureCtx === undefined) measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return s.length * px * 0.62;
  measureCtx.font = `900 ${px}px Nunito, system-ui, sans-serif`;
  return measureCtx.measureText(s).width;
}
/** Two lines split at the space nearest the middle ("Вулканический / остров"). */
function splitName(s: string): string[] | null {
  const spaces = [...s.matchAll(/ /g)].map((m) => m.index!);
  if (!spaces.length) return null;
  const at = spaces.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a));
  return [s.slice(0, at), s.slice(at + 1)];
}

/** Fluffy cloud puffs over the parts of locked zones that no open zone covers. */
function cloudPuffs(locked: ZoneDef[], open: ZoneDef[]) {
  return locked.map((zn, zi) => {
    const puffs: { x: number; z: number; r: number }[] = [];
    const s = 21;
    for (let row = -12; row <= 12; row++) for (let col = -12; col <= 12; col++) {
      const n = zi * 1000 + row * 31 + col;
      const x = zn.center[0] + (col + (row & 1 ? 0.5 : 0)) * s + (hash(n) - 0.5) * 8;
      const z = zn.center[1] + row * s * 0.87 + (hash(n + 7) - 0.5) * 8;
      if (!inZone(zn, x, z, 8)) continue;
      if (open.some((o) => inZone(o, x, z, -14))) continue;
      puffs.push({ x, z, r: 15 + hash(n + 3) * 8 });
    }
    const cx = puffs.reduce((a, p) => a + p.x, 0) / (puffs.length || 1);
    const cz = puffs.reduce((a, p) => a + p.z, 0) / (puffs.length || 1);
    return { zone: zn, puffs, cx, cz };
  }).filter((c) => c.puffs.length);
}

/** Little "~" wave strokes on open water, away from every island. */
const WAVES = (() => {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < 400 && out.length < 70; i++) {
    const x = B.x + 10 + hash(i * 3.1) * (B.w - 20), z = B.z + 10 + hash(i * 7.7 + 1) * (B.h - 20);
    if (!ZONES.some((zn) => inZone(zn, x, z, 4))) continue;
    if (ISLANDS.some((is) => Math.hypot(is.x - x, is.z - z) < islandExtent(is) + 9)) continue;
    if (out.some((w) => Math.hypot(w.x - x, w.z - z) < 24)) continue;
    out.push({ x, z });
  }
  return out;
})();

/** Size of the svg on screen and px-per-metre of the fitted (meet) chart. */
function useFit(ref: React.RefObject<SVGSVGElement | null>, open: boolean, F: MapBounds) {
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const read = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) setSize({ w: r.width, h: r.height }); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, ref]);
  const k = Math.min(size.w / F.w, size.h / F.h);
  // the world area the viewport shows (meet: the chart is centred, extra room around it)
  const view = { x0: F.x + F.w / 2 - size.w / k / 2, z0: F.z + F.h / 2 - size.h / k / 2, w: size.w / k, h: size.h / k };
  return { k, view, ...size };
}

/**
 * Sea chart: a drawn map on parchment in a wooden frame. Coastlines come from the same height
 * function as the 3D islands; locked zones sit under clouds. Tap a port to sail there, tap open
 * water to mark a spot; «Плыть» closes the chart and the boat goes.
 */
export function WorldMap({
  open,
  onClose,
  getWorldState,
  onSetDestination,
  onSailToPort,
}: {
  open: boolean;
  onClose: () => void;
  getWorldState: () => MapWorldState;
  onSetDestination: (x: number, z: number) => void;
  onSailToPort: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { lang, boat, active, dockedAt } = useGame();
  const svgRef = useRef<SVGSVGElement>(null);
  const [world, setWorld] = useState<MapWorldState>(getWorldState);
  const [tap, setTap] = useState<{ x: number; z: number; key: number } | null>(null);
  const [shake, setShake] = useState<{ id: string; key: number } | null>(null);
  const level = useCaptainLevel();
  const openAll = useGame((s) => s.openAll);
  const openZones = useMemo(() => ZONES.filter((z) => canSailInZone(z, boat, level, openAll)), [boat, level, openAll]);
  const fit = useMemo(() => fitBounds(openZones), [openZones]);
  const { k, view, w, h } = useFit(svgRef, open, fit);
  const u = 1 / k; // metres per screen px

  useEffect(() => {
    if (!open) return;
    setWorld(getWorldState());
    const id = window.setInterval(() => setWorld(getWorldState()), 160);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    svgRef.current?.parentElement?.querySelector<HTMLButtonElement>('.wmap-back')?.focus({ preventScroll: true });
    return () => { clearInterval(id); removeEventListener('keydown', onKey); };
  }, [open, getWorldState, onClose]);

  const lockedZones = useMemo(() => ZONES.filter((z) => !openZones.includes(z)), [openZones]);
  const clouds = useMemo(() => cloudPuffs(lockedZones, openZones), [lockedZones, openZones]);
  const coasts = useMemo(() => islandCoasts(ISLANDS, B), []);
  const zoneOpen = (id: string) => openZones.some((z) => z.id === id);
  const ports = ISLANDS.filter((is) => is.port && zoneOpen(is.zone));

  const small = Math.min(w, h) < 520;
  const fontPx = small ? 14 : 17;
  const glyphPx = (is: IslandDef) => Math.max(small ? 30 : 36, Math.min(56, islandExtent(is) * k * 1.05));

  // the boat moves; labels only re-flow when it has gone a few metres
  const boatX = Math.round(world.x / 6) * 6, boatZ = Math.round(world.z / 6) * 6;
  // a landmark under the moored boat steps aside so both stay visible
  const glyphPos = (is: IslandDef) => {
    const g = glyphAt(is), dx = g.x - boatX, dz = g.z - boatZ, d = Math.hypot(dx, dz);
    const need = (glyphPx(is) * 0.5 + 22) * u;
    if (d >= need) return g;
    const cx = is.x - boatX, cz = is.z - boatZ, cd = Math.hypot(cx, cz) || 1; // away from the boat, into the island
    return { x: boatX + (cx / cd) * need, z: boatZ + (cz / cd) * need };
  };
  // lock badges: on the cloud, but always inside the visible part of the chart
  const badges = useMemo(() => {
    const inner = { x0: view.x0 + 64 * u, z0: view.z0 + 34 * u, x1: view.x0 + view.w - 64 * u, z1: view.z0 + view.h - 34 * u };
    // keep clear of the corner buttons and Alem
    const corners = [box(view.x0 + view.w - 80 * u, view.z0 + view.h - 80 * u, 260 * u, 200 * u),
      box(view.x0 + view.w - 50 * u, view.z0 + 50 * u, 200 * u, 150 * u), box(view.x0 + 150 * u, view.z0 + view.h - 50 * u, 400 * u, 150 * u)];
    const out: { zone: ZoneDef; x: number; z: number }[] = [];
    for (const c of clouds) {
      let best: { x: number; z: number } | null = null, bs = Infinity;
      for (const p of c.puffs) {
        const x = Math.min(inner.x1, Math.max(inner.x0, p.x)), z = Math.min(inner.z1, Math.max(inner.z0, p.z));
        if (!c.puffs.some((q) => Math.hypot(q.x - x, q.z - z) < q.r * 0.7)) continue; // must sit on the cloud
        const r = box(x, z, 100 * u, 46 * u);
        let score = Math.hypot(p.x - c.cx, p.z - c.cz) * k * 0.2;
        for (const cr of corners) score += overlap(r, cr) * k * k;
        for (const o of out) score += Math.max(0, 130 - Math.hypot(o.x - x, o.z - z) * k) * 40;
        if (score < bs) { bs = score; best = { x, z }; }
      }
      if (best) out.push({ zone: c.zone, ...best });
    }
    return out;
  }, [clouds, view.x0, view.z0, view.w, view.h, u, k]);

  // label placement in world units: try spots around each port and keep the one that overlaps least;
  // a few passes so early labels can make room for later ones
  const labels = useMemo(() => {
    if (!open) return [];
    const pad = 3 * u, lineH = fontPx * 1.12 * u;
    const fixed: { r: Rect; wgt: number; owner?: string }[] = [];
    const toW = (px: number, py: number, pw: number, ph: number): Rect =>
      ({ x0: view.x0 + px * u, y0: view.z0 + py * u, x1: view.x0 + (px + pw) * u, y1: view.z0 + (py + ph) * u });
    // corners taken by the buttons and Alem
    fixed.push({ r: toW(w - 96, 0, 96, 96), wgt: 6 }, { r: toW(w - 120, h - 132, 120, 132), wgt: 6 },
      { r: toW(0, h - 96, Math.min(300, w * 0.6), 96), wgt: 3 });
    for (const is of ports) {
      const g = glyphPx(is) * u, at = glyphPos(is), e = islandExtent(is) * 0.85;
      fixed.push({ r: box(at.x, at.z, g, g), wgt: 6 }, { r: box(is.x, is.z, e * 2, e * 2), wgt: 1.5, owner: is.id });
    }
    fixed.push({ r: box(boatX, boatZ, 34 * u, 34 * u), wgt: 2 });
    for (const c of badges) fixed.push({ r: box(c.x, c.z, 110 * u, 52 * u), wgt: 6 });
    const viewR: Rect = { x0: view.x0 + 6 * u, y0: view.z0 + 6 * u, x1: view.x0 + view.w - 6 * u, y1: view.z0 + view.h - 6 * u };
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]];
    type Placed = { id: string; lines: string[]; x: number; z: number; r: Rect };
    const placed = new Map<string, Placed>();
    const place = (is: IslandDef): Placed => {
      const name = tx(is.name, lang);
      const two = splitName(name);
      const variants = two ? [[name], two] : [[name]];
      const R = Math.max(islandExtent(is) * 0.8, glyphPx(is) * u * 0.5);
      let best: (Placed & { score: number }) | null = null;
      variants.forEach((lines, vi) => {
        const lw = Math.max(...lines.map((l) => textWidth(l, fontPx))) * u + 8 * u;
        const lh = lines.length * lineH + 4 * u;
        dirs.forEach(([dx, dz], di) => {
          for (const push of [0, 8 * u, 18 * u, 30 * u]) {
            const x = is.x + dx * (R + pad + push + (dx ? lw / 2 : 0));
            const z = is.z + dz * (R + pad + push + (dz ? lh / 2 : 0));
            const r = box(x, z, lw, lh);
            let score = di * 2 + vi * 5 + push * k * 0.8;
            for (const b of fixed) if (b.owner !== is.id) score += overlap(r, b.r) * k * k * b.wgt * 0.05;
            for (const o of placed.values()) if (o.id !== is.id) score += overlap(r, o.r) * k * k * 0.5;
            score += (lw * lh - overlap(r, viewR)) * k * k * 0.5;
            if (!best || score < best.score) best = { id: is.id, lines, x, z, r, score };
          }
        });
      });
      return best!;
    };
    for (let pass = 0; pass < 3; pass++) for (const is of ports) placed.set(is.id, place(is));
    return [...placed.values()];
  }, [open, k, view.x0, view.z0, view.w, view.h, w, h, lang, ports.map((p) => p.id).join(), badges, fontPx, boatX, boatZ]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const missionPort = active ? currentTarget(mission(active.id), active)?.island : undefined;
  const canReach = (id: string | undefined) => !!id && id !== dockedAt && !!island(id).port && zoneOpen(island(id).zone);
  const destPort = world.dest?.port;

  const refresh = () => setTimeout(() => setWorld(getWorldState()), 20);
  const sailTo = (id: string) => { onSailToPort(id); refresh(); };

  const pickPoint = (e: React.PointerEvent<SVGSVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const wx = pt.x, wz = pt.y;
    setTap({ x: wx, z: wz, key: Date.now() });
    const label = labels.find((l) => wx >= l.r.x0 && wx <= l.r.x1 && wz >= l.r.y0 && wz <= l.r.y1);
    const hit = label ? island(label.id) : ports.find((is) => Math.hypot(is.x - wx, is.z - wz) <= islandExtent(is) + 3
      || Math.hypot(glyphPos(is).x - wx, glyphPos(is).z - wz) <= glyphPx(is) * 0.6 * u);
    if (hit) { if (hit.id !== dockedAt) sailTo(hit.id); return; }
    const cloud = clouds.find((c) => c.puffs.some((p) => Math.hypot(p.x - wx, p.z - wz) <= p.r));
    if (cloud) { setShake({ id: cloud.zone.id, key: Date.now() }); return; }
    if (openZones.some((z) => inZone(z, wx, wz, 2))) { onSetDestination(wx, wz); refresh(); }
  };

  const go = () => {
    if (!world.dest && canReach(missionPort)) onSailToPort(missionPort!);
    onClose();
  };
  const showGo = !!world.dest || canReach(missionPort);

  const route = world.dest
    ? [[world.x, world.z], ...(world.dest.via ?? []).map((p) => [p.x, p.z]), [world.dest.x, world.dest.z]].map((p) => p.join(',')).join(' ')
    : '';
  const px = (x: number, z: number) => `translate(${x} ${z}) scale(${u})`;
  const seaOrder = [...ZONES].sort((a, b) => b.minLevel - a.minLevel);
  const seaTone: Record<string, string> = { lagoon: '#8fe0d4', green_islands: '#5fc3d8', open_sea: '#4c9fd2', ice_north: '#8fc3e6' };

  let bubble: React.ReactNode = t('mapTapIsland');
  if (destPort) bubble = <><UiIcon name="flag" />{tx(island(destPort).name, lang)}</>;
  else if (world.dest) bubble = <><UiIcon name="sail" />{t('mapGo')}</>;

  return (
    <div className="wmap" role="dialog" aria-modal="true" aria-label={t('map')}>
      <div className="wmap-paper">
        <svg ref={svgRef} className="wmap-svg" viewBox={`${fit.x} ${fit.z} ${fit.w} ${fit.h}`}
          preserveAspectRatio="xMidYMid meet" onPointerDown={pickPoint}>
          <defs>
            <clipPath id="wm-sea-clip"><rect x={B.x} y={B.z} width={B.w} height={B.h} rx={SEA_RX} /></clipPath>
            {seaOrder.map((z) => (
              <radialGradient key={z.id} id={`wm-sea-${z.id}`} gradientUnits="userSpaceOnUse" cx={z.center[0]} cy={z.center[1]} r={z.radius * 1.1}>
                <stop offset="0" stopColor={seaTone[z.id] ?? '#5fb4d8'} />
                <stop offset="0.78" stopColor={seaTone[z.id] ?? '#5fb4d8'} />
                <stop offset="1" stopColor={seaTone[z.id] ?? '#5fb4d8'} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>

          {/* sea, lighter where it is calm */}
          <g clipPath="url(#wm-sea-clip)">
            <rect x={B.x} y={B.z} width={B.w} height={B.h} className="wm-deep" />
            {seaOrder.map((z) => <circle key={z.id} cx={z.center[0]} cy={z.center[1]} r={z.radius * 1.1} fill={`url(#wm-sea-${z.id})`} />)}
            {WAVES.map((wv, i) => (
              <path key={i} transform={px(wv.x, wv.z)} d="M-9 0q4.5-5 9 0t9 0" className="wm-wave" />
            ))}
          </g>
          <rect x={B.x} y={B.z} width={B.w} height={B.h} rx={SEA_RX} className="wm-sea-edge" />

          {/* islands: shallows, shore, grass, hills — traced from the terrain heights */}
          <g className="wm-land">
            {coasts.map((c) => <path key={c.id} d={c.shallow} className="wm-shallow" />)}
            {coasts.map((c) => <path key={c.id} d={c.sand} className={c.volcanic ? 'wm-sand wm-ash' : 'wm-sand'} />)}
            {coasts.map((c) => <path key={c.id} d={c.grass} className={c.volcanic ? 'wm-grass wm-basalt' : 'wm-grass'} />)}
            {coasts.map((c) => <path key={c.id} d={c.hill} className={c.volcanic ? 'wm-hill wm-rust' : 'wm-hill'} />)}
          </g>

          {(B.x - view.x0) * k > 90 && (
            <g transform={px(view.x0 + 46 * u, view.z0 + 46 * u)} className="wm-compass">
              <IconGlyph name="compass" x={0} y={0} size={small ? 48 : 60} />
            </g>
          )}

          {/* landmarks of the reachable ports */}
          {ports.map((is) => (
            <g key={is.id} transform={px(glyphPos(is).x, glyphPos(is).z)} className={'map-port' + (is.id === dockedAt ? ' is-here' : '')}
              role="button" tabIndex={0} aria-label={tx(is.name, lang)}
              onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && is.id !== dockedAt) { e.preventDefault(); sailTo(is.id); } }}>
              <circle r={glyphPx(is) * 0.62} className="wm-port-spot" />
              <LandmarkGlyph kind={is.landmark?.kind ?? 'flag'} size={glyphPx(is)} />
            </g>
          ))}

          {/* locked zones under clouds: lock + star and the level needed (or a bigger boat) */}
          <g clipPath="url(#wm-sea-clip)">
            <g className="wm-cloud-ink">{clouds.flatMap((c) => c.puffs.map((p, i) => <circle key={`${c.zone.id}${i}`} cx={p.x} cy={p.z} r={p.r + 2.4 * u} />))}</g>
            <g className="wm-cloud">{clouds.flatMap((c) => c.puffs.map((p, i) => <circle key={`${c.zone.id}${i}`} cx={p.x} cy={p.z} r={p.r} />))}</g>
            <g className="wm-cloud-lit">{clouds.flatMap((c) => c.puffs.map((p, i) => <circle key={`${c.zone.id}${i}`} cx={p.x - p.r * 0.18} cy={p.z - p.r * 0.22} r={p.r * 0.62} />))}</g>
          </g>
          {badges.map((c) => {
            const needLevel = level < c.zone.minLevel;
            return (
              <g key={c.zone.id} transform={px(c.x, c.z)}>
                <g className={shake?.id === c.zone.id ? 'wm-lock is-shake' : 'wm-lock'} key={shake?.id === c.zone.id ? shake.key : 0}
                  role="img" aria-label={needLevel ? t('mapLockedLevel', { level: c.zone.minLevel }) : t('mapLockedBoat')}>
                  <rect x={-50} y={-23} width={100} height={46} rx={23} className="wm-lock-plate" />
                  <IconGlyph name="lock" x={-27} y={0} size={32} />
                  {needLevel ? <>
                    <IconGlyph name="star" x={7} y={0} size={28} />
                    <text x={32} y={8} className="wm-lock-num">{c.zone.minLevel}</text>
                  </> : <IconGlyph name="sail" x={16} y={0} size={32} />}
                </g>
              </g>
            );
          })}

          {/* the route along the real lane, the goal flag and the marked spot */}
          {world.dest && <>
            <polyline points={route} className="wm-route-under" style={{ strokeWidth: 8 * u }} />
            <polyline points={route} className="wm-route" style={{ strokeWidth: 4 * u, strokeDasharray: `${9 * u} ${8 * u}` }} />
            {!destPort && (
              <g transform={px(world.dest.x, world.dest.z)}>
                <circle r={13} className="wm-pin-ring" />
                <circle r={5.5} className="wm-pin" />
              </g>
            )}
          </>}
          {[...new Set([missionPort, destPort])].filter((id): id is string => !!id && zoneOpen(island(id).zone)).map((id) => {
            const is = island(id);
            const g = glyphPx(is);
            return (
              <g key={id} transform={px(glyphPos(is).x, glyphPos(is).z)} className="wm-goal">
                <circle r={g * 0.7} className="wm-goal-ring" />
                <IconGlyph name="flag" x={g * 0.45} y={-g * 0.55} size={34} />
              </g>
            );
          })}

          {/* labels with a paper halo */}
          {labels.map((l) => (
            <text key={l.id} transform={px(l.x, l.z)} className={'wm-label' + (l.id === missionPort || l.id === destPort ? ' is-goal' : '')}
              style={{ fontSize: fontPx }} y={-((l.lines.length - 1) * fontPx * 1.12) / 2 + fontPx * 0.36}>
              {l.lines.map((line, i) => <tspan key={i} x={0} dy={i ? fontPx * 1.12 : 0}>{line}</tspan>)}
            </text>
          ))}

          {tap && <circle key={tap.key} cx={tap.x} cy={tap.z} r={16 * u} className="wm-tap" />}

          {/* the boat: live position and heading */}
          <g transform={`${px(world.x, world.z)} rotate(${(-world.yaw * 180) / Math.PI})`} className="wm-boat">
            <circle r={19} className="wm-boat-halo" />
            <path d="M17 0-11-11-5 0-11 11z" className="wm-boat-arrow" />
          </g>
        </svg>

        <Medal icon="back" label={t('back')} className="wmap-back" onClick={onClose} />
        {showGo && <PrimaryButton icon="sail" label={t('mapSail')} caption={t('mapSail')} className="wmap-go" onClick={go} />}
        <div className="wmap-alem" role="status">
          <Portrait id="alem" className="wmap-alem-face" />
          <div className="wmap-bubble">{bubble}</div>
        </div>
      </div>
    </div>
  );
}
