import type { AIOpponentProfile, AIDifficulty, HandSkinProfile } from './types';

export const HAND_SKINS: HandSkinProfile[] = [
  {
    id: 'warm',
    name: '내추럴 웜',
    subtitle: '자연스러운 따뜻한 피부톤',
    baseLight: '#F7D2B5',
    baseMid: '#E3AD87',
    baseDark: '#B97A56',
    palmShadow: '#A26646',
    creaseColor: '#8B5235',
    outlineColor: '#4E2A19',
    nailBase: '#FCE8DC',
    nailHighlight: '#FFFFFF',
    cuffColor: '#27272a',
    cuffAccent: '#f59e0b',
    accentColor: '#f59e0b',
    accessory: 'none',
  },
  {
    id: 'fair',
    name: '클린 페어',
    subtitle: '밝고 매끈한 실버 워치',
    baseLight: '#FFE5D4',
    baseMid: '#F1C2A6',
    baseDark: '#C98E70',
    palmShadow: '#B57B5E',
    creaseColor: '#996046',
    outlineColor: '#583324',
    nailBase: '#FFF2EB',
    nailHighlight: '#FFFFFF',
    cuffColor: '#1e293b',
    cuffAccent: '#38bdf8',
    accentColor: '#38bdf8',
    accessory: 'watch',
  },
  {
    id: 'bronze',
    name: '골드 마스터',
    subtitle: '구릿빛 피부 & 황금 반지',
    baseLight: '#D89E74',
    baseMid: '#B9784E',
    baseDark: '#874F2F',
    palmShadow: '#734024',
    creaseColor: '#5D3119',
    outlineColor: '#361A0C',
    nailBase: '#EAD1BE',
    nailHighlight: '#FFF6EE',
    cuffColor: '#292524',
    cuffAccent: '#fbbf24',
    accentColor: '#fbbf24',
    accessory: 'ring',
  },
  {
    id: 'bandage',
    name: '무도가 테이핑',
    subtitle: '손목 붕대 감은 승부사',
    baseLight: '#F2C9A8',
    baseMid: '#D99E76',
    baseDark: '#AD6E48',
    palmShadow: '#965B3A',
    creaseColor: '#7D472B',
    outlineColor: '#422212',
    nailBase: '#F9E5D8',
    nailHighlight: '#FFFFFF',
    cuffColor: '#e7e5e4',
    cuffAccent: '#ef4444',
    accentColor: '#ef4444',
    accessory: 'bandage',
  },
  {
    id: 'cyber',
    name: '카본 글러브',
    subtitle: '네온 라인 전술 장갑',
    baseLight: '#52525b',
    baseMid: '#3f3f46',
    baseDark: '#27272a',
    palmShadow: '#18181b',
    creaseColor: '#09090b',
    outlineColor: '#09090b',
    nailBase: '#22d3ee',
    nailHighlight: '#cffafe',
    cuffColor: '#09090b',
    cuffAccent: '#22d3ee',
    accentColor: '#22d3ee',
    accessory: 'cyber',
  },
  {
    id: 'espresso',
    name: '딥 에스프레소',
    subtitle: '강렬한 딥톤 & 에메랄드',
    baseLight: '#9E6849',
    baseMid: '#7C4B31',
    baseDark: '#55301D',
    palmShadow: '#462515',
    creaseColor: '#361B0E',
    outlineColor: '#200E06',
    nailBase: '#D9B6A3',
    nailHighlight: '#F7E7DF',
    cuffColor: '#14532d',
    cuffAccent: '#34d399',
    accentColor: '#34d399',
    accessory: 'ring',
  },
];

export function getSkinById(id: string): HandSkinProfile {
  return HAND_SKINS.find((s) => s.id === id) || HAND_SKINS[0];
}

export const AI_OPPONENTS: Record<AIDifficulty, AIOpponentProfile> = {
  easy: {
    difficulty: 'easy',
    name: '동네 꼬마 민수',
    title: 'Lv.1 입문',
    skinId: 'fair',
    minStreak: 0,
    badgeColor: 'from-emerald-500 to-teal-600',
    description: '기본 규칙대로 가볍게 두는 친근한 상대',
  },
  normal: {
    difficulty: 'normal',
    name: '쉬는시간 짱 태호',
    title: 'Lv.2 중수',
    skinId: 'bandage',
    minStreak: 2,
    badgeColor: 'from-sky-500 to-blue-600',
    description: '한 손 아웃 각을 잘 보고 나누기도 영리하게 활용',
  },
  hard: {
    difficulty: 'hard',
    name: '손가락 도사 현진',
    title: 'Lv.3 고수',
    skinId: 'bronze',
    minStreak: 4,
    badgeColor: 'from-amber-500 to-orange-600',
    description: '5수 앞까지 수읽기하며 치밀하게 함정을 파는 고수',
  },
  master: {
    difficulty: 'master',
    name: '절대고수 사이버-X',
    title: 'Lv.4 신(神)',
    skinId: 'cyber',
    minStreak: 7,
    badgeColor: 'from-rose-500 to-fuchsia-600',
    description: '완전 탐색 미니맥스로 최적의 필승 수만 두는 최종 보스',
  },
};

export function getRankedOpponentForStreak(streak: number): AIOpponentProfile {
  if (streak >= 7) return AI_OPPONENTS.master;
  if (streak >= 4) return AI_OPPONENTS.hard;
  if (streak >= 2) return AI_OPPONENTS.normal;
  return AI_OPPONENTS.easy;
}

export function getTierNameFromStreak(streak: number): string {
  if (streak >= 10) return '손가락의 신';
  if (streak >= 7) return '그랜드마스터';
  if (streak >= 5) return '도사';
  if (streak >= 3) return '학교 짱';
  if (streak >= 1) return '도전자';
  return '입문';
}
