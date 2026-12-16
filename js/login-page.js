
  (function () {
    let configOk = true;
    try {
      initSupabase();
    } catch (error) {
      configOk = false;
      console.error(error);
    }

    const form = document.getElementById('loginForm');
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');

    function showError(message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      emailInput.setAttribute('aria-invalid', 'true');
      passwordInput.setAttribute('aria-invalid', 'true');
      const target = emailInput.value.trim() ? passwordInput : emailInput;
      target.focus();
    }

    function hideError() {
      errorEl.textContent = '';
      errorEl.hidden = true;
      emailInput.removeAttribute('aria-invalid');
      passwordInput.removeAttribute('aria-invalid');
    }

    // Already authenticated → go straight to the app
    // (?expired=1 means we were force-logged-out; wait for manual login)
    (async function () {
      if (configOk && !location.search.includes('expired')) {
        const session = await getSession();
        if (session) window.location.href = 'app.html';
      }
    })();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      if (!configOk) {
        showError('Configuration manquante. Vérifiez config.local.js.');
        return;
      }

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!email || !password) {
        showError('Email ou mot de passe incorrect.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Connexion…';

      const result = await login(email, password);
      if (result.ok) {
        window.location.href = 'app.html';
        return;
      }

      btn.disabled = false;
      btn.textContent = 'Se connecter';
      showError('Email ou mot de passe incorrect.');
    });

    // Theme toggle
    const themeBtn = document.getElementById('themeToggle');
    const MOON = icon('moon', { size: 17, strokeWidth: 2 });
    const SUN = icon('sun', { size: 17, strokeWidth: 2 });
    if (themeBtn) {
      const paintTheme = () => {
        themeBtn.innerHTML = document.documentElement.classList.contains('dark-mode') ? SUN : MOON;
        themeBtn.title = document.documentElement.classList.contains('dark-mode') ? 'Mode clair' : 'Mode sombre';
      };
      paintTheme();
      themeBtn.addEventListener('click', () => {
        const dark = document.documentElement.classList.toggle('dark-mode');
        try { localStorage.setItem('slah_theme', dark ? 'dark' : 'light'); } catch (e) {}
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = dark ? '#121820' : '#FBF9F2';
        paintTheme();
      });
    }
  })();
  