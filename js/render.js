/* js/render.js — all DOM rendering functions */

function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function statutLabel(statut) {
  switch (statut) {
    case 'paye': return 'payé';
    case 'impaye': return 'impayé';
    case 'partiel': return 'partiel';
    default: return 'non renseigné';
  }
}

function renderSidebar(activeNiveau, activeClasse, view) {
  const nav = document.getElementById('sideNav');
  if (!nav) return;
  const activeView = view || (activeNiveau == null ? 'dashboard' : 'classe');

  let i = 0;
  const step = () => ` style="--i:${i++}"`;

  let html = `<div class="nav-section"${step()}>Vue d\u2019ensemble</div>`;
  html += `<button${step()} class="nav-item ${activeView === 'dashboard' ? 'active' : ''}" data-view="dashboard"${activeView === 'dashboard' ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon('layout-dashboard', { size: 16 })}</span>Tableau de bord</button>`;
  html += `<button${step()} class="nav-item ${activeView === 'corbeille' ? 'active' : ''}" data-view="corbeille"${activeView === 'corbeille' ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon('trash-2', { size: 16 })}</span>Corbeille</button>`;
  html += `<div class="nav-divider"${step()}></div>`;
  html += `<div class="nav-section"${step()}>Niveaux</div>`;

  STRUCTURE.forEach((group) => {
    const mono = RAIL_MONOS[group.niveau] || '•';
    const levelActive = activeView === 'classe' && activeNiveau === group.niveau;
    // Groupe niveau + classes : en barre réduite, un clic sur le monogramme
    // déplie les noms de classes juste en dessous.
    html += `<div class="nav-group${levelActive ? ' expanded' : ''}">`;
    html += `<button${step()} type="button" class="nav-item nav-level-btn${levelActive ? ' active' : ''}" data-level="${esc(group.niveau)}" aria-label="Voir les classes — ${esc(group.niveau)}" title="Voir les classes — ${esc(group.niveau)}">${esc(mono)}<span class="nav-level-caret" aria-hidden="true">${icon('chevron-right', { size: 11, strokeWidth: 2 })}</span></button>`;
    html += `<div class="nav-level"${step()}>${icon('folder', { size: 12 })} ${esc(group.niveau)}</div>`;
    group.classes.forEach((classe) => {
      const active = activeView === 'classe' && activeNiveau === group.niveau && activeClasse === classe;
      html += `<button${step()} class="nav-item nav-classe ${active ? 'active' : ''}" data-niveau="${esc(group.niveau)}" data-classe="${esc(classe)}" title="${esc(group.niveau)} — ${esc(classe)}"${active ? ' aria-current="page"' : ''}>${esc(classe)}</button>`;
    });
    html += `</div>`;
  });

  nav.innerHTML = html;
}

const RAIL_MONOS = {
  '7ème Primaire': '7P',
  '8ème Primaire': '8P',
  '9ème Primaire': '9P',
  '1ère Secondaire': '1S',
  '2ème Secondaire': '2S',
  '3ème Secondaire': '3S',
  'Bac': 'BAC'
};

function renderIconRail(activeNiveau, activeView) {
  const holder = document.getElementById('railLevels');
  if (!holder) return;
  const dashBtn = document.querySelector('.icon-rail [data-rail-view="dashboard"]');
  if (dashBtn) {
    dashBtn.classList.toggle('active', activeView === 'dashboard');
    if (activeView === 'dashboard') dashBtn.setAttribute('aria-current', 'page');
    else dashBtn.removeAttribute('aria-current');
  }
  const trashBtn = document.querySelector('.icon-rail [data-rail-view="corbeille"]');
  if (trashBtn) {
    trashBtn.classList.toggle('active', activeView === 'corbeille');
    if (activeView === 'corbeille') trashBtn.setAttribute('aria-current', 'page');
    else trashBtn.removeAttribute('aria-current');
  }
  holder.innerHTML = STRUCTURE.map((group) => {
    const active = activeNiveau === group.niveau;
    const mono = RAIL_MONOS[group.niveau] || '•';
    return `<button type="button" class="rail-item rail-mono${active ? ' active' : ''}" data-rail-niveau="${esc(group.niveau)}" aria-label="${esc(mono)} — ${esc(group.niveau)}" aria-haspopup="true" aria-expanded="false"${active ? ' aria-current="page"' : ''}>${mono}</button>`;
  }).join('');
}

