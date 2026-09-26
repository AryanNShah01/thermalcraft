export const SHAPE_LABELS = { rectangular: 'House', dome: 'Dome', vault: 'Vault' };
export const REGION_LABELS = { ladakh: 'Ladakh', siachen: 'Siachen Glacier', spiti: 'Spiti Valley', kaza: 'Kaza' };
export const RATING_STYLES = {
  good: { color: '#3fb6c4', label: 'Strong' },
  fair: { color: '#e8a03f', label: 'Moderate' },
  poor: { color: '#e8664b', label: 'Weak' },
};

export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ANSYS scores are "% less heat lost per degree than an unimproved shelter",
// where 40%+ is a strong passive retrofit; the fast estimator uses its own
// older 30–96 scale.
export function scoreRating(score, source) {
  if (source === 'ansys-live') {
    if (score >= 40) return { word: 'Excellent', color: '#3fb6c4' };
    if (score >= 25) return { word: 'Good', color: '#4f8bf2' };
    if (score >= 10) return { word: 'Fair', color: '#e8a03f' };
    return { word: 'Needs work', color: '#e8664b' };
  }
  if (score >= 80) return { word: 'Excellent', color: '#3fb6c4' };
  if (score >= 65) return { word: 'Good', color: '#4f8bf2' };
  if (score >= 50) return { word: 'Fair', color: '#e8a03f' };
  return { word: 'Needs work', color: '#e8664b' };
}

export function materialNames(materialCombo, materials, customMaterial) {
  return (materialCombo || '')
    .split('+')
    .filter(Boolean)
    .map((id) =>
      id === 'custom' ? customMaterial?.name?.trim() || 'Custom material' : materials.find((m) => m.id === id)?.name || id
    );
}
