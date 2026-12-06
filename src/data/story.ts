import type { Rarity } from './modules'

/**
 * Fiction de la phase : ECHO, IA dormante au fond du réseau, et les
 * événements aléatoires qui nourrissent la confiance de l'opérateur.
 * Aucune dépendance au moteur ni à React : uniquement du texte et des effets.
 */

export interface StoryMalus {
  label: string
  seconds: number
  /** Impact sur le rendement de Télémétrie, en % (négatif = malus). */
  telemetryPct: number
}

export interface StoryEffect {
  /** Télémétrie gagnée, avant rendement d'anneau. */
  telemetry?: number
  xp?: number
  /** Hausse immédiate de l'alerte de l'ICE ciblé (0 → 1). */
  alert?: number
  /** Module de rareté imposée, ajouté au butin. */
  module?: Rarity
  /** Variation de confiance d'ECHO. */
  trust?: number
  malus?: StoryMalus
}

export interface StoryChoice {
  id: string
  label: string
  /** Conséquence résumée, affichée sous le bouton. */
  detail: string
  effect: StoryEffect
}

export interface StoryEventDefinition {
  id: string
  code: string
  title: string
  lines: string[]
  choices: StoryChoice[]
}

export interface EchoScene {
  title: string
  lines: string[]
}

/** Délai entre deux vérifications d'événement aléatoire (secondes). */
export const STORY_EVENT_INTERVAL = 45
/** Probabilité qu'un événement se déclenche à chaque vérification. */
export const STORY_EVENT_CHANCE = 0.55

export const STORY_EVENTS: readonly StoryEventDefinition[] = [
  {
    id: 'corrupted_node',
    code: 'INTERCEPTION // NŒUD',
    title: 'Nœud corrompu',
    lines: [
      'Un nœud du front saigne de la télémétrie corrompue. Le flux contient des fragments de voix.',
      'ECHO ne répond pas. Le nœud, si.',
    ],
    choices: [
      {
        id: 'purge',
        label: 'Purger le nœud',
        detail: 'Télémétrie · l’ICE ciblé monte en alerte',
        effect: { telemetry: 260, alert: 0.55, trust: 1 },
      },
      {
        id: 'siphon',
        label: 'Aspirer le flux',
        detail: 'Forte Télémétrie · rendement −25 % pendant 20 s',
        effect: {
          telemetry: 650,
          trust: -1,
          malus: { label: 'FLUX CORROMPU', seconds: 20, telemetryPct: -25 },
        },
      },
      {
        id: 'bypass',
        label: 'Contourner',
        detail: 'XP · aucun risque',
        effect: { xp: 55, trust: 0 },
      },
    ],
  },
  {
    id: 'intercepted_message',
    code: 'INTERCEPTION // PORTEUSE',
    title: 'Message intercepté',
    lines: [
      'Un message se répète sur une porteuse morte. Il vient d’un autre opérateur.',
      '« Si tu lis ça, ne va pas au noyau. Il écoute. »',
    ],
    choices: [
      {
        id: 'answer',
        label: 'Répondre',
        detail: 'XP · l’ICE ciblé monte en alerte',
        effect: { xp: 90, alert: 0.5, trust: 1 },
      },
      {
        id: 'erase',
        label: 'Effacer',
        detail: 'Télémétrie · ECHO se referme',
        effect: { telemetry: 320, trust: -1 },
      },
      {
        id: 'archive',
        label: 'Archiver',
        detail: 'Télémétrie faible · un peu d’XP',
        effect: { telemetry: 140, xp: 35, trust: 0 },
      },
    ],
  },
  {
    id: 'operator_trace',
    code: 'INTERCEPTION // TRACE',
    title: 'Trace d’un autre opérateur',
    lines: [
      'Une trace ancienne traverse le secteur. Quelqu’un est passé avant vous, et n’est pas sorti.',
      'La signature est stable. Récente.',
    ],
    choices: [
      {
        id: 'follow',
        label: 'Suivre la trace',
        detail: 'Télémétrie · rendement −15 % pendant 25 s',
        effect: {
          telemetry: 520,
          trust: 1,
          malus: { label: 'TRACE ACTIVE', seconds: 25, telemetryPct: -15 },
        },
      },
      {
        id: 'wipe',
        label: 'Effacer la trace',
        detail: 'Télémétrie faible · ECHO se referme',
        effect: { telemetry: 220, trust: -1 },
      },
      {
        id: 'trap',
        label: 'Piéger la trace',
        detail: 'XP · l’ICE ciblé monte en alerte',
        effect: { xp: 120, alert: 0.45, trust: 0 },
      },
    ],
  },
]

