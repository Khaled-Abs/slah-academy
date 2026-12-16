
    let calendar = null;
    let editingId = null;
    let pendingStart = null;
    let selectedCouleur = '#4C8DFF';
    let editorReturnFocus = null;

    const PALETTE = [
      { hex: '#4C8DFF', nom: 'Séance' },
      { hex: '#17B26A', nom: 'Vert' },
      { hex: '#FF6B6B', nom: 'Rouge' },
      { hex: '#F7A93A', nom: 'Ambre' },
      { hex: '#B15CFF', nom: 'Violet' },
      { hex: '#12B8B0', nom: 'Turquoise' }
    ];
    const DEFAULT_COULEUR = '#4C8DFF';

    const editorEl = document.getElementById('eventEditor');
    const editorTitle = document.getElementById('editorTitle');
    const editorStart = document.getElementById('editorStart');
    const editorError = document.getElementById('editorError');
    const editorDelete = document.getElementById('editorDelete');
    const editorLabel = document.getElementById('editorLabel');
    const paletteEl = document.getElementById('palette');

    function showToast(message, type) {
      const t = document.getElementById('toast');
      t.textContent = message;
      t.className = 'toast show' + (type === 'error' ? ' error' : '');
      t.setAttribute('role', type === 'error' ? 'alert' : 'status');
      clearTimeout(t._timer);
      t._timer = setTimeout(() => { t.className = 'toast'; }, 3000);
    }

    function eventTextColor(hex) {
      return hex.toUpperCase() === '#F7A93A' ? '#14151A' : '#FFFFFF';
    }

    function buildPalette() {
      paletteEl.innerHTML = PALETTE.map((c) =>
        `<button type="button" class="swatch${c.hex === selectedCouleur ? ' sel' : ''}" data-hex="${c.hex}" aria-label="${c.nom}" aria-pressed="${c.hex === selectedCouleur}" title="${c.nom}" style="background:${c.hex}"></button>`
      ).join('');
    }

    paletteEl.addEventListener('click', (e) => {
      const sw = e.target.closest('.swatch');
      if (!sw) return;
      selectedCouleur = sw.dataset.hex;
      buildPalette();
      const selected = paletteEl.querySelector('.swatch[aria-pressed="true"]');
      if (selected) selected.focus();
    });

    function fmtDate(value) {
      try {
        return new Date(value).toLocaleString('fr-FR', {
          weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
        });
      } catch (e) { return String(value); }
    }

    function openEditor(options) {
      if (editorEl.hidden) editorReturnFocus = document.activeElement;
      editingId = options.id || null;
      pendingStart = options.start || null;
      selectedCouleur = options.couleur || DEFAULT_COULEUR;
      buildPalette();
      editorTitle.value = options.title || '';
      editorLabel.textContent = options.id ? 'Modifier la séance' : 'Nouvelle séance';
      editorStart.textContent = options.start ? 'Début : ' + fmtDate(options.start) : '';
      editorError.hidden = true;
      editorDelete.hidden = !options.id;
      editorEl.hidden = false;
      editorTitle.focus();
    }

    function closeEditor() {
      editorEl.hidden = true;
      editingId = null;
      pendingStart = null;
      const back = editorReturnFocus;
      editorReturnFocus = null;
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
      else {
        const addBtn = document.getElementById('quickAddBtn');
        if (addBtn) addBtn.focus();
      }
    }

    function isAuthRedirect(error) {
      return !!(error && error.redirecting);
    }

    async function refreshEvents() {
      const note = document.getElementById('loadingNote');
      try {
        const rows = await getSessions();
        if (!calendar) return;
        calendar.removeAllEvents();
        rows.forEach((r) => calendar.addEvent(toFcEvent(r)));
        note.textContent = rows.length ? '' : 'Aucune séance enregistrée — cliquez sur le planning pour en créer une.';
      } catch (error) {
        console.error(error);
        note.textContent = '';
        if (!isAuthRedirect(error)) showToast(error.message || 'Erreur lors du chargement.', 'error');
      }
    }

    function toFcEvent(row) {
      const c = row.couleur || DEFAULT_COULEUR;
      return {
        id: row.id,
        title: row.titre,
        start: row.debut,
        end: row.fin,
        backgroundColor: c,
        borderColor: c,
        textColor: eventTextColor(c)
      };
    }

    function handleDateClick(info) {
      openEditor({ start: info.dateStr });
    }

    function handleEventClick(info) {
      openEditor({
        id: info.event.id,
        title: info.event.title,
        start: info.event.start ? info.event.start.toISOString() : null,
        couleur: info.event.backgroundColor
      });
    }

    async function handleEventDrop(info) { await persistTiming(info); }
    async function handleEventResize(info) { await persistTiming(info); }

    async function persistTiming(info) {
      try {
        await updateSession(info.event.id, {
          debut: info.event.start.toISOString(),
          fin: info.event.end ? info.event.end.toISOString() : null
        });
        showToast('Horaires mis à jour.', 'ok');
      } catch (error) {
        console.error(error);
        info.revert();
        if (!isAuthRedirect(error)) showToast('Erreur — horaires non enregistrés.', 'error');
      }
    }

    async function saveEditor() {
      const titre = editorTitle.value.trim();
      if (!titre) {
        editorError.textContent = 'Le titre est obligatoire.';
        editorError.hidden = false;
        return;
      }

      const saveBtn = document.getElementById('editorSave');
      saveBtn.disabled = true;

      try {
        if (editingId) {
          await updateSession(editingId, { titre, couleur: selectedCouleur });
          const ev = calendar.getEventById(editingId);
          if (ev) {
            ev.setProp('title', titre);
            ev.setProp('backgroundColor', selectedCouleur);
            ev.setProp('borderColor', selectedCouleur);
            ev.setProp('textColor', eventTextColor(selectedCouleur));
          }
          showToast('Séance modifiée.', 'ok');
        } else {
          let debutIso = pendingStart;
          if (debutIso && /^\d{4}-\d{2}-\d{2}$/.test(debutIso)) debutIso += 'T08:00:00';
          if (!debutIso) debutIso = new Date().toISOString();
          const debut = new Date(debutIso);
          const fin = new Date(debut.getTime() + 60 * 60 * 1000).toISOString();
          const row = await addSession({ titre, debut: debut.toISOString(), fin, couleur: selectedCouleur });
          calendar.addEvent(toFcEvent(row));
          document.getElementById('loadingNote').textContent = '';
          showToast('Séance ajoutée.', 'ok');
        }
        closeEditor();
      } catch (error) {
        console.error(error);
        if (!isAuthRedirect(error)) showToast(error.message || 'Erreur — réessayez.', 'error');
      } finally {
        saveBtn.disabled = false;
      }
    }

    async function deleteEditing() {
      if (!editingId) return;
      const id = editingId;
      try {
        await deleteSessionRow(id);
        const ev = calendar.getEventById(id);
        if (ev) ev.remove();
        closeEditor();
        showToast('Séance supprimée.', 'ok');
      } catch (error) {
        console.error(error);
        if (!isAuthRedirect(error)) showToast(error.message || 'Erreur — réessayez.', 'error');
      }
    }

    async function quickAdd() {
      const input = document.getElementById('quickTitle');
      const titre = input.value.trim();
      if (!titre) { input.focus(); return; }
      try {
        const now = new Date();
        now.setMinutes(0, 0, 0);
        const fin = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
        const row = await addSession({ titre, debut: now.toISOString(), fin, couleur: DEFAULT_COULEUR });
        calendar.addEvent(toFcEvent(row));
        document.getElementById('loadingNote').textContent = '';
        input.value = '';
        showToast('Séance ajoutée.', 'ok');
      } catch (error) {
        console.error(error);
        if (!isAuthRedirect(error)) showToast(error.message || 'Erreur — réessayez.', 'error');
      }
    }

    document.addEventListener('DOMContentLoaded', async function () {
      try {
        initSupabase();
      } catch (error) {
        console.error(error);
        window.location.href = 'index.html';
        return;
      }

      const session = await getSession();
      if (!session) { window.location.href = 'index.html'; return; }

      const calendarEl = document.getElementById('calendar');
      calendar = new FullCalendar.Calendar(calendarEl, {
        initialView: 'timeGridWeek',
        editable: true,
        locale: 'fr',
        firstDay: 1,
        slotMinTime: '06:00:00',
        slotMaxTime: '22:00:00',
        slotDuration: '00:30:00',
        slotLabelInterval: '01:00',
        slotLabelFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
        eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
        headerToolbar: {
          left: 'prev,next today',
          center: 'title',
          right: 'timeGridWeek,timeGridDay,dayGridMonth'
        },
        allDaySlot: false,
        events: [],
        eventClick: handleEventClick,
        dateClick: handleDateClick,
        eventDrop: handleEventDrop,
        eventResize: handleEventResize
      });
      calendar.render();

      document.getElementById('editorSave').addEventListener('click', saveEditor);
      document.getElementById('editorDelete').addEventListener('click', deleteEditing);
      document.getElementById('editorCancel').addEventListener('click', closeEditor);
      document.getElementById('quickAddBtn').addEventListener('click', quickAdd);
      document.getElementById('quickTitle').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); quickAdd(); }
      });
      editorTitle.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveEditor();
        if (e.key === 'Escape') closeEditor();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !editorEl.hidden) closeEditor();
      });

      await refreshEvents();
    });

    // Theme toggle
    (function () {
      const btn = document.getElementById('themeToggle');
      if (!btn) return;
      const MOON = icon('moon', { size: 15, strokeWidth: 2 });
      const SUN = icon('sun', { size: 15, strokeWidth: 2 });
      const backIcon = document.querySelector('.back-icon');
      if (backIcon) backIcon.innerHTML = icon('arrow-left', { size: 15, strokeWidth: 2 });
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
  