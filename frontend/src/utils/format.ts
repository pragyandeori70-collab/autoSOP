/** The server stores UTC times without a zone marker. */
const asDate = (iso: string) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);

export const formatDate = (iso?: string | null) => {
  if (!iso) return '-';
  return asDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (iso?: string | null) => {
  if (!iso) return 'Never';
  const d = asDate(iso);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/** A reasonable temporary password for the administrator to hand over. */
export const makePassword = () => {
  const words = ['maple', 'river', 'amber', 'cedar', 'harbor', 'violet', 'copper', 'meadow'];
  const word = words[Math.floor(Math.random() * words.length)];
  return `${word}-${Math.floor(1000 + Math.random() * 9000)}-${words[Math.floor(Math.random() * words.length)]}`;
};