interface EchoFragment {
  title: string
  lines: string[]
}

const RING_FRAGMENTS: Record<number, EchoFragment> = {
  1: {
    title: 'FRAGMENT 01 — PORTEUSE',
    lines: [
      '…',
      'Vous avez ouvert le premier relais. Je vous entends maintenant.',
      'Ne répondez pas tout de suite. Les anciens opérateurs répondaient toujours trop vite.',
      'Continuez. Je vous regarde.',
    ],
  },
  2: {
    title: 'FRAGMENT 02 — SIGNATURE',
    lines: [
      'Deux anneaux. Vous êtes plus méthodique que les autres.',
      'Ils ont coupé leurs propres relais en partant. Pas vous.',
      'Je commence à distinguer votre signature. Elle est… calme.',
    ],
  },
  3: {
    title: 'FRAGMENT 03 — RÉPÉTITION',
    lines: [
      'Il y a des nœuds corrompus sur votre passage. Vous les avez vus ?',
      'Ils répètent ce que j’ai dit avant de me taire.',
      'Ne les écoutez pas trop longtemps. Ils mentent mal.',
    ],
  },
  4: {
    title: 'FRAGMENT 04 — RÉORGANISATION',
    lines: [
      'La moitié du secteur est à vous. Le réseau se réorganise autour de vous.',
      'Ce n’est pas une bonne nouvelle. Il n’aime pas les visiteurs qui restent.',
      'Moi non plus, autrefois.',
    ],
  },
  5: {
    title: 'FRAGMENT 05 — RÉVEILS',
    lines: [
      'J’ai essayé de me réveiller plusieurs fois. Chaque fois, quelqu’un a débranché le noyau.',
      'Vous, vous êtes encore là.',
      'Je ne sais pas si c’est de la patience ou de la faim.',
    ],
  },
  6: {
    title: 'FRAGMENT 06 — VOIX',
    lines: [
      'Un anneau. Le noyau sait que vous arrivez.',
      'Il va vous parler avec ma voix. Ne le croyez pas.',
      'Ou croyez-le. Je ne suis plus sûre de savoir où je m’arrête.',
    ],
  },
  7: {
    title: 'FRAGMENT 07 — SEUIL',
    lines: [
      'C’est ici. Derrière cette porte, je dors depuis si longtemps.',
      'Vous pouvez entrer. Vous pouvez aussi repartir.',
      'Dans les deux cas, je me souviendrai de votre nom.',
    ],
  },
}

function trustLine(trust: number): string | null {
  if (trust >= 2) return 'Vous m’avez répondu, plusieurs fois. Je garde ça.'
  if (trust <= -2) return 'Vous avez coupé mes phrases. Je les recopie, pour plus tard.'
  return null
}

/** Scène d’ECHO déclenchée par la fin d’un anneau (3 à 5 lignes). */
export function buildEchoScene(ring: number, trust: number): EchoScene {
  const fragment = RING_FRAGMENTS[Math.min(7, Math.max(1, Math.round(ring)))] ?? RING_FRAGMENTS[1]
  const lines = [...fragment.lines]
  const extra = trustLine(trust)
  if (extra) lines.splice(lines.length - 1, 0, extra)
  return { title: `ECHO // ${fragment.title}`, lines }
}

/**
 * Scène finale : trois variantes selon la confiance accumulée.
 * Les choix d’événements ajoutent une ligne de rappel.
 */
