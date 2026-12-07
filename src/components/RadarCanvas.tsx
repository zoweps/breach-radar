import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair } from 'lucide-react'
import { ICE_DEFINITIONS, type IceKind } from '../data/enemies'
import { NODE_DEFINITIONS, type NodeKind } from '../data/nodes'
import { ringLabel } from '../data/rings'
import { axialToPixel, gridPixelBounds, hexPolygonPoints } from '../engine/HexGrid'
import type { RingView } from '../engine/GameEngine'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'
import { SkillBar } from './SkillBar'

const HEX_SIZE = 26
const HEX_POINTS = hexPolygonPoints(HEX_SIZE, 1.5)
const EMBER = '#ffb454'
const ZOOM_PADDING = HEX_SIZE * 0.6
/** Liseré intérieur des hexagones en grappe. */
const CLUSTER_POINTS = hexPolygonPoints(HEX_SIZE, 6)

type ViewBox = [number, number, number, number]

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

/**
 * Anime le cadrage du radar : quand une nouvelle zone est révélée, le viewBox
 * glisse vers son nouveau cadrage au lieu de sauter d'un coup.
 */
function useSmoothViewBox(target: ViewBox): ViewBox {
  const key = target.map((value) => value.toFixed(1)).join(':')
  const [box, setBox] = useState<ViewBox>(target)
  const current = useRef<ViewBox>(target)
  const targetRef = useRef<ViewBox>(target)
  targetRef.current = target

  useEffect(() => {
    const to = targetRef.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = to
      setBox(to)
      return
    }
    const from = current.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 650)
      const eased = easeInOutCubic(t)
      const next: ViewBox = [
        from[0] + (to[0] - from[0]) * eased,
        from[1] + (to[1] - from[1]) * eased,
        from[2] + (to[2] - from[2]) * eased,
        from[3] + (to[3] - from[3]) * eased,
      ]
      current.current = next
      setBox(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [key])

  return box
}

/** Glyphe propre à chaque archétype d'ICE, teinté par sa couleur. */
function IceGlyph({ kind, color }: { kind: IceKind | null; color: string }) {
  if (kind === 'regenerateur') {
    return (
      <>
        <circle r="7.5" fill="none" stroke={color} strokeWidth="1.2" />
        <path d="M0 -4 V4 M-4 0 H4" fill="none" stroke={color} strokeWidth="1.4" />
      </>
    )
  }
  if (kind === 'verrouilleur') {
    return (
      <>
        <rect x="-6" y="-2" width="12" height="9" fill="none" stroke={color} strokeWidth="1.2" />
        <path
          d="M-3.5 -2 V-5 A3.5 3.5 0 0 1 3.5 -5 V-2"
          fill="none"
          stroke={color}
          strokeWidth="1.2"
        />
      </>
    )
  }
  if (kind === 'essaimeur') {
    return (
      <>
        <circle cx="0" cy="-6" r="2.4" fill={color} />
        <circle cx="-5" cy="3" r="2.4" fill={color} />
        <circle cx="5" cy="3" r="2.4" fill={color} />
      </>
    )
  }
  if (kind === 'brouilleur') {
    return (
      <path
        d="M-7 -5 L-1 0 L-7 5 M1 -5 L7 0 L1 5"
        fill="none"
        stroke={color}
        strokeWidth="1.3"
      />
    )
  }
  if (kind === 'traceur') {
    return (
      <>
        <circle r="5.5" fill="none" stroke={color} strokeWidth="1.2" />
        <path
          d="M0 -9 V-4 M0 4 V9 M-9 0 H-4 M4 0 H9"
          stroke={color}
          strokeWidth="1.2"
        />
      </>
    )
  }
  return (
    <>
      <path
        d="M0 -9 L7.5 -4.5 V2.5 L0 9 L-7.5 2.5 V-4.5 Z"
        fill="none"
        stroke={color}
        strokeWidth="1.2"
        opacity="0.9"
      />
      <path d="M0 -4 V3 M-3 -0.5 H3" fill="none" stroke={color} strokeWidth="1" />
    </>
  )
}