function renderEmptyState(container, message, isSuccess = false) {
  container.innerHTML = `<div class="empty-state${isSuccess ? ' success' : ''}">${esc(message)}</div>`;
}

const NOTE_SVG = icon('file-text', { size: 11, strokeWidth: 2 });

function buildAlertTable(rows, kind) {
  let emptyMsg;
  if (kind === 'partial') emptyMsg = '<div class="empty-state">Aucun paiement partiel en attente.</div>';
  else if (kind === 'risk') emptyMsg = '<div class="empty-state">Aucun élève à surveiller — tout est en ordre.</div>';
  else emptyMsg = `<div class="empty-state success">${icon('circle-check', { size: 14 })} Aucun retard de paiement détecté.</div>`;
  if (!rows.length) return emptyMsg;
  let html = `<div class="table-wrap"><table class="student-table dashboard-table">
      <thead><tr><th>Niveau</th><th>Classe</th><th>Élève</th><th>Contact</th><th>Mois</th><th>Action</th></tr></thead>
      <tbody>`;
  rows.forEach((s) => {
    const mois = kind === 'partial'
      ? MOIS_ORDER.filter((m) => s.paiements[m] === 'partiel')
      : moisImpayes(s.paiements);
    const chipCls = kind === 'partial' ? 'chip-mois chip-partiel' : 'chip-mois';
    const chips = mois.map((m) => `<span class="${chipCls}">${esc(moisLabel(m))}</span>`).join('');
    const wa = s.computed.whatsapp
      ? `<a class="btn-icon btn-wa" href="${esc(s.computed.whatsapp)}" target="_blank" rel="noopener" aria-label="Ouvrir WhatsApp" title="WhatsApp">${icon('message-circle', { size: 15 })}</a>`
      : '';
    const noteHtml = s.note ? `<span class="cell-note">${NOTE_SVG}<span>${esc(s.note)}</span></span>` : '';
    html += `<tr data-niveau="${esc(s.niveau)}" data-classe="${esc(s.classe)}" data-student-id="${esc(s.id)}">
        <td>${esc(s.niveau)}</td><td>${esc(s.classe)}</td><td>${esc(s.nomComplet)}${noteHtml}</td>
        <td class="mono">${esc(s.contactParent)}</td><td>${chips}</td><td>${wa}</td>
      </tr>`;
  });
  return html + '</tbody></table></div>';
}

/* Horloge du tableau de bord — heure et date locales, mises à jour à la minute. */
const DASH_WEEKDAY_FMT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const DASH_DATE_FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
let dashClockTimer = null;

function dashClockParts(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return {
    time,
    weekday: DASH_WEEKDAY_FMT.format(now),
    date: DASH_DATE_FMT.format(now),
    datetime: `${isoDate}T${time}`,
    isoDate
  };
}

function startDashClock() {
  if (dashClockTimer) clearTimeout(dashClockTimer);
  const paint = () => {
    const timeEl = document.getElementById('dashClockTime');
    if (!timeEl) { dashClockTimer = null; return; }
    const now = new Date();
    const clock = dashClockParts(now);
    timeEl.textContent = clock.time;
    timeEl.dateTime = clock.datetime;
    const weekdayEl = document.getElementById('dashClockWeekday');
    if (weekdayEl) weekdayEl.textContent = clock.weekday;
    const dateEl = document.getElementById('dashClockDate');
    if (dateEl) {
      dateEl.textContent = clock.date;
      dateEl.dateTime = clock.isoDate;
    }
    // Se recale juste après le changement de minute (pas de dérive du timer).
    dashClockTimer = setTimeout(paint, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 100);
  };
  paint();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && document.getElementById('dashClockTime')) startDashClock();
});

