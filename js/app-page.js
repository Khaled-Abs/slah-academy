
    (function () {
      const btn = document.getElementById('themeToggle');
      if (!btn) return;
      const MOON = icon('moon', { size: 15, strokeWidth: 2 });
      const SUN = icon('sun', { size: 15, strokeWidth: 2 });
      const isDark = () => document.documentElement.classList.contains('dark-mode');
      const paint = () => {
        btn.innerHTML = isDark() ? SUN : MOON;
        btn.title = isDark() ? 'Mode clair' : 'Mode sombre';
      };
      paint();
      btn.addEventListener('click', () => {
        const dark = document.documentElement.classList.toggle('dark-mode');
        try { localStorage.setItem('slah_theme', dark ? 'dark' : 'light'); } catch (e) {}
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = dark ? '#121820' : '#FBF9F2';
        paint();
      });
    })();

    (function () {
      const sidebar = document.getElementById('sidebar');
      const btn = document.getElementById('sidebarCollapseBtn');
      if (!sidebar || !btn) return;
      const collapse = () => sidebar.classList.add('collapsed');
      const expand = () => sidebar.classList.remove('collapsed');
      let collapsed = localStorage.getItem('slah_sidebar_collapsed') === '1';
      const paint = () => {
        btn.setAttribute('aria-expanded', String(!collapsed));
        btn.setAttribute('aria-label', collapsed ? 'Développer la barre latérale' : 'Réduire la barre latérale');
        btn.title = collapsed ? 'Développer la barre latérale' : 'Réduire la barre latérale';
        btn.innerHTML = icon(collapsed ? 'chevron-right' : 'chevron-left', { size: 16, strokeWidth: 2 });
      };
      if (collapsed) collapse();
      paint();
      btn.addEventListener('click', () => {
        collapsed = !collapsed;
        if (collapsed) collapse(); else expand();
        try { localStorage.setItem('slah_sidebar_collapsed', collapsed ? '1' : '0'); } catch (e) {}
        paint();
      });
    })();

    // Icônes statiques Lucide (les autres sont rendues par render.js/app.js)
    (function () {
      if (typeof icon !== 'function') return;
      const paint = (selector, name, size, strokeWidth) => {
        const el = document.querySelector(selector);
        if (el) el.innerHTML = icon(name, { size, strokeWidth });
      };
      paint('#navToggle', 'menu', 20, 2);
      paint('.rail-item[data-rail-view="dashboard"]', 'layout-dashboard', 18);
      paint('.rail-item[data-rail-view="corbeille"]', 'trash-2', 18);
      paint('#railExpandHint', 'chevron-right', 18, 2);
      paint('#navPinBtn', 'chevron-left', 16, 2);
      paint('.btn-logout-icon', 'log-out', 15, 2);
    })();
  