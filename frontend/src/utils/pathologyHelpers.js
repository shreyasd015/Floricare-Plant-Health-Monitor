export function resolvePathologyTone(item) {
  const raw = (item?.category_key || item?.category || '').trim().toLowerCase()
  if (
    item?.is_healthy ||
    raw === 'healthy' ||
    raw.includes('स्वस्थ') ||
    raw.includes('ಆರೋಗ್ಯ') ||
    raw.includes('निरोगी')
  ) {
    return 'healthy'
  }
  if (
    raw.includes('oomycete') ||
    raw.includes('ओमाइसीट') ||
    raw.includes('ಓಮೈಸೀಟ್')
  ) {
    return 'oomycete'
  }
  if (
    raw.includes('bacter') ||
    raw.includes('जीवाण') ||
    raw.includes('ಬ್ಯಾಕ್ಟೀರಿಯಾ')
  ) {
    return 'bacterial'
  }
  if (
    raw.includes('viral') ||
    raw.includes('virus') ||
    raw.includes('विषाणु') ||
    raw.includes('ವೈರಸ್')
  ) {
    return 'viral'
  }
  return 'fungal'
}