function renderDashboard(data, stats) {
  const main = document.getElementById('mainContent');
  if (!main) return;

  const moisCourant = moisCourantKey();
  const clock = dashClockParts();
  const { lateStudents, riskStudents, partialStudents } = data;

  const badgeFor = (n, kind) => {
    const base = kind === 'partial' ? 'count-info' : (kind === 'risk' ? 'count-warn' : '');
    return ('count-badge ' + base + (n ? '' : ' count-zero')).trim();
  };

  main.innerHTML = `
    <header class="page-header dash-header">
      <div class="dash-title">
        <h1>Tableau de bord</h1>
        <p class="subtitle">Suivi des paiements — SLAH Academy</p>
      </div>
      <div class="dash-tools">
        <div class="dash-clock">
          <time class="dash-clock-time" id="dashClockTime" datetime="${clock.datetime}">${clock.time}</time>
          <span class="dash-clock-rule" aria-hidden="true"></span>
          <span class="dash-clock-date">
            <span class="dash-clock-weekday" id="dashClockWeekday">${esc(clock.weekday)}</span>
            <time class="dash-clock-day" id="dashClockDate" datetime="${clock.isoDate}">${esc(clock.date)}</time>
          </span>
        </div>
        <div class="dash-actions">
          <a class="btn btn-ghost" href="calendar.html" target="_blank" rel="noopener">${icon('calendar-days', { size: 15 })} Calendrier</a>
          <span class="year-wrap">
            <button type="button" class="btn btn-ghost" id="yearPill" aria-expanded="false" aria-controls="yearMenu" aria-haspopup="true">${icon('graduation-cap', { size: 15 })} ${esc(ANNEE)} ${icon('chevron-down', { size: 13 })}</button>
            <div class="year-menu" id="yearMenu" hidden></div>
          </span>
        </div>
      </div>
    </header>

    <section class="stats-grid dash-stats">
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-accent" aria-hidden="true">${icon('users', { size: 19 })}</span><span class="stat-label">Élèves inscrits</span></div>
        <div class="stat-value">${stats.totalStudents}</div>
        <div class="stat-foot">Saison ${esc(ANNEE)}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-retard" aria-hidden="true">${icon('triangle-alert', { size: 19 })}</span><span class="stat-label">En retard</span></div>
        <div class="stat-value${lateStudents.length ? ' val-retard' : ''}">${lateStudents.length}</div>
        <div class="stat-foot">${lateStudents.length ? '2 mois impayés consécutifs' : 'Aucun retard'}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-warn" aria-hidden="true">${icon('eye', { size: 19 })}</span><span class="stat-label">À risque</span></div>
        <div class="stat-value${riskStudents.length ? ' val-warn' : ''}">${riskStudents.length}</div>
        <div class="stat-foot">${riskStudents.length ? '1 mois impayé · à surveiller' : 'Tout est en ordre'}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-violet" aria-hidden="true">${icon('wallet', { size: 19 })}</span><span class="stat-label">Paiements partiels</span></div>
        <div class="stat-value${partialStudents.length ? ' val-violet' : ''}">${partialStudents.length}</div>
        <div class="stat-foot">élèves concernés</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-month" aria-hidden="true">${icon('calendar', { size: 19 })}</span><span class="stat-label">Mois en cours</span></div>
        <div class="stat-value val-mois">${esc(moisLabel(moisCourant))}</div>
        <div class="stat-foot">Mois scolaire actuel</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><span class="stat-icon ic-paye" aria-hidden="true">${icon('target', { size: 19 })}</span><span class="stat-label">Ponctualité</span></div>
        <div class="stat-value val-paye">${stats.onTimeRate}%</div>
        <div class="stat-foot">${stats.paidThisMonth}/${stats.totalStudents} payés · dernier mois saisi</div>
      </div>
    </section>

    <section class="card table-card">
      <div class="table-card-title">${icon('triangle-alert', { size: 15 })} Élèves en retard de paiement<span class="${badgeFor(lateStudents.length, 'late')}">${lateStudents.length}</span></div>
      ${buildAlertTable(lateStudents, 'late')}
    </section>

    <section class="card table-card">
      <div class="table-card-title">${icon('eye', { size: 15 })} Élèves à surveiller<span class="${badgeFor(riskStudents.length, 'risk')}">${riskStudents.length}</span></div>
      ${buildAlertTable(riskStudents, 'risk')}
    </section>

    <section class="card table-card">
      <div class="table-card-title">${icon('wallet', { size: 15 })} Paiements partiels<span class="${badgeFor(partialStudents.length, 'partial')}">${partialStudents.length}</span></div>
      ${buildAlertTable(partialStudents, 'partial')}
    </section>`;

  startDashClock();

  const retards = main.querySelectorAll('.dashboard-table tbody tr');
  retards.forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.btn-icon')) return;
      navigateTo('classe', row.dataset.niveau, row.dataset.classe, row.dataset.studentId);
    });
  });
}

