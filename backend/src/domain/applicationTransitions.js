export const applicationTransitions = Object.freeze({
  Applied: ['Screening'],
  Screening: ['Interview', 'Rejected'],
  Interview: ['Selected', 'Rejected'],
  Selected: ['Offered', 'Rejected'],
  Offered: ['Hired', 'Declined'],
  Hired: [], Rejected: [], Declined: []
});
export function canTransition(from, to) {
  return Boolean(applicationTransitions[from]?.includes(to));
}
