/* Search and subject filters for the curated Article Library. */
(() => {
  const grid = document.querySelector('.library-grid');
  const search = document.getElementById('librarySearch');
  const count = document.getElementById('libraryCount');
  const empty = document.getElementById('libraryEmpty');
  if (!grid || !search || !count || !empty) return;

  const cards = [...grid.querySelectorAll('.article-card')];
  const filters = [...document.querySelectorAll('[data-library-filter]')];
  let activeCategory = 'all';

  const normalise = (value) => String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();

  function applyFilters() {
    const query = normalise(search.value.trim());
    let visible = 0;

    cards.forEach((card) => {
      const categories = (card.dataset.category || '').split(/\s+/).filter(Boolean);
      const haystack = normalise(card.dataset.search || card.textContent);
      const matchesCategory = activeCategory === 'all' || categories.includes(activeCategory);
      const matchesQuery = !query || haystack.includes(query);
      const show = matchesCategory && matchesQuery;
      card.hidden = !show;
      if (show) visible += 1;
    });

    count.textContent = visible === cards.length
      ? `Showing all ${cards.length} articles`
      : `Showing ${visible} of ${cards.length} articles`;
    empty.hidden = visible !== 0;
    grid.dataset.filtered = String(visible !== cards.length);
  }

  filters.forEach((button) => {
    button.addEventListener('click', () => {
      activeCategory = button.dataset.libraryFilter || 'all';
      filters.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      applyFilters();
    });
  });

  search.addEventListener('input', applyFilters);
  applyFilters();
  document.documentElement.dataset.libraryReady = 'true';
})();
