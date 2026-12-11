// Motor de filtros dependientes del catálogo Aladino.
// Se mantiene separado para poder probar la compatibilidad sin depender de la interfaz.
window.ALADINO_FILTERS = (() => {
  'use strict';

  const normalize = value => String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const searchableText = product => normalize([
    product.id,
    product.name,
    product.line,
    product.container,
    product.volume,
    product.category,
    product.note
  ].join(' '));

  const matchesSearch = (product, query) => {
    const normalizedQuery = normalize(query);
    return !normalizedQuery || searchableText(product).includes(normalizedQuery);
  };

  const unique = (products, key) => [...new Set(products.map(product => product[key]))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'es'));

  const searchPool = (products, filters) => products.filter(product => matchesSearch(product, filters.search));

  // El orden es intencional: Categoría -> Línea -> Presentación.
  // Cada nivel solo conserva una selección si existe dentro del nivel anterior.
  const reconcile = (products, filters) => {
    const next = {
      search: filters.search || '',
      category: filters.category || '',
      line: filters.line || '',
      volume: filters.volume || '',
      sort: filters.sort || 'catalog'
    };

    const bySearch = searchPool(products, next);
    if (next.category && !bySearch.some(product => product.category === next.category)) {
      next.category = '';
    }

    const byCategory = bySearch.filter(product => !next.category || product.category === next.category);
    if (next.line && !byCategory.some(product => product.line === next.line)) {
      next.line = '';
    }

    const byLine = byCategory.filter(product => !next.line || product.line === next.line);
    if (next.volume && !byLine.some(product => product.volume === next.volume)) {
      next.volume = '';
    }

    return next;
  };

  const getOptions = (products, filters) => {
    const valid = reconcile(products, filters);
    const bySearch = searchPool(products, valid);
    const byCategory = bySearch.filter(product => !valid.category || product.category === valid.category);
    const byLine = byCategory.filter(product => !valid.line || product.line === valid.line);

    return {
      categories: unique(bySearch, 'category'),
      lines: unique(byCategory, 'line'),
      volumes: unique(byLine, 'volume')
    };
  };

  const filterProducts = (products, filters) => {
    const valid = reconcile(products, filters);
    return products.filter(product =>
      matchesSearch(product, valid.search) &&
      (!valid.category || product.category === valid.category) &&
      (!valid.line || product.line === valid.line) &&
      (!valid.volume || product.volume === valid.volume)
    );
  };

  return { normalize, matchesSearch, reconcile, getOptions, filterProducts };
})();
