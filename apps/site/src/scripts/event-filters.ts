// Filter buttons on /events/upcoming/ and /events/past/. Each button shows
// one recurring series; "All events" clears the filter. The choice is kept in
// ?show= so a filtered list can be shared. Months with nothing left to show
// are hidden.

function applyFilter(root: HTMLElement, key: string): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-event-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.eventFilter === key));
  }
  for (const row of root.querySelectorAll<HTMLElement>('[data-event-series]')) {
    row.hidden = key !== '' && row.dataset.eventSeries !== key;
  }
  for (const month of root.querySelectorAll<HTMLElement>('[data-event-month]')) {
    month.hidden = month.querySelector('[data-event-series]:not([hidden])') === null;
  }
}

function setUp(): void {
  const root = document.querySelector<HTMLElement>('[data-slot="events-body"]');
  const filters = root?.querySelector<HTMLElement>('[data-event-filters]');
  if (!root || !filters) return;

  const url = new URL(window.location.href);
  const initial = url.searchParams.get('show') ?? '';
  const known = filters.querySelector(`[data-event-filter="${CSS.escape(initial)}"]`);
  applyFilter(root, known ? initial : '');

  filters.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-event-filter]');
    if (!button) return;
    const key = button.dataset.eventFilter ?? '';
    applyFilter(root, key);
    const next = new URL(window.location.href);
    if (key) next.searchParams.set('show', key);
    else next.searchParams.delete('show');
    window.history.replaceState(null, '', next);
  });
}

setUp();
