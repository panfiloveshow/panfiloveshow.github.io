(() => {
  const normalizedPath = window.location.pathname.length > 1
    ? window.location.pathname.replace(/\/+$/, '')
    : window.location.pathname;
  const publicPages = new Set(["/","/features","/pricing","/marketplaces","/about","/advertising","/analytics-marketplaces","/articles","/articles/platform-economy-law","/articles/reduce-drr","/articles/wildberries-supply","/articles/wildberries-unit-economics","/authors/danil-zubarev","/calculators","/calculators/abc-xyz","/calculators/break-even","/calculators/cost-price","/calculators/drr","/calculators/margin","/calculators/roi","/calculators/turnover","/calculators/unit-economics","/calculators/wildberries-logistics","/cases","/compare","/compare/cabinets","/compare/excel","/compare/external-analytics","/contacts","/glossary","/glossary/abc-analysis","/glossary/break-even","/glossary/buyout-rate","/glossary/conversion","/glossary/cost-price","/glossary/cpm-cpc-cpo","/glossary/drr","/glossary/fbo-fbs","/glossary/lost-sales","/glossary/margin","/glossary/roi","/glossary/safety-stock","/glossary/turnover","/glossary/xyz-analysis","/methodology","/ozon","/reviews","/seo-cards","/supply-planning","/team","/unit-economics","/wildberries","/yandex-market","/privacy","/personal-data-consent"]);
  if (!publicPages.has(normalizedPath)) {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', 'noindex, nofollow');
  }
})();
