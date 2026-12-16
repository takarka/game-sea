import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ISLANDS, ZONES, canSailInZone, island, levelFor, mission, zone } from '../content';
import { currentTarget } from '../engine/missions';
import { tx } from '../i18n';
import { useGame } from '../state/store';
import { UiIcon } from './UiIcon';

export interface MapWorldState {
  x: number;
  z: number;
  yaw: number;
  dest: { x: number; z: number; port?: string } | null;
}

const VIEW_X = -128;
const VIEW_Y = -148;
const VIEW_W = 428;
const VIEW_H = 406;

/**
 * Interactive sea chart: shows all zones, islands, the boat's live position,
 * and lets the player tap any unlocked island or water spot to set a target.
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
  const { lang, boat, stars, active, dockedAt } = useGame();
  const svgRef = useRef<SVGSVGElement>(null);
  const [world, setWorld] = useState<MapWorldState>(getWorldState);

  useEffect(() => {
    if (!open) return;
    setWorld(getWorldState());
    const id = window.setInterval(() => setWorld(getWorldState()), 160);
    return () => clearInterval(id);
  }, [open, getWorldState]);

  if (!open) return null;

  const level = levelFor(stars);
  const missionPort = active ? currentTarget(mission(active.id), active)?.island : undefined;

  const pickPoint = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const wx = pt.x;
    const wz = pt.y;

    // Check if the user tapped near an unlocked port island
    const hitPort = ISLANDS.find(
      (isl) => isl.port && Math.hypot(isl.x - wx, isl.z - wz) <= isl.radius + 14,
    );
    if (hitPort) {
      if (canSailInZone(zone(hitPort.zone), boat, level)) {
        onSailToPort(hitPort.id);
        setTimeout(() => setWorld(getWorldState()), 20);
      }
      return;
    }

    // Otherwise check if the point is inside any unlocked sailing zone
    const inUnlocked = ZONES.some(
      (z) => canSailInZone(z, boat, level) && Math.hypot(wx - z.center[0], wz - z.center[1]) <= z.radius - 2,
    );
    if (inUnlocked) {
      onSetDestination(wx, wz);
      setTimeout(() => setWorld(getWorldState()), 20);
    }
  };

  const boatDeg = (-world.yaw * 180) / Math.PI;
  const destLabel = world.dest?.port ? tx(island(world.dest.port).name, lang) : null;

  return (
    <div className="modal" onClick={onClose}>
      <div className="map-card" onClick={(e) => e.stopPropagation()}>
        <div className="pc-head">
          <h2><UiIcon name="map" /> {t('map')}</h2>
          <button className="small-btn" onClick={onClose} aria-label={t('close')}>
            <UiIcon name="close" />
          </button>
        </div>

        <svg
          ref={svgRef}
          className="sea-map"
          viewBox={`${VIEW_X} ${VIEW_Y} ${VIEW_W} ${VIEW_H}`}
          onPointerDown={pickPoint}
        >
          <rect x={VIEW_X} y={VIEW_Y} width={VIEW_W} height={VIEW_H} rx="18" className="map-bg" />

          {/* Sailing zones */}
          {ZONES.map((z) => {
            const unlocked = canSailInZone(z, boat, level);
            return (
              <g key={z.id}>
                <circle
                  cx={z.center[0]}
                  cy={z.center[1]}
                  r={z.radius}
                  className={unlocked ? 'map-zone on' : 'map-zone lock'}
                />
                <text x={z.center[0]} y={z.center[1] - z.radius + 18} className="map-zone-lbl">
                  {unlocked ? tx(z.name, lang) : `🔒 ${tx(z.name, lang)} (${t('level')} ${z.minLevel})`}
                </text>
              </g>
            );
          })}

          {/* Islands & ports */}
          {ISLANDS.map((isl) => {
            const unlocked = canSailInZone(zone(isl.zone), boat, level);
            const isTarget = missionPort === isl.id;
            const isHere = dockedAt === isl.id;
            return (
              <g
                key={isl.id}
                className={isl.port && unlocked ? 'map-port' : ''}
                role={isl.port && unlocked ? 'button' : undefined}
                tabIndex={isl.port && unlocked ? 0 : undefined}
                aria-label={isl.port && unlocked ? tx(isl.name, lang) : undefined}
                onPointerDown={
                  isl.port && unlocked
                    ? (e) => {
                        e.stopPropagation();
                        onSailToPort(isl.id);
                        setTimeout(() => setWorld(getWorldState()), 20);
                      }
                    : undefined
                }
                onKeyDown={
                  isl.port && unlocked
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSailToPort(isl.id);
                          setTimeout(() => setWorld(getWorldState()), 20);
                        }
                      }
                    : undefined
                }
              >
                <circle
                  cx={isl.x}
                  cy={isl.z}
                  r={Math.max(isl.radius, 9)}
                  className={
                    'map-isl' +
                    (isl.terrain === 'volcanic' ? ' volc' : '') +
                    (!unlocked ? ' lock' : '') +
                    (isTarget ? ' goal' : '')
                  }
                />
                {isl.port && (
                  <>
                    <circle cx={isl.x} cy={isl.z} r={4.5} className={isHere ? 'map-dot here' : isTarget ? 'map-dot goal' : 'map-dot'} />
                    <text x={isl.x} y={isl.z + Math.max(isl.radius, 9) + 12} className="map-isl-lbl">
                      {isTarget ? '★ ' : ''}{tx(isl.name, lang)}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Route line & marked target pin */}
          {world.dest && (
            <g>
              <line
                x1={world.x}
                y1={world.z}
                x2={world.dest.x}
                y2={world.dest.z}
                className="map-route"
              />
              <circle cx={world.dest.x} cy={world.dest.z} r={9} className="map-pin-ring" />
              <circle cx={world.dest.x} cy={world.dest.z} r={4.5} className="map-pin" />
            </g>
          )}

          {/* Live boat position & heading */}
          <g transform={`translate(${world.x}, ${world.z}) rotate(${boatDeg})`}>
            <polygon points="10,0 -7,-6 -4,0 -7,6" className="map-boat" />
          </g>
        </svg>

        <div className="map-foot">
          <span className="map-hint">{destLabel ? `📍 ${destLabel}` : t('mapHint')}</span>
          {world.dest && (
            <button className="big yes" onClick={onClose}>
              <UiIcon name="sail" /> {t('mapGo')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