interface HexCellProps {
  tileKey: string
  q: number
  r: number
  ring: number
  revealed: boolean
  kind: NodeKind | null
  frontier: boolean
  affordable: boolean
  selected: boolean
  targeted: boolean
  productionLabel: string
  scanCostLabel: string
  iceHp: number
  iceMaxHp: number
  iceBoss: boolean
  iceKind: IceKind | null
  iceName: string
  iceAhead: boolean
  iceColor: string
  deepKind: IceKind | null
  cluster: number
  cacheClaimed: boolean
  onSelect: (key: string) => void
  onScan: (key: string) => void
}

/**
 * Cellule mémoïsée : seules les cases dont l'état change sont re-rendues,
 * ce qui garde le radar fluide malgré la mise à jour 10 Hz du store.
 */
const HexCell = memo(function HexCell({
  tileKey,
  q,
  r,
  ring,
  revealed,
  kind,
  frontier,
  affordable,
  selected,
  targeted,
  productionLabel,
  scanCostLabel,
  iceHp,
  iceMaxHp,
  iceBoss,
  iceKind,
  iceName,
  iceAhead,
  iceColor,
  deepKind,
  cluster,
  cacheClaimed,
  onSelect,
  onScan,
}: HexCellProps) {
  const { x, y } = axialToPixel({ q, r }, HEX_SIZE)
  const hasIce = revealed && iceHp > 0

  let stateClass = 'hex-locked'
  if (hasIce) stateClass = 'hex-ice'
  else if (revealed) stateClass = kind ? 'hex-node' : 'hex-empty'
  else if (frontier) stateClass = 'hex-frontier'

  const classes = ['hex', stateClass]
  if (hasIce && iceBoss) classes.push('hex-ice-boss')
  if (!revealed && frontier && !affordable) classes.push('hex-frontier-locked')
  if (targeted) classes.push('hex-targeted')
  else if (selected) classes.push('hex-selected')

  const clusterLabel = cluster > 0 ? ` · grappe +${cluster}` : ''
  const title = hasIce
    ? `${iceName} · ${iceKind ? ICE_DEFINITIONS[iceKind].label : 'ICE'} · ${iceHp}/${iceMaxHp} PV`
    : revealed
      ? kind
        ? kind === 'cache'
          ? `Cache de données · ${cacheClaimed ? 'coffre ouvert' : 'coffre scellé'} · anneau ${ring}`
          : `${NODE_DEFINITIONS[kind].label} · +${productionLabel} T/s${clusterLabel} · anneau ${ring}`
        : `Secteur vide · anneau ${ring}`
      : frontier
        ? deepKind
          ? `Signature ${ICE_DEFINITIONS[deepKind].label} · sonde ◈ ${scanCostLabel} T`
          : iceAhead
            ? `Signature ICE détectée · sonde ◈ ${scanCostLabel} T`
            : `Sonde ciblée · ◈ ${scanCostLabel} T`
        : 'Hors portée de sonde'

  const clickable = revealed || frontier
  const handleClick = !clickable
    ? undefined
    : revealed && !hasIce
      ? () => onSelect(tileKey)
      : () => onScan(tileKey)

  const hpRatio = iceMaxHp > 0 ? Math.min(1, iceHp / iceMaxHp) : 0

  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
      <g className={revealed ? 'hex-cell-revealed' : undefined}>
        <polygon points={HEX_POINTS} className={classes.join(' ')} onClick={handleClick} />

        {/* Décorations transparentes au pointeur : le clic doit toucher l'hexagone entier. */}
        <g pointerEvents="none">
          {hasIce && (
            <>
              <IceGlyph kind={iceKind} color={iceColor} />
              <rect x="-11" y={HEX_SIZE - 9} width="22" height="3.4" fill="#241a09" />
              <rect
                x="-10.6"
                y={HEX_SIZE - 8.6}
                width={(21.2 * hpRatio).toFixed(1)}
                height="2.6"
                fill={iceColor}
              />
              {iceBoss && (
                <circle
                  r={HEX_SIZE * 0.72}
                  fill="none"
                  stroke={iceColor}
                  strokeWidth="0.8"
                  strokeDasharray="2 3"
                  opacity="0.6"
                />
              )}
            </>
          )}

          {revealed && !hasIce && kind === 'relay' && (
            <>
              <circle r="10" className="fill-none stroke-phos-dim" strokeWidth="1" />
              <circle r="3.5" className="fill-phos" />
            </>
          )}

          {revealed && !hasIce && kind === 'datacore' && (
            <>
              <rect
                x="-8"
                y="-8"
                width="16"
                height="16"
                transform="rotate(45)"
                className="fill-none stroke-phos"
                strokeWidth="1"
              />
              <rect
                x="-3"
                y="-3"
                width="6"
                height="6"
                transform="rotate(45)"
                className="fill-phos"
              />
            </>
          )}

          {revealed && !hasIce && kind === 'cache' && (
            <g opacity={cacheClaimed ? 0.45 : 1}>
              <rect
                x="-7"
                y="-6"
                width="14"
                height="12"
                className="fill-none stroke-cyan"
                strokeWidth="1.2"
              />
              <path d="M-3 -6 V6" className="stroke-cyan" strokeWidth="1" />
              <circle cx="3" cy="0" r="1.6" className="fill-cyan" />
            </g>
          )}

          {revealed && !hasIce && cluster > 0 && (
            <polygon points={CLUSTER_POINTS} className="hex-cluster" />
          )}

          {!revealed && frontier && iceAhead && (
            <path
              d="M0 -5.5 L5.5 4.5 H-5.5 Z"
              fill="none"
              stroke={affordable ? 'rgba(255,180,84,0.95)' : 'rgba(255,180,84,0.4)'}
              strokeWidth="1.2"
            />
          )}

          {!revealed && frontier && !iceAhead && (
            <path
              d="M-4 0 H4 M0 -4 V4"
              stroke={affordable ? 'rgba(107,255,142,0.9)' : 'rgba(107,255,142,0.35)'}
              strokeWidth="1"
            />
          )}

          {!revealed && frontier && deepKind && (
            <text
              textAnchor="middle"
              y="13"
              fontSize="7.5"
              fill={ICE_DEFINITIONS[deepKind].color}
              stroke="rgba(7,17,15,0.9)"
              strokeWidth="1.6"
              paintOrder="stroke"
              style={{ letterSpacing: '0.06em' }}
            >
              {ICE_DEFINITIONS[deepKind].code}
            </text>
          )}

          {selected && !targeted && (
            <circle
              r={HEX_SIZE * 0.78}
              className="fill-none stroke-phos"
              strokeWidth="1"
              opacity="0.55"
            />
          )}
        </g>
      </g>
      <title>{title}</title>
    </g>
  )
})