function renderSummaryBar(students) {
  const el = document.getElementById('summaryBar');
  if (!el) return;
  const moisCourant = moisCourantKey();
  let payes = 0, impayes = 0, retards = 0;
  students.forEach((s) => {
    if (s.paiements[moisCourant] === 'paye') payes++;
    else if (s.paiements[moisCourant] === 'impaye') impayes++;
    if (s.computed.hasRetard) retards++;
  });
  el.innerHTML = `
    <div class="summary-item summary-payes"><div class="summary-value">${payes}</div><div class="summary-label">Payés ce mois</div></div>
    <div class="summary-item summary-impayes"><div class="summary-value">${impayes}</div><div class="summary-label">Impayés ce mois</div></div>
    <div class="summary-item summary-retard"><div class="summary-value">${retards}</div><div class="summary-label">En retard</div></div>
    <div class="summary-item summary-mois"><div class="summary-value">${esc(moisLabel(moisCourant))}</div><div class="summary-label">Mois actuel</div></div>`;
}

function renderClasseView(niveau, classe, students, highlightId) {
  const main = document.getElementById('mainContent');
  if (!main) return;

  const nextNumero = students.reduce((max, s) => Math.max(max, s.numero || 0), 0) + 1;

  let thead = '<thead><tr>'
    + '<th class="col-num">#</th>'
    + '<th class="col-nom">Nom complet</th>'
    + '<th class="col-contact">Contact</th>'
    + '<th class="col-wa">WhatsApp</th>';
  MOIS_ORDER.forEach((mois) => {
    thead += `<th class="col-mois"><span>${esc(MOIS_COURTS[mois])}</span><button type="button" class="th-mark" data-mois="${mois}" title="Classe entière « payé » en ${esc(moisLabel(mois))}" aria-label="Marquer toute la classe payée en ${esc(moisLabel(mois))}">${icon('check', { size: 11, strokeWidth: 2.4 })}</button></th>`;
  });
  thead += '<th class="col-note">Note</th><th class="col-payes">Payés</th><th class="col-retard">Retard</th><th class="col-actions">Actions</th></tr></thead>';

  main.innerHTML = `
    <header class="page-header">
      <div>
        <h1>${esc(niveau)}\u00A0— ${esc(classe)}</h1>
        <p class="subtitle">${students.length} élèves · Année ${esc(ANNEE)}</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-ghost" id="btnBackDashboard">Tableau de bord</button>
        <span class="report-wrap">
          <button type="button" class="btn btn-ghost" id="btnReport" aria-expanded="false" aria-controls="reportMenu" aria-haspopup="true">${icon('file-text', { size: 15 })} Rapport ${icon('chevron-down', { size: 13 })}</button>
          <div class="report-menu" id="reportMenu" hidden>
            <button type="button" class="report-item" data-report-action="print">${icon('printer', { size: 15 })} Imprimer</button>
            <button type="button" class="report-item" data-report-action="csv">${icon('download', { size: 15 })} Exporter CSV</button>
          </div>
        </span>
        <button class="btn btn-primary" id="btnAddStudent" aria-expanded="false" aria-controls="addPanel">${icon('plus', { size: 15, strokeWidth: 2 })} Ajouter un élève</button>
      </div>
    </header>

    <div id="addPanelContainer"></div>
    <div id="summaryBar" class="summary-bar"></div>

    <div class="search-bar">
      <span class="search-icon" aria-hidden="true">${icon('search', { size: 15, strokeWidth: 2 })}</span>
      <input type="search" id="studentSearch" placeholder="Rechercher un élève…" autocomplete="off" aria-label="Rechercher un élève">
      <button type="button" class="search-clear" id="searchClear" aria-label="Effacer la recherche" hidden>${icon('x', { size: 14, strokeWidth: 2 })}</button>
      <span class="search-hint" id="searchHint" role="status" aria-live="polite"></span>
    </div>

    <section class="card table-card">
      <div class="table-wrap">
        <table class="student-table" id="studentTable">${thead}
          <tbody></tbody>
        </table>
      </div>
    </section>`;

  const tbody = main.querySelector('#studentTable tbody');
  if (tbody) {
    students.forEach((s) => tbody.appendChild(renderStudentRow(s)));
    if (!students.length) renderEmptyTable();
  }

  renderAddPanel(niveau, classe, nextNumero);
  renderSummaryBar(students);

  if (highlightId) {
    const row = main.querySelector(`#studentTable tr[data-student-id="${highlightId}"]`);
    if (row) {
      row.classList.add('row-highlight');
      row.scrollIntoView({ behavior: 'auto', block: 'center' });
      setTimeout(() => row.classList.remove('row-highlight'), 3000);
    }
  }
}

