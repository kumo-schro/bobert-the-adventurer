// The outline pictograms on the adventure menu use a 24-unit grid.
const paths = {
  resume: 'M6 4L20 12 6 20Z',
  save: 'M4 3H16L21 8V21H3V3ZM8 3V9H15V3M8 21V14H16V21',
  map: 'M2 6L9 3 15 6 22 3V18L15 21 9 18 2 21ZM9 3V18M15 6V21',
  weapons: 'M8 13L18 3H21V6L11 16M5 10L14 19M9.5 14.5L4 20M2 18L6 22',
  guide: 'M12 6Q8 2 2 4V19Q8 17 12 21Q16 17 22 19V4Q16 2 12 6V21',
  look: 'M8 3L2 6 4 12 7 11V21H17V11L20 12 22 6 16 3Q12 9 8 3Z',
  help: 'M9 9C9 4 17 5 15 10L12 13V14M12 17V17.1M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12',
  controls: 'M7 6H17Q20 6 21 12L22 17Q22 22 16 16H8Q2 22 2 17L3 12Q4 6 7 6ZM6 11H10M8 9V13M16 12V12.1M18 10V10.1',
  performance: 'M3 20V15H6V20ZM11 20V10H14V20ZM19 20V4H22V20Z',
  retry: 'M3 4V10H9M3 10A9 9 0 1 1 4 17',
};

export function menuIcon(name) {
  return `<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true" fill="${name === 'resume' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
}