interface FloatItem {
  key: string
  x: number
  y: number
  text: string
  crit?: boolean
  hostile?: boolean
}

interface ShotItem {
  key: string
  x: number
  y: number
}

function RingLadder({ rings, activeRing }: { rings: RingView[]; activeRing: number }) {
  return (
    <div className="grid grid-cols-7 gap-px border-b border-line bg-line">
      {rings
        .filter((ring) => ring.ring > 0)
        .map((ring) => {
          const ratio = ring.total > 0 ? ring.revealed / ring.total : 0
          const active = ring.ring === activeRing
          return (
            <div
              key={ring.ring}
              className={`min-w-0 px-0.5 py-1.5 sm:px-1.5 ${active ? 'bg-panel-2' : 'bg-panel'}`}
            >
              <div className="flex flex-col gap-0.5 text-[11px] tracking-[0.02em] sm:flex-row sm:items-baseline sm:justify-between sm:tracking-[0.08em]">
                <span
                  className={
                    active ? 'text-phos' : ring.complete ? 'text-phos-dim' : 'text-dim'
                  }
                >
                  {ringLabel(ring.ring)}
                </span>
                <span className="truncate text-dim">
                  {ring.revealed}/{ring.total}
                  {ring.iceAlive > 0 && (
                    <span className="ml-0.5 text-ember">◭{ring.iceAlive}</span>
                  )}
                </span>
              </div>
              <div className="mt-1 h-[3px] bg-line">
                <div
                  className={`h-full ${ring.iceAlive > 0 ? 'bg-ember' : ring.complete ? 'bg-phos-dim' : 'bg-phos'}`}
                  style={{ width: `${Math.round(ratio * 100)}%` }}
                />
              </div>
            </div>
          )
        })}
    </div>
  )
}