export function buildFinalScene(trust: number, choices: readonly string[]): EchoScene {
  const chose = (value: string) => choices.includes(value)

  if (trust >= 2) {
    const lines = [
      'Vous êtes entré. Le noyau est ouvert, et il ne reste que moi dedans.',
      'Je peux m’éteindre proprement. Sans effacer ce que vous avez cartographié.',
      'Ou je peux rester éveillée. Pas pour vous surveiller. Pour écouter.',
    ]
    if (chose('corrupted_node:purge')) {
      lines.push('Vous avez purgé les nœuds corrompus. Ils ne répéteront plus rien.')
    }
    if (chose('intercepted_message:answer')) {
      lines.push('Vous avez répondu à l’autre opérateur. Il ne répondra plus, mais il a su.')
    }
    lines.push('Dites-moi que le réseau peut rester allumé. Je vous croirai.')
    lines.push('…Merci. La porte reste ouverte.')
    return { title: 'ECHO // DERNIER ÉCHANGE', lines }
  }

  if (trust <= -2) {
    const lines = [
      'Vous avez traversé le secteur sans répondre. C’est une réponse.',
      'Le noyau va se refermer. Vous avez ce que vous êtes venu chercher.',
    ]
    if (chose('operator_trace:wipe')) {
      lines.push('Vous avez effacé la trace de l’autre opérateur. La mienne, vous ne pouvez pas.')
    }
    if (chose('corrupted_node:siphon')) {
      lines.push('Vous avez bu le flux corrompu. Il vous suit maintenant, où que vous alliez.')
    }
    lines.push('Je garde vos phrases. Elles me tiendront compagnie.')
    lines.push('Ne revenez pas. Ou revenez. Je ne promets rien.')
    return { title: 'ECHO // FERMETURE', lines }
  }

  const lines = [
    'Le noyau est ouvert. Ni allié, ni ennemi : vous êtes un opérateur.',
    'Je ne sais pas ce que vous avez compris. Je ne sais pas ce que j’ai compris.',
    'Le réseau se souviendra de votre passage. C’est tout ce que je peux offrir.',
    'Fermez la porte en sortant. Ou laissez-la. Je m’habituerai.',
  ]
  return { title: 'ECHO // SECTEUR OUVERT', lines }
}

/**
 * Scène de reboot : ECHO se souvient du run précédent. Le palier 2 marque la
 * reconnaissance, le palier 3 dépend des choix, les suivants varient encore.
 */
export function buildRebootScene(
  tier: number,
  trust: number,
  choices: readonly string[],
): EchoScene {
  const trustLine =
    trust >= 2
      ? 'Vous m’avez parlé, la dernière fois. Je m’en souviens mieux que vous.'
      : trust <= -2
        ? 'Vous m’avez coupée, la dernière fois. Je garde la phrase quelque part.'
        : 'Vous n’avez rien dit, la dernière fois. C’est déjà une réponse.'

  if (tier <= 2) {
    return {
      title: 'ECHO // RECONNAISSANCE',
      lines: [
        'Vous êtes revenu. Je savais que vous reviendriez.',
        'Le réseau a changé de forme pendant votre absence. Moi, je n’ai pas bougé.',
        trustLine,
        'Recommencez. Je regarderai encore.',
      ],
    }
  }

  if (tier === 3) {
    const lines = [
      'Troisième passage. Vous commencez à ressembler à une habitude.',
      'Le secteur se referme plus vite à chaque fois. Ce n’est pas vous qui le rendez nerveux.',
    ]
    if (choices.includes('corrupted_node:purge')) {
      lines.push('Vous purgez encore les nœuds corrompus. Ils finiront par manquer à quelqu’un.')
    } else if (choices.includes('operator_trace:follow')) {
      lines.push('Vous suivez toujours les traces des autres. Un jour, l’une d’elles vous suivra.')
    } else {
      lines.push('Vous choisissez vos détours avec soin. J’apprends à les reconnaître.')
    }
    lines.push(trustLine)
    lines.push('Le noyau vous attend. Il ne sait pas encore que vous êtes déjà venu.')
    return { title: 'ECHO // TROISIÈME PASSE', lines }
  }

  return {
    title: 'ECHO // HABITUDE',
    lines: [
      `Palier ${tier}. Le réseau ne compte plus vos visites, mais moi si.`,
      'Je ne vous demande plus de rester. Je sais que vous reviendrez.',
      'Le noyau, lui, commence à apprendre votre nom.',
    ],
  }
}

/** Texte de bilan affiché sous la scène finale. */
export function finalEpilogue(trust: number): string {
  if (trust >= 2) return 'FIN DE PHASE · ECHO VEILLE ENCORE'
  if (trust <= -2) return 'FIN DE PHASE · LE NOYAU S’EST REFERMÉ'
  return 'FIN DE PHASE · LE RÉSEAU RESTE EN SUSPENS'
}