function renderStudentRow(student) {
  const tr = document.createElement('tr');
  tr.dataset.studentId = student.id;
  tr.draggable = true;
  if (student.computed.hasRetard) tr.classList.add('row-retard');
  else if (student.computed.moisPayes === MOIS_ORDER.length) tr.classList.add('row-complet');

  const payesClass = student.computed.moisPayes === MOIS_ORDER.length
    ? 'payes-ok'
    : (student.computed.moisPayes < 5 ? 'payes-warn' : 'payes-default');

  const wa = student.computed.whatsapp
    ? `<a class="btn-icon btn-wa" href="${esc(student.computed.whatsapp)}" target="_blank" rel="noopener" aria-label="Ouvrir WhatsApp" title="WhatsApp">${icon('message-circle', { size: 15 })}</a>`
    : '';

  let cells = `<td class="col-num">${student.numero || ''}</td>`;
  const nomLabel = `Modifier le nom — ${student.nomComplet}`;
  const contactLabel = `Modifier le contact — ${student.contactParent || 'aucun'}`;
  const noteLabel = `Modifier la note — ${student.note || 'aucune'}`;
  cells += `<td class="col-nom"><span class="editable-cell" data-field="nomComplet" tabindex="0" role="button" aria-label="${esc(nomLabel)}" title="Cliquez pour modifier">${esc(student.nomComplet)}</span></td>`;
  cells += `<td class="col-contact"><span class="editable-cell mono" data-field="contactParent" tabindex="0" role="button" aria-label="${esc(contactLabel)}" title="Cliquez pour modifier">${esc(student.contactParent)}</span></td>`;
  cells += `<td class="col-wa">${wa}</td>`;

  MOIS_ORDER.forEach((mois) => {
    const statut = student.paiements[mois] || '';
    const title = `${moisLabel(mois)} — ${statutLabel(statut)}`;
    cells += `<td class="col-mois"><button class="statut-chip ${statutClass(statut)}" data-student-id="${student.id}" data-mois="${mois}" data-statut="${statut}" title="${esc(title)}" aria-label="${esc(title)}">${statutGlyph(statut)}</button></td>`;
  });

  cells += `<td class="col-note"><span class="editable-cell" data-field="note" tabindex="0" role="button" aria-label="${esc(noteLabel)}" title="${esc(student.note || 'Cliquez pour ajouter une note')}">${esc(student.note || '')}</span></td>`;
  cells += `<td class="col-payes"><span class="payes-count ${payesClass}">${student.computed.moisPayes}/10</span></td>`;
  cells += `<td class="col-retard${student.computed.hasRetard ? ' has-retard' : ''}">${student.computed.hasRetard ? `<span class="retard-flag" role="img" aria-label="En retard">${icon('triangle-alert', { size: 13 })}</span>` : ''}</td>`;
  cells += `<td class="col-actions"><button type="button" class="btn-icon btn-allpaid" aria-label="Tout marquer payé — ${esc(student.nomComplet)}" title="Tout marquer payé">${icon('check-check', { size: 15 })}</button><button type="button" class="btn-icon btn-delete" aria-label="Mettre ${esc(student.nomComplet)} à la corbeille" title="Mettre à la corbeille">${icon('trash-2', { size: 15 })}</button><button type="button" class="drag-handle" aria-label="Réordonner ${esc(student.nomComplet)} — flèches haut et bas" title="Réordonner (flèches haut/bas)">${icon('grip-vertical', { size: 15 })}</button></td>`;

  tr.innerHTML = cells;
  return tr;
}

