// Runs before the page is drawn, so people who chose light mode never see a dark flash
try { if (localStorage.getItem('ezpz-theme') === 'light') { document.documentElement.dataset.theme = 'light'; document.querySelector('meta[name=theme-color]').content = '#F3F0FB'; } } catch { /* storage blocked: stay dark */ }