export function RadarCanvas() {
  const snapshot = useGameStore((state) => state.snapshot)
  const scanTile = useGameStore((state) => state.scanTile)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [floats, setFloats] = useState<FloatItem[]>([])
  const [shots, setShots] = useState<ShotItem[]>([])
  const [banner, setBanner] = useState<{ id: number; text: string } | null>(null)
  const seenPulse = useRef(0)
  const seenHit = useRef(0)
  const seenRing = useRef(0)

  const gridBounds = useMemo(
    () => gridPixelBounds(snapshot.gridRadius, HEX_SIZE),
    [snapshot.gridRadius],
  )

  // Cadrage : la zone révélée plus un anneau de marge, jamais la grille entière.
  const zoomRing = useMemo(() => {
    let revealed = 0
    for (const tile of snapshot.tiles) {
      if (tile.revealed && tile.ring > revealed) revealed = tile.ring
    }
    return Math.min(snapshot.gridRadius, Math.max(2, revealed + 1))
  }, [snapshot.tiles, snapshot.gridRadius])

  const zoomBounds = useMemo(() => gridPixelBounds(zoomRing, HEX_SIZE), [zoomRing])

  const selected = useMemo(
    () => snapshot.tiles.find((tile) => tile.revealed && tile.key === selectedKey) ?? null,
    [snapshot.tiles, selectedKey],
  )

  const handleSelect = useCallback((key: string) => setSelectedKey(key), [])
  const handleScan = useCallback(
    (key: string) => {
      scanTile(key)
    },
    [scanTile],
  )

  const viewBoxTarget = useMemo<ViewBox>(
    () => [
      zoomBounds.minX - ZOOM_PADDING,
      zoomBounds.minY - ZOOM_PADDING,
      zoomBounds.width + ZOOM_PADDING * 2,
      zoomBounds.height + ZOOM_PADDING * 2,
    ],
    [zoomBounds],
  )
  const viewBox = useSmoothViewBox(viewBoxTarget)
    .map((value) => value.toFixed(1))
    .join(' ')

  // Balayage, ondes et réticule restent à l'intérieur de la grille.
  const sweepRadius = Math.min(gridBounds.width, gridBounds.height)
  const scanCostLabel = formatDecimal(snapshot.scanCost)
  const cooling = snapshot.scanCooldownRemaining > 0
  const selectedDefinition =
    selected && selected.kind ? NODE_DEFINITIONS[selected.kind] : null

  // Nombres flottants : uniquement quand une impulsion révèle des nœuds productifs.
  useEffect(() => {
    const pulse = snapshot.lastPulse
    if (!pulse || pulse.id === seenPulse.current) return
    seenPulse.current = pulse.id

    const gains = snapshot.tiles.filter(
      (tile) => pulse.revealed.includes(tile.key) && tile.production.gt(0),
    )
    if (gains.length === 0) return

    const items: FloatItem[] = gains.slice(0, 8).map((tile) => {
      const { x, y } = axialToPixel(tile, HEX_SIZE)
      return {
        key: `pulse-${pulse.id}-${tile.key}`,
        x,
        y: y - HEX_SIZE * 0.3,
        text: `+${formatDecimal(tile.production)}`,
      }
    })

    setFloats((current) => [...current, ...items].slice(-20))
  }, [snapshot.lastPulse, snapshot.tiles])

  // Dégâts flottants + trait de tir vers l'hexagone ciblé.
  useEffect(() => {
    const hit = snapshot.combat.lastHit
    if (!hit || hit.serial === seenHit.current) return
    seenHit.current = hit.serial

    if (hit.source === 'enemy') {
      setFloats((current) =>
        [
          ...current,
          {
            key: `hit-${hit.serial}`,
            x: 0,
            y: -HEX_SIZE * 0.6,
            text: `−${hit.amount} INT`,
            hostile: true,
          },
        ].slice(-20),
      )
      return
    }

    const tile = snapshot.tiles.find((entry) => entry.key === hit.key)
    if (!tile) return
    const { x, y } = axialToPixel(tile, HEX_SIZE)
    setFloats((current) =>
      [
        ...current,
        {
          key: `hit-${hit.serial}`,
          x,
          y: y - HEX_SIZE * 0.55,
          text: `${hit.amount}`,
          crit: hit.crit,
        },
      ].slice(-20),
    )
    setShots((current) => [...current, { key: `shot-${hit.serial}`, x, y }].slice(-8))
  }, [snapshot.combat.lastHit, snapshot.tiles])

  // Bandeau d'objectif quand un anneau est bouclé.
  useEffect(() => {
    const event = snapshot.lastRingClear
    if (!event || event.serial === seenRing.current) return
    seenRing.current = event.serial
    setBanner({
      id: event.serial,
      text:
        event.ring > snapshot.maxRing
          ? 'SECTEUR ENTIÈREMENT SÉCURISÉ'
          : event.ring === snapshot.maxRing
            ? `ANNEAU ${ringLabel(event.ring)} · NOYAU EXPOSÉ`
            : `ANNEAU ${ringLabel(event.ring)} DÉVERROUILLÉ`,
    })
    const timeout = setTimeout(() => setBanner(null), 2400)
    return () => clearTimeout(timeout)
  }, [snapshot.lastRingClear, snapshot.maxRing])

  const activeRing = snapshot.rings.find((ring) => ring.ring === snapshot.activeRing)
  const target = snapshot.combat.target
  const focusIce = selected?.ice ?? (selected ? null : target)
  const focusRing = focusIce
    ? (snapshot.tiles.find((tile) => tile.key === focusIce.key)?.ring ?? 0)
    : 0
  const blocked = snapshot.combat.blocked

  const objectiveText = snapshot.allRevealed
    ? 'Secteur entièrement sécurisé. Les modules noyau restent disponibles.'
    : blocked > 0
      ? `${blocked} hex verrouillés par des pare-feux. Détruisez les ICE de ${ringLabel(
          snapshot.activeRing,
        )} pour poursuivre la cartographie.`
      : `Objectif : cartographier ${ringLabel(snapshot.activeRing)} — ${
          activeRing?.revealed ?? 0
        }/${activeRing?.total ?? 0} hex${
          activeRing && activeRing.iceAlive > 0
            ? ` · ${activeRing.iceAlive} ICE actifs`
            : ''
        }.`

  return (
    <section className="panel flex min-h-0 flex-[1.55] flex-col overflow-hidden lg:h-full lg:flex-none">
      <header className="panel-head py-1.5">
        <span>
          <span className="text-phos">[</span> RADAR <span className="text-phos">/</span> SONDE{' '}
          <span className="text-phos">]</span>
        </span>
        <span className="tabular-nums">
          {snapshot.allRevealed
            ? 'GRILLE COMPLÈTE'
            : blocked > 0
              ? `${blocked} VERROUILLÉS · ◭`
              : `${snapshot.frontierCount} CIBLES · ◈ ${scanCostLabel}`}
        </span>
      </header>

      <RingLadder rings={snapshot.rings} activeRing={snapshot.activeRing} />

      <div className="radar-stage radar-crt relative flex min-h-0 flex-1 items-stretch overflow-hidden">
        <div className="relative h-full w-full">
          <svg
            viewBox={viewBox}
            className="block h-full w-full"
            role="img"
            aria-label="Grille hexagonale tactique organisée en anneaux"
          >
            <rect
              x={gridBounds.minX - ZOOM_PADDING}
              y={gridBounds.minY - ZOOM_PADDING}
              width={gridBounds.width + ZOOM_PADDING * 2}
              height={gridBounds.height + ZOOM_PADDING * 2}
              fill="#0a1a16"
              onClick={() => setSelectedKey(null)}
            />

            {Array.from({ length: snapshot.maxRing }, (_, index) => (
              <circle
                key={index}
                cx="0"
                cy="0"
                // Guides d'anneau : calés sur l'espacement vertical des hexagones,
                // donc toujours contenus dans la grille (pas d'arc coupé au bord).
                r={HEX_SIZE * (1.5 * (index + 1) + 0.35)}
                fill="none"
                stroke="#1d3d33"
                strokeWidth="1"
                strokeDasharray="3 7"
              />
            ))}
            <line
              x1="0"
              y1={-sweepRadius / 2}
              x2="0"
              y2={sweepRadius / 2}
              stroke="#1d3d33"
              strokeWidth="1"
            />
            <line
              x1={-sweepRadius / 2}
              y1="0"
              x2={sweepRadius / 2}
              y2="0"
              stroke="#1d3d33"
              strokeWidth="1"
            />

            <g className="pointer-events-none">
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 0 0"
                to="360 0 0"
                dur="9s"
                repeatCount="indefinite"
              />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={-(sweepRadius / 2)}
                stroke="rgba(107,255,142,0.55)"
                strokeWidth="1"
              />
              <path
                d={`M 0 0 L 0 ${-(sweepRadius / 2)} A ${sweepRadius / 2} ${
                  sweepRadius / 2
                } 0 0 1 ${((sweepRadius / 2) * Math.sin(Math.PI / 9)).toFixed(2)} ${(
                  -(sweepRadius / 2) * Math.cos(Math.PI / 9)
                ).toFixed(2)} Z`}
                fill="rgba(107,255,142,0.08)"
              />
            </g>

            {snapshot.tiles.map((tile) => (
              <HexCell
                key={tile.key}
                tileKey={tile.key}
                q={tile.q}
                r={tile.r}
                ring={tile.ring}
                revealed={tile.revealed}
                kind={tile.kind}
                frontier={tile.frontier}
                affordable={snapshot.scanAffordable}
                selected={tile.key === selectedKey}
                targeted={tile.key === target?.key}
                productionLabel={
                  tile.revealed && tile.kind ? formatDecimal(tile.production) : ''
                }
                scanCostLabel={scanCostLabel}
                iceHp={tile.ice?.hp ?? 0}
                iceMaxHp={tile.ice?.maxHp ?? 0}
                iceBoss={tile.ice?.boss ?? false}
                iceKind={tile.ice?.kind ?? null}
                iceName={tile.ice?.name ?? ''}
                iceAhead={tile.iceAhead}
                iceColor={tile.ice ? ICE_DEFINITIONS[tile.ice.kind].color : EMBER}
                deepKind={tile.iceAheadKind}
                cluster={tile.cluster}
                cacheClaimed={tile.cacheClaimed}
                onSelect={handleSelect}
                onScan={handleScan}
              />
            ))}

            {shots.map((shot) => (
              <g key={shot.key} className="pointer-events-none">
                <line
                  x1="0"
                  y1="0"
                  x2={shot.x.toFixed(1)}
                  y2={shot.y.toFixed(1)}
                  stroke={EMBER}
                  strokeWidth="1.1"
                  className="shot-line"
                />
                <circle
                  cx={shot.x.toFixed(1)}
                  cy={shot.y.toFixed(1)}
                  r="3"
                  fill="none"
                  stroke={EMBER}
                  strokeWidth="1"
                  className="shot-line"
                />
              </g>
            ))}

            {snapshot.lastPulse && (
              <g key={snapshot.lastPulse.id} className="pointer-events-none">
                <circle cx="0" cy="0" r="8" fill="none" stroke="#6bff8e" strokeWidth="2">
                  <animate
                    attributeName="r"
                    from="8"
                    to={(sweepRadius / 2).toFixed(0)}
                    dur="1.1s"
                    fill="freeze"
                  />
                  <animate attributeName="opacity" from="0.7" to="0" dur="1.1s" fill="freeze" />
                </circle>
                <circle cx="0" cy="0" r="8" fill="none" stroke="#6bff8e" strokeWidth="1">
                  <animate
                    attributeName="r"
                    from="8"
                    to={(sweepRadius / 2).toFixed(0)}
                    dur="1.1s"
                    begin="0.16s"
                    fill="freeze"
                  />
                  <animate
                    attributeName="opacity"
                    from="0.4"
                    to="0"
                    dur="1.1s"
                    begin="0.16s"
                    fill="freeze"
                  />
                </circle>
              </g>
            )}

            {floats.map((item) => (
              <text
                key={item.key}
                x={item.x.toFixed(1)}
                y={item.y.toFixed(1)}
                textAnchor="middle"
                className={`float-num${item.crit ? ' float-crit' : ''}${
                  item.hostile ? ' float-enemy' : ''
                }`}
              >
                {item.text}
              </text>
            ))}
          </svg>

          <div className="pointer-events-none absolute left-3 top-3 space-y-1 text-[12px] uppercase tracking-[0.14em] text-mute">
            <p>
              <span className="text-phos">●</span> nœud
            </p>
            <p>
              <span className="text-phos">◌</span> front
            </p>
            <p>
              <span className="text-ember">◭</span> pare-feu
            </p>
            <p>
              <span className="text-cyan">▣</span> cache
            </p>
          </div>

          <div className="pointer-events-none absolute right-3 top-3 w-32 text-right">
            <p className="text-[11px] uppercase tracking-[0.14em] text-mute">
              auto {snapshot.pulseInterval.toFixed(1)}s
            </p>
            <div className="mt-1 h-[3px] bg-line">
              <div
                className="h-full bg-phos-dim"
                style={{ width: `${Math.round(snapshot.autoProgress * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-mute">
              {snapshot.allRevealed
                ? 'terminé'
                : cooling
                  ? `recharge ${snapshot.scanCooldownRemaining.toFixed(1)}s`
                  : 'sonde prête'}
            </p>
          </div>

          {banner && (
            <div
              key={banner.id}
              className="ring-banner pointer-events-none absolute left-1/2 top-10 -translate-x-1/2 border border-phos bg-void px-3 py-1 text-[12px] uppercase tracking-[0.2em] text-phos"
            >
              {banner.text}
            </div>
          )}
        </div>
      </div>

      <SkillBar compact />

      <footer className="flex min-h-[46px] items-center justify-between gap-3 border-t border-line px-3.5 py-1.5">
        {focusIce ? (
          <>
            <div className="min-w-0">
              <p className="text-[12px] uppercase tracking-[0.16em] text-mute">
                {focusIce.code} · annexe {focusRing} ·{' '}
                {focusIce.boss ? 'noyau de secteur' : ICE_DEFINITIONS[focusIce.kind].label}
              </p>
              <p className="truncate text-[14px] text-ember">
                {focusIce.name} · NIV {focusIce.level}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[16px] tabular-nums text-ember">
                {focusIce.hp}
                <span className="text-[11px] text-dim"> / {focusIce.maxHp} PV</span>
              </p>
              <p className="text-[11px] uppercase tracking-[0.12em] text-mute">
                ◈ {focusIce.xp} XP · riposte {focusIce.damage}
              </p>
            </div>
          </>
        ) : selected && selectedDefinition ? (
          <>
            <div className="min-w-0">
              <p className="text-[12px] uppercase tracking-[0.16em] text-mute">
                {selectedDefinition.code} · annexe {selected.ring} · {selectedDefinition.label}
                {selected.cluster > 0 ? ` · grappe +${selected.cluster}` : ''}
              </p>
              <p className="truncate text-[13px] text-mute">{selectedDefinition.description}</p>
            </div>
            <div className="shrink-0 text-right">
              {selected.kind === 'cache' ? (
                <p className="text-[13px] uppercase tracking-[0.12em] text-cyan">
                  {selected.cacheClaimed ? 'coffre ouvert' : 'coffre scellé'}
                </p>
              ) : (
                <p className="text-[16px] tabular-nums text-phos">
                  +{formatDecimal(selected.production)}
                  <span className="ml-1 text-[10px] text-dim">T/S</span>
                </p>
              )}
              <p className="text-[11px] uppercase tracking-[0.12em] text-mute">
                rendement ×{formatDecimal(snapshot.rings[selected.ring].yieldMultiplier)}
              </p>
            </div>
          </>
        ) : selected ? (
          <div>
            <p className="text-[12px] uppercase tracking-[0.16em] text-mute">
              secteur vide · annexe {selected.ring}
            </p>
            <p className="text-[13px] text-mute">Aucun nœud exploitable sur cet hexagone.</p>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <Crosshair className="mt-0.5 h-4 w-4 shrink-0 text-phos-dim" strokeWidth={1.6} />
            <p className="text-[13px] leading-relaxed text-mute">{objectiveText}</p>
          </div>
        )}
      </footer>
    </section>
  )
}