function appendStudentRow(student) {
  const tbody = document.querySelector('#studentTable tbody');
  if (tbody) tbody.appendChild(renderStudentRow(student));
}

function updateCell(studentId, mois, statut) {
  const chip = document.querySelector(`#studentTable .statut-chip[data-student-id="${studentId}"][data-mois="${mois}"]`);
  if (!chip) return;
  chip.className = `statut-chip ${statutClass(statut)}`;
  chip.textContent = statutGlyph(statut);
  chip.dataset.statut = statut;
  const label = `${moisLabel(chip.dataset.mois)} — ${statutLabel(statut)}`;
  chip.title = label;
  chip.setAttribute('aria-label', label);
}

function updateRowCell(row, student) {
  if (!row) return;
  const payesCell = row.querySelector('.payes-count');
  if (payesCell) {
    payesCell.classList.remove('payes-ok', 'payes-warn', 'payes-default');
    if (student.computed.moisPayes === MOIS_ORDER.length) payesCell.classList.add('payes-ok');
    else if (student.computed.moisPayes < 5) payesCell.classList.add('payes-warn');
    else payesCell.classList.add('payes-default');
    payesCell.textContent = `${student.computed.moisPayes}/10`;
  }
  const retardCell = row.querySelector('.col-retard');
  if (retardCell) {
    retardCell.classList.toggle('has-retard', student.computed.hasRetard);
    retardCell.innerHTML = student.computed.hasRetard ? `<span class="retard-flag">${icon('triangle-alert', { size: 13 })}</span>` : '';
  }
  const waCell = row.querySelector('.col-wa');
  if (waCell) {
    waCell.innerHTML = student.computed.whatsapp
      ? `<a class="btn-icon" href="${esc(student.computed.whatsapp)}" target="_blank" rel="noopener" aria-label="Ouvrir WhatsApp" title="WhatsApp">${icon('message-circle', { size: 15 })}</a>`
      : '';
  }
  row.classList.toggle('row-retard', student.computed.hasRetard);
  row.classList.toggle('row-complet', !student.computed.hasRetard && student.computed.moisPayes === MOIS_ORDER.length);
}

