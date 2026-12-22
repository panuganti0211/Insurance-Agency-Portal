const NOT_QUALIFIED_STYLE = {
  bg: '#F1F5F9',
  text: '#64748B',
  border: '#CBD5E1',
  accent: '#64748B',
  isQualified: false,
};

const CUSTOM_CLUB_STYLE = {
  bg: '#CCFBF1',
  text: '#115E59',
  border: '#5EEAD4',
  accent: '#0F766E',
  isQualified: true,
};

const PREDEFINED_CLUB_STYLES = {
  'rising star club': {
    bg: '#DCFCE7',
    text: '#166534',
    border: '#86EFAC',
    accent: '#166534',
    isQualified: true,
  },
  'bsm club': {
    bg: '#DBEAFE',
    text: '#1E40AF',
    border: '#93C5FD',
    accent: '#1E40AF',
    isQualified: true,
  },
  'dsm club': {
    bg: '#EDE9FE',
    text: '#5B21B6',
    border: '#C4B5FD',
    accent: '#5B21B6',
    isQualified: true,
  },
  'dy rm club': {
    bg: '#FFEDD5',
    text: '#9A3412',
    border: '#FDBA74',
    accent: '#9A3412',
    isQualified: true,
  },
  'rm club': {
    bg: '#FDE68A',
    text: '#854D0E',
    border: '#FCD34D',
    accent: '#854D0E',
    isQualified: true,
  },
  'rd club': {
    bg: '#102B42',
    text: '#FDE68A',
    border: '#0B1F30',
    accent: '#102B42',
    isQualified: true,
  },
};

export function normalizeClubName(clubName) {
  return String(clubName || '')
    .trim()
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ');
}

export function isAchievedClubName(clubName) {
  const key = normalizeClubName(clubName);
  return Boolean(
    key &&
      key !== 'no' &&
      key !== 'none' &&
      key !== 'not qualified' &&
      key !== 'not qualified yet'
  );
}

/**
 * Returns club-specific appearance tokens strictly for achieved clubs.
 * Never call for Target Club / unachieved eligibility styling.
 */
export function getClubAppearance(clubName) {
  if (!isAchievedClubName(clubName)) {
    return {
      ...NOT_QUALIFIED_STYLE,
      bgHex: NOT_QUALIFIED_STYLE.bg.slice(1),
      textHex: NOT_QUALIFIED_STYLE.text.slice(1),
      label: 'NO',
    };
  }

  const key = normalizeClubName(clubName);
  const matched = PREDEFINED_CLUB_STYLES[key] || CUSTOM_CLUB_STYLE;

  return {
    ...matched,
    bgHex: matched.bg.slice(1),
    textHex: matched.text.slice(1),
    label: String(clubName).trim(),
  };
}

export function getClubCellInlineStyle(clubName) {
  const appearance = getClubAppearance(clubName);
  return {
    backgroundColor: appearance.bg,
    color: appearance.text,
  };
}