function renderAddPanel(niveau, classe, nextNumero) {
  const container = document.getElementById('addPanelContainer');
  if (!container) return;
  container.innerHTML = `
    <form class="add-panel card" id="addPanel" hidden aria-label="Ajouter un élève">
      <h2 class="add-title">Ajouter un élève — ${esc(niveau)} · ${esc(classe)}</h2>
      <label class="field"><span class="field-label">Numéro</span>
        <input type="number" id="addNumero" min="1" value="${nextNumero}">
      </label>
      <label class="field"><span class="field-label">Nom complet</span>
        <input type="text" id="addNom" required placeholder="Nom et prénom" autocomplete="off" aria-describedby="addError">
      </label>
      <label class="field"><span class="field-label">Contact parent</span>
        <input type="tel" id="addContact" placeholder="+216 55 000 000" autocomplete="off">
      </label>
      <div class="add-actions">
        <button type="submit" class="btn btn-primary" id="btnAddSubmit">Ajouter</button>
        <button type="button" class="btn btn-ghost" id="btnAddCancel">Annuler</button>
      </div>
      <div class="inline-error" id="addError" role="alert" hidden></div>
    </form>`;
}

function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  if (type === 'error') toast.setAttribute('role', 'alert');
  toast.innerHTML = '<span class="toast-dot" aria-hidden="true"></span><span class="toast-msg"></span>';
  toast.querySelector('.toast-msg').textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function renderYearOptions(menu, years, activeAnnee) {
  if (!menu) return;
  menu.innerHTML = years.map((y) =>
    `<button type="button" class="year-option${y === activeAnnee ? ' current' : ''}" data-annee="${esc(y)}">${esc(y)}</button>`
  ).join('');
}

function renderEmptyTable() {
  const tbody = document.querySelector('#studentTable tbody');
  if (tbody && !tbody.children.length) {
    const row = document.createElement('tr');
    row.innerHTML = `<td colspan="${10 + 8}" class="empty-cell" style="text-align:center;color:var(--ink-3);padding:32px;">Aucun élève dans cette classe.</td>`;
    tbody.appendChild(row);
  }
}

/* ---------- Corbeille ---------- */

function corbeilleActionsHtml() {
  return `<button type="button" class="btn-restore">${icon('rotate-ccw', { size: 14 })} Restaurer</button>
    <button type="button" class="btn-icon btn-permadelete" aria-label="Supprimer définitivement" title="Supprimer définitivement">${icon('trash-2', { size: 15 })}</button>`;
}

function renderCorbeilleView(deletedStudents) {
  const main = document.getElementById('mainContent');
  if (!main) return;

  const count = deletedStudents.length;
  const subtitle = count
    ? `${count} élève${count > 1 ? 's' : ''} supprimé${count > 1 ? 's' : ''} · restaurables à tout moment`
    : 'Aucun élève supprimé';

  let tableHtml;
  if (!count) {
    tableHtml = `<div class="empty-state success">${icon('circle-check', { size: 14 })} La corbeille est vide.</div>`;
  } else {
    const rows = deletedStudents.map((s) => {
      const dateStr = s.deleted_at
        ? new Date(s.deleted_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
        : '—';
      return `<tr data-student-id="${esc(s.id)}" data-niveau="${esc(s.niveau)}" data-classe="${esc(s.classe)}">
        <td>${esc(s.niveau)}</td>
        <td>${esc(s.classe)}</td>
        <td class="col-nom">${esc(s.nom_complet)}</td>
        <td class="mono">${esc(s.contact_parent || '')}</td>
        <td class="mono">${esc(s.annee_scolaire || '')}</td>
        <td class="mono">${esc(dateStr)}</td>
        <td class="col-actions">${corbeilleActionsHtml()}</td>
      </tr>`;
    }).join('');
    tableHtml = `<div class="table-wrap"><table class="student-table corbeille-table">
      <thead><tr><th>Niveau</th><th>Classe</th><th>Élève</th><th>Contact</th><th>Année</th><th>Supprimé le</th><th class="col-actions">Actions</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }

  main.innerHTML = `
    <header class="page-header">
      <div>
        <h1>Corbeille</h1>
        <p class="subtitle">${esc(subtitle)}</p>
      </div>
    </header>
    <section class="card table-card">
      <div class="table-card-title">${icon('trash-2', { size: 15 })} Élèves supprimés<span class="count-badge count-zero">${count}</span></div>
      ${tableHtml}
    </section>`;
}