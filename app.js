(function () {
  'use strict';

  const PLAN_DATA = window.APP_DATA_PLAN;
  const TICKETS = window.APP_DATA_TICKETS || [];
  const INTERVIEW = window.APP_DATA_INTERVIEW || {};
  const STORAGE_KEY = 'ipvpn-quest-progress-v1';
  const SYNC_CODE_KEY = 'ipvpn-quest-sync-code-v1';
  const SYNC_BASELINE_KEY = 'ipvpn-quest-sync-baseline-v1';
  const SYNC_ENDPOINT = 'https://br-winter-mud-bgvduvo7-sync.compute.c-9.eu-central-1.aws.neon.tech/';
  const defaults = {
    completedDays: [], selectedDay: 1, sessionRemainingMs: 40 * 60 * 1000, sessionTarget: null,
    totalSessionMs: 0, sessionStartedAt: null, streak: 0, lastCompletedDate: null,
    notes: '', starStories: {}, technicalStats: {}, ticketStats: {}, languageStats: {},
    subnetStats: { attempted: 0, correct: 0, bestMs: null }, examHistory: [],
    lastExam: null
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved && typeof saved === 'object' ? Object.assign({}, defaults, saved) : Object.assign({}, defaults);
    } catch (error) {
      return Object.assign({}, defaults);
    }
  }
  let state = loadState();
  let syncBaseline = null;
  try { syncBaseline = JSON.parse(localStorage.getItem(SYNC_BASELINE_KEY) || 'null'); } catch (error) { syncBaseline = null; }
  let syncInProgress = false;
  let autoSyncTimer = null;
  let lastSuccessfulSyncState = '';
  let lastSuccessfulSyncAt = 0;
  let syncQueued = false;
  let selectedTicket = null;
  let ticketStep = 1;
  let ticketCommandChoice = null;
  let ticketDiagnosisChoice = null;
  let ticketOrders = {};
  let subnetTask = null;
  let subnetStartedAt = null;
  let subnetTimerHandle = null;
  let stressScenario = null;
  let stressTarget = null;
  let stressTimerHandle = null;
  let exam = null;
  let examTarget = null;
  let examTimerHandle = null;
  let activeQuestionFilter = 'all';
  let activeReferenceCategory = 'Все';
  let englishOrders = {};

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* storage can be unavailable in private browsing */ }
    scheduleAutomaticSync();
  }
  function scheduleAutomaticSync() {
    if (!localStorage.getItem(SYNC_CODE_KEY)) return;
    if (autoSyncTimer) return;
    autoSyncTimer = setTimeout(function () {
      autoSyncTimer = null;
      const elapsed = Date.now() - lastSuccessfulSyncAt;
      if (elapsed < 12000) {
        autoSyncTimer = setTimeout(function () {
          autoSyncTimer = null;
          if (document.visibilityState === 'visible') synchronizeProgress(localStorage.getItem(SYNC_CODE_KEY), false);
        }, 12000 - elapsed);
      } else if (document.visibilityState === 'visible') synchronizeProgress(localStorage.getItem(SYNC_CODE_KEY), false);
    }, 1800);
  }
  function syncSnapshot() {
    const snapshot = Object.assign({}, state, { sessionRemainingMs: defaults.sessionRemainingMs, sessionTarget: null, sessionStartedAt: null });
    return JSON.stringify(snapshot);
  }
  function syncStatus(message, isError) {
    const status = byId('sync-status');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-error', Boolean(isError));
  }
  function bytesToBase64Url(bytes) {
    let binary = '';
    bytes.forEach(function (byte) { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function base64UrlToBytes(value) {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
    return Uint8Array.from(binary, function (char) { return char.charCodeAt(0); });
  }
  function syncRequest(body) {
    return new Promise(function (resolve, reject) {
      const request = new XMLHttpRequest();
      request.open('POST', SYNC_ENDPOINT, true);
      request.timeout = 20000;
      request.setRequestHeader('Content-Type', 'application/json');
      request.onload = function () {
        let result = {};
        try { result = JSON.parse(request.responseText || '{}'); } catch (error) { reject(new Error('Ответ сервера прочитать не удалось.')); return; }
        if (request.status < 200 || request.status >= 300) { reject(new Error(result.error || 'Сервер не принял запрос.')); return; }
        resolve(result);
      };
      request.onerror = function () { reject(new Error('Нет соединения с сервисом синхронизации.')); };
      request.ontimeout = function () { reject(new Error('Сервис синхронизации не ответил вовремя.')); };
      request.send(JSON.stringify(body));
    });
  }
  function mergeSyncedState(remoteState, baseline) {
    const localState = state;
    const remote = remoteState || {};
    const base = baseline || {};
    const merged = Object.assign({}, defaults, remote, localState);
    Object.keys(defaults).forEach(function (key) {
      if (key === 'notes' || key === 'starStories' || key === 'technicalStats' || key === 'ticketStats' || key === 'languageStats' || key === 'completedDays' || key === 'totalSessionMs' || key === 'streak' || key === 'subnetStats' || key === 'examHistory' || key === 'lastExam' || key === 'sessionRemainingMs' || key === 'sessionTarget' || key === 'sessionStartedAt') return;
      if (JSON.stringify(localState[key]) === JSON.stringify(base[key])) merged[key] = remote[key] === undefined ? defaults[key] : remote[key];
    });
    merged.completedDays = Array.from(new Set([].concat(remoteState?.completedDays || [], localState.completedDays || []))).sort(function (a, b) { return a - b; });
    ['starStories', 'technicalStats', 'ticketStats', 'languageStats'].forEach(function (key) {
      const localMap = localState[key] || {};
      const remoteMap = (remoteState && remoteState[key]) || {};
      const baselineMap = base[key] || {};
      merged[key] = Object.assign({}, remoteMap, localMap);
      Object.keys(remoteMap).forEach(function (itemKey) {
        if (JSON.stringify(localMap[itemKey]) === JSON.stringify(baselineMap[itemKey])) merged[key][itemKey] = remoteMap[itemKey];
      });
    });
    merged.notes = localState.notes !== base.notes ? localState.notes : (remote.notes || '');
    merged.totalSessionMs = Math.max(Number(localState.totalSessionMs) || 0, Number(remoteState && remoteState.totalSessionMs) || 0);
    merged.streak = Math.max(Number(localState.streak) || 0, Number(remoteState && remoteState.streak) || 0);
    const subnetLocal = localState.subnetStats || defaults.subnetStats;
    const subnetRemote = (remoteState && remoteState.subnetStats) || defaults.subnetStats;
    const bestTimes = [subnetLocal.bestMs, subnetRemote.bestMs].filter(function (value) { return Number.isFinite(value); });
    merged.subnetStats = {
      attempted: Math.max(Number(subnetLocal.attempted) || 0, Number(subnetRemote.attempted) || 0),
      correct: Math.max(Number(subnetLocal.correct) || 0, Number(subnetRemote.correct) || 0),
      bestMs: bestTimes.length ? Math.min.apply(Math, bestTimes) : null
    };
    const history = [].concat((remoteState && remoteState.examHistory) || [], localState.examHistory || []);
    const uniqueHistory = new Map();
    history.forEach(function (item) { uniqueHistory.set(JSON.stringify(item), item); });
    merged.examHistory = Array.from(uniqueHistory.values()).slice(-40);
    merged.lastExam = JSON.stringify(localState.lastExam) !== JSON.stringify(base.lastExam) ? localState.lastExam : (remote.lastExam || null);
    return merged;
  }
  async function synchronizeProgress(code, force) {
    if (!code) return;
    if (location.protocol !== 'https:' || !window.crypto || !crypto.subtle) {
      syncStatus('Облачная синхронизация работает на защищённой HTTPS-странице. Локальное сохранение доступно везде.', true);
      return;
    }
    if (!/^[A-Za-z0-9_-]{43}$/.test(code)) {
      syncStatus('Код должен содержать 43 символа. Создай новый код или вставь код с другого устройства.', true);
      return;
    }
    const syncButton = byId('sync-now');
    const createButton = byId('sync-create');
    if (syncInProgress) { syncQueued = true; return; }
    const localSnapshot = syncSnapshot();
    if (!force && localSnapshot === lastSuccessfulSyncState) return;
    syncInProgress = true;
    syncButton.disabled = true; createButton.disabled = true;
    syncStatus('Шифрую и объединяю прогресс…', false);
    try {
      const rawKey = base64UrlToBytes(code);
      if (rawKey.length !== 32) throw new Error('Некорректный код синхронизации.');
      const digest = await crypto.subtle.digest('SHA-256', rawKey);
      const syncId = Array.from(new Uint8Array(digest)).map(function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
      const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      const response = await syncRequest({ operation: 'read', syncCode: code, syncId: syncId });
      let remotePlain = '';
      if (response.snapshot && response.snapshot.payload) {
        const payload = response.snapshot.payload;
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64UrlToBytes(payload.iv) }, key, base64UrlToBytes(payload.ciphertext));
        const remoteState = JSON.parse(new TextDecoder().decode(plain));
        remotePlain = JSON.stringify(remoteState);
        state = mergeSyncedState(remoteState, syncBaseline);
        saveState();
        initializeViews();
      }
      const mergedSnapshot = syncSnapshot();
      if (mergedSnapshot !== remotePlain) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(mergedSnapshot));
        await syncRequest({ operation: 'write', syncCode: code, syncId: syncId, payload: { iv: bytesToBase64Url(iv), ciphertext: bytesToBase64Url(new Uint8Array(encrypted)) } });
      }
      localStorage.setItem(SYNC_CODE_KEY, code);
      syncBaseline = JSON.parse(mergedSnapshot);
      localStorage.setItem(SYNC_BASELINE_KEY, mergedSnapshot);
      lastSuccessfulSyncState = mergedSnapshot;
      lastSuccessfulSyncAt = Date.now();
      byId('sync-code').value = code;
      syncStatus('Автосинхронизация включена. Последнее сохранение — только что.', false);
    } catch (error) {
      syncStatus(error && error.message ? error.message : 'Синхронизация не удалась. Локальная копия сохранена.', true);
    } finally {
      syncInProgress = false;
      syncButton.disabled = false; createButton.disabled = false;
      if (syncQueued) { syncQueued = false; scheduleAutomaticSync(); }
    }
  }
  function createSyncCode() {
    if (!window.crypto || !crypto.getRandomValues) {
      syncStatus('Этот браузер не поддерживает защищённую генерацию кода. Открой страницу GitHub Pages в актуальном Safari или Chrome.', true);
      return;
    }
    const random = crypto.getRandomValues(new Uint8Array(32));
    const code = bytesToBase64Url(random);
    byId('sync-code').value = code;
    localStorage.setItem(SYNC_CODE_KEY, code);
    synchronizeProgress(code, true);
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }
  function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
  function byId(id) { return document.getElementById(id); }
  function dateKey(date) { return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'); }
  function formatDuration(ms) {
    const minutes = Math.floor(Math.max(0, ms) / 60000);
    const hours = Math.floor(minutes / 60);
    return hours ? `${hours} ч ${minutes % 60} мин` : `${minutes} мин`;
  }
  function formatClock(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
  }
  function notify(id, message) { setText(id, message); }

  function navigate(viewName) {
    document.querySelectorAll('.view').forEach(function (view) {
      const active = view.dataset.view === viewName;
      view.classList.toggle('is-active', active);
      view.hidden = !active;
    });
    document.querySelectorAll('.nav-item').forEach(function (button) {
      const active = button.dataset.target === viewName;
      button.classList.toggle('is-current', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    if (viewName === 'progress') renderProgress();
  }

  function updateSessionDisplay() {
    if (state.sessionTarget) state.sessionRemainingMs = Math.max(0, state.sessionTarget - Date.now());
    setText('session-timer', formatClock(state.sessionRemainingMs));
    const pause = byId('session-pause');
    const start = byId('session-start');
    if (pause) pause.disabled = !state.sessionTarget;
    if (start) start.disabled = !!state.sessionTarget || state.sessionRemainingMs <= 0;
    if (state.sessionTarget && state.sessionRemainingMs <= 0) {
      state.sessionTarget = null;
      state.sessionRemainingMs = 0;
      state.completedDays = Array.from(new Set(state.completedDays.concat([state.selectedDay])));
      completeDailySession();
      saveState();
      renderPlan();
    }
    setText('streak-count', `${state.streak} ${state.streak === 1 ? 'день' : 'дней'}`);
    setText('total-time', formatDuration(state.totalSessionMs));
  }
  function completeDailySession() {
    const today = dateKey(new Date());
    if (state.lastCompletedDate !== today) {
      const yesterdayDate = new Date(); yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      state.streak = state.lastCompletedDate === dateKey(yesterdayDate) ? state.streak + 1 : 1;
      state.lastCompletedDate = today;
    }
  }
  function tickSession() {
    if (state.sessionTarget) {
      const remaining = Math.max(0, state.sessionTarget - Date.now());
      const elapsed = Math.max(0, state.sessionRemainingMs - remaining);
      if (elapsed) state.totalSessionMs += elapsed;
      state.sessionRemainingMs = remaining;
      state.sessionTarget = Date.now() + remaining;
      if (remaining === 0) state.sessionTarget = Date.now();
      updateSessionDisplay();
      saveState();
    }
  }
  function startSession() {
    if (state.sessionRemainingMs <= 0) return;
    state.sessionStartedAt = Date.now();
    state.sessionTarget = Date.now() + state.sessionRemainingMs;
    updateSessionDisplay();
    saveState();
  }
  function pauseSession() {
    if (!state.sessionTarget) return;
    const remaining = Math.max(0, state.sessionTarget - Date.now());
    const elapsed = Math.max(0, state.sessionRemainingMs - remaining);
    state.totalSessionMs += elapsed;
    state.sessionRemainingMs = remaining;
    state.sessionTarget = null;
    if (remaining === 0) {
      state.completedDays = Array.from(new Set(state.completedDays.concat([state.selectedDay])));
      completeDailySession();
    }
    saveState(); updateSessionDisplay(); renderPlan();
  }
  function resetSession() {
    state.sessionTarget = null;
    state.sessionRemainingMs = 40 * 60 * 1000;
    state.sessionStartedAt = null;
    saveState(); updateSessionDisplay();
  }

  function renderPlan() {
    if (!PLAN_DATA || !Array.isArray(PLAN_DATA.plan)) return;
    const container = byId('plan-days');
    if (!container) return;
    container.innerHTML = PLAN_DATA.plan.map(function (item) {
      const complete = state.completedDays.includes(item.day);
      return `<button type="button" class="plan-day${complete ? ' is-complete' : ''}${state.selectedDay === item.day ? ' is-selected' : ''}" data-day="${item.day}" aria-pressed="${state.selectedDay === item.day}"><strong>ДЕНЬ ${item.day}${complete ? ' · ✓' : ''}</strong><span>${esc(item.title)}</span></button>`;
    }).join('');
    setText('program-day', `День ${state.selectedDay} из 14`);
    const progress = byId('program-progress');
    if (progress) progress.value = state.completedDays.length;
    setText('plan-completion-label', `${state.completedDays.length} / 14 завершено`);
    renderDayDetail();
  }
  function renderDayDetail() {
    const item = PLAN_DATA.plan.find(function (day) { return day.day === Number(state.selectedDay); });
    if (!item) return;
    setText('day-detail-title', `День ${item.day}: ${item.title}`);
    const content = byId('day-detail-content');
    content.innerHTML = `<p>${esc(item.focus)}</p><h4>Практика</h4><ul>${item.practice.map(function (task) { return `<li>${esc(task)}</li>`; }).join('')}</ul>`;
    const button = byId('complete-day');
    button.disabled = state.completedDays.includes(item.day);
    button.textContent = button.disabled ? 'День завершён' : 'Отметить день завершённым';
  }

  function maskFromPrefix(prefix) { return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0; }
  function ipToNumber(ip) { return ip.split('.').reduce(function (acc, octet) { return ((acc << 8) | Number(octet)) >>> 0; }, 0) >>> 0; }
  function numberToIp(number) { return [number >>> 24, (number >>> 16) & 255, (number >>> 8) & 255, number & 255].join('.'); }
  function subnetDetails(ip, prefix) {
    const address = ipToNumber(ip);
    const mask = maskFromPrefix(prefix);
    const network = (address & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const count = Math.pow(2, 32 - prefix);
    const first = prefix <= 30 ? network + 1 : network;
    const last = prefix <= 30 ? broadcast - 1 : broadcast;
    return { network: numberToIp(network), broadcast: numberToIp(broadcast), first: numberToIp(first >>> 0), last: numberToIp(last >>> 0), hosts: prefix <= 30 ? Math.max(0, count - 2) : 1, prefix: prefix };
  }
  function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function shuffledOrder(length) {
    const order = Array.from({ length: length }, function (_, index) { return index; });
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = randomInt(0, index); [order[index], order[swap]] = [order[swap], order[index]];
    }
    return order;
  }
  function sampleUnique(items, count) {
    return items.map(function (item) { return item; }).sort(function () { return Math.random() - 0.5; }).slice(0, count);
  }
  function answerOctetIndex(prefix) { return prefix < 24 ? 2 : 3; }
  function highlightOctet(address, index) {
    return address.split('.').map(function (octet, position) {
      return position === index ? `<mark>${octet}</mark>` : octet;
    }).join('.');
  }
  function subnetAddressFields(octetIndex) {
    const fields = [['Network ID', 'answer-network'], ['Broadcast', 'answer-broadcast'], ['First Host', 'answer-first'], ['Last Host', 'answer-last']];
    const examples = ['0', '255', '1', '254'];
    return fields.map(function (field, index) {
      const placeholder = octetIndex === 3 ? `например, ${examples[index]}` : '3-й октет (0–255)';
      return `<label>${field[0]} — ${octetIndex + 1}-й октет<input id="${field[1]}" inputmode="numeric" maxlength="3" placeholder="${placeholder}"></label>`;
    }).join('');
  }
  function makeSubnetTask(mode) {
    subnetTask = { mode: mode, start: Date.now() };
    subnetStartedAt = Date.now();
    if (mode === 'vlsm') {
      const hosts = [12, 28, 50, 100, 200][randomInt(0, 4)];
      const neededPrefix = Math.floor(32 - Math.log2(hosts + 2));
      const newPrefix = neededPrefix;
      const block = Math.pow(2, 32 - newPrefix);
      const baseOctet = randomInt(0, 256 / block - 1) * block;
      const network = `192.168.10.${baseOctet}`;
      const detail = subnetDetails(network, newPrefix);
      subnetTask = { mode: 'vlsm', hosts: hosts, network: network, prefix: newPrefix, step: block, detail: detail, start: Date.now() };
      setText('subnet-prompt', `Для сети 192.168.10.0/24 выдели подсеть минимум на ${hosts} хостов. Выбери префикс и шаг, затем укажи диапазон для ${network}/${newPrefix}. В IP-ответах вводи 4-й октет.`);
      byId('subnet-answer-fields').innerHTML = `<label>Новый префикс<input id="answer-prefix" inputmode="numeric" placeholder="например, 27"></label><label>Шаг подсети<input id="answer-step" inputmode="numeric" placeholder="число адресов в блоке"></label>${subnetAddressFields(3)}`;
      subnetTask.hosts = hosts; subnetTask.requestedPrefix = neededPrefix; subnetTask.requestedStep = Math.pow(2, 32 - neededPrefix); subnetTask.detail = subnetDetails(network, newPrefix);
    } else {
      const prefixRange = Number(byId('subnet-prefix')?.value || 24);
      const prefix = prefixRange === 16 ? randomInt(16, 23) : randomInt(24, 30);
      const ip = `10.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(1, 254)}`;
      const detail = subnetDetails(ip, prefix);
      subnetTask = { mode: 'classic', ip: ip, prefix: prefix, detail: detail, start: Date.now() };
      const octetIndex = answerOctetIndex(prefix);
      setText('subnet-prompt', `Для ${ip}/${prefix} рассчитай Network ID, Broadcast, First Host, Last Host и число доступных хостов. В IP-ответах вводи ${octetIndex + 1}-й октет.`);
      byId('subnet-answer-fields').innerHTML = `${subnetAddressFields(octetIndex)}<label>Количество хостов<input id="answer-hosts" inputmode="numeric" placeholder="число доступных узлов"></label>`;
    }
    setText('subnet-feedback', ''); byId('subnet-explanation').innerHTML = '';
    if (subnetTimerHandle) clearInterval(subnetTimerHandle);
    subnetTimerHandle = setInterval(renderSubnetClock, 250);
    renderSubnetClock();
  }
  function renderSubnetClock() {
    if (!subnetStartedAt) return;
    setText('subnet-stopwatch', formatClock(Date.now() - subnetStartedAt));
  }
  function showSubnetExplanation() {
    if (!subnetTask) makeSubnetTask(byId('tab-vlsm').getAttribute('aria-selected') === 'true' ? 'vlsm' : 'classic');
    const result = subnetTask.detail;
    const mask = numberToIp(maskFromPrefix(result.prefix));
    const octets = mask.split('.').map(Number);
    let significant = octets.findIndex(function (octet) { return octet < 255; });
    if (significant < 0) significant = 3;
    const step = 256 - octets[significant];
    const inputIp = subnetTask.mode === 'classic' ? subnetTask.ip : subnetTask.network;
    const inputOctets = inputIp.split('.').map(Number);
    const blockStart = Math.floor(inputOctets[significant] / step) * step;
    const container = byId('subnet-explanation');
    container.innerHTML = `<div class="explanation-card"><h3>Разбор по шагам</h3><ol><li>Префикс <code>/${result.prefix}</code> соответствует маске <code dir="ltr">${highlightOctet(mask, significant)}</code>.</li><li><strong>Шаг считаем в ${significant + 1}-м октете</strong> маски. Шаг равен <code>256 − ${octets[significant]} = ${step}</code>.</li><li>В адресе <code dir="ltr">${highlightOctet(inputIp, significant)}</code> значение ${significant + 1}-го октета равно ${inputOctets[significant]}. Граница блока <code>floor(${inputOctets[significant]} ÷ ${step}) × ${step} = ${blockStart}</code>. Значит Network ID — <code dir="ltr">${result.network}</code>.</li><li>Размер блока — <code>${Math.pow(2, 32 - result.prefix)}</code> адресов. Последний адрес блока — <code dir="ltr">${result.broadcast}</code>; для обычных подсетей это broadcast.</li><li>Диапазон узлов: <code dir="ltr">${result.first}</code>–<code dir="ltr">${result.last}</code>, доступно адресов узлов: <strong>${result.hosts}</strong>.</li></ol>${subnetTask.mode === 'vlsm' ? `<p>VLSM: ${subnetTask.hosts} требуемых хостов + 2 служебных адреса = минимум ${subnetTask.hosts + 2}; ближайший достаточный размер блока — ${Math.pow(2, 32 - result.prefix)}, префикс — /${result.prefix}.</p>` : ''}</div>`;
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function checkSubnet() {
    if (!subnetTask) { makeSubnetTask('classic'); return; }
    const value = function (id) { return (byId(id)?.value || '').trim(); };
    const addressMatches = function (id, expected, octetIndex) {
      const answer = value(id);
      const octet = expected.split('.')[octetIndex];
      return answer === octet || answer === expected;
    };
    const octetIndex = subnetTask.mode === 'vlsm' ? 3 : answerOctetIndex(subnetTask.prefix);
    let correct;
    if (subnetTask.mode === 'vlsm') {
      correct = Number(value('answer-prefix')) === subnetTask.requestedPrefix && Number(value('answer-step')) === subnetTask.requestedStep && addressMatches('answer-network', subnetTask.detail.network, octetIndex) && addressMatches('answer-broadcast', subnetTask.detail.broadcast, octetIndex) && addressMatches('answer-first', subnetTask.detail.first, octetIndex) && addressMatches('answer-last', subnetTask.detail.last, octetIndex);
    } else {
      correct = addressMatches('answer-network', subnetTask.detail.network, octetIndex) && addressMatches('answer-broadcast', subnetTask.detail.broadcast, octetIndex) && addressMatches('answer-first', subnetTask.detail.first, octetIndex) && addressMatches('answer-last', subnetTask.detail.last, octetIndex) && Number(value('answer-hosts')) === subnetTask.detail.hosts;
    }
    const elapsed = Date.now() - subnetTask.start;
    state.subnetStats.attempted += 1;
    if (correct) { state.subnetStats.correct += 1; state.subnetStats.bestMs = state.subnetStats.bestMs == null ? elapsed : Math.min(state.subnetStats.bestMs, elapsed); }
    saveState();
    setText('subnet-feedback', correct ? `Верно! Решено за ${formatClock(elapsed)}.` : 'Ответ не совпал. Проверь каждое поле; разбор доступен отдельно.');
    if (correct) showSubnetExplanation();
  }

  function renderReferenceFilters() {
    const root = byId('reference-filters');
    root.innerHTML = PLAN_DATA.referenceCategories.map(function (category) { return `<button type="button" aria-pressed="${activeReferenceCategory === category}" data-category="${esc(category)}">${esc(category)}</button>`; }).join('');
  }
  function renderReference() {
    const query = (byId('reference-search').value || '').trim().toLowerCase();
    const entries = PLAN_DATA.knowledge.filter(function (item) {
      const categoryMatch = activeReferenceCategory === 'Все' || item.category === activeReferenceCategory;
      const searchable = [item.title, item.summary, item.category].concat(item.terms, item.details).join(' ').toLowerCase();
      return categoryMatch && (!query || searchable.includes(query));
    });
    byId('reference-content').innerHTML = entries.length ? entries.map(function (item) {
      const details = (item.details || []).map(function (line) { return `<li>${esc(line)}</li>`; }).join('');
      return `<article class="reference-card"><p class="eyebrow">${esc(item.category)}</p><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p>${details ? `<ul>${details}</ul>` : ''}</article>`;
    }).join('') : '<p>По этому запросу ничего не найдено.</p>';
  }

  function renderTickets() {
    byId('ticket-list').innerHTML = TICKETS.map(function (ticket, index) {
      const done = !!state.ticketStats[ticket.id]?.done;
      return `<button type="button" data-ticket="${esc(ticket.id)}" class="${selectedTicket === ticket.id ? 'is-selected' : ''}">${done ? '✓ ' : ''}${index + 1}. ${esc(ticket.title)}</button>`;
    }).join('');
    setText('ticket-counter', `${Object.values(state.ticketStats).filter(function (x) { return x.done; }).length} / ${TICKETS.length} завершено`);
    if (selectedTicket) renderTicketStep();
  }
  function selectTicket(ticketId) {
    selectedTicket = ticketId; ticketStep = 1; ticketCommandChoice = null; ticketDiagnosisChoice = null;
    const selected = TICKETS.find(function (ticket) { return ticket.id === ticketId; });
    ticketOrders = { stage1: shuffledOrder(selected.stage1.choices.length), stage2: shuffledOrder(selected.stage2.commands.length), stage4: shuffledOrder(selected.stage4.choices.length) };
    renderTickets(); renderTicketStep();
  }
  function ticketById() { return TICKETS.find(function (ticket) { return ticket.id === selectedTicket; }); }
  function renderTicketStep() {
    const ticket = ticketById();
    if (!ticket) return;
    const root = byId('ticket-content');
    if (ticketStep === 1) {
      root.innerHTML = `<p class="eyebrow">${esc(ticket.priority)}</p><h3>${esc(ticket.title)}</h3><p>${esc(ticket.summary)}</p><p class="ticket-stage">Этап 1 · первые 30 секунд</p><p>${esc(ticket.stage1.prompt)}</p><div class="ticket-choices">${ticketOrders.stage1.map(function (index) { const choice = ticket.stage1.choices[index]; return `<button type="button" class="ticket-choice" data-choice="${index}" dir="rtl" lang="he">${choice.text}</button>`; }).join('')}</div><div id="ticket-stage-feedback" role="status"></div><button type="button" class="primary-button" id="ticket-next-stage" disabled>К технической локализации</button>`;
    } else if (ticketStep === 2) {
      root.innerHTML = `<p class="eyebrow">${esc(ticket.priority)}</p><h3>${esc(ticket.title)}</h3><p class="ticket-stage">Этап 2 · выбор проверки</p><p>${esc(ticket.stage2.prompt)}</p><div class="ticket-choices">${ticketOrders.stage2.map(function (index) { const cmd = ticket.stage2.commands[index]; return `<button type="button" class="ticket-choice${ticketCommandChoice === index ? ' is-selected' : ''}" data-command="${index}"><strong>${esc(cmd.label)}</strong><br><code>${esc(cmd.command)}</code></button>`; }).join('')}</div><div id="ticket-cli-output"></div><div id="ticket-stage-feedback" role="status"></div><button type="button" class="primary-button" id="ticket-next-stage" disabled>Показать вывод и перейти к анализу</button>`;
      if (ticketCommandChoice != null) showTicketCommand(ticketCommandChoice);
    } else if (ticketStep === 3) {
      const command = ticket.stage2.commands[ticketCommandChoice];
      root.innerHTML = `<p class="eyebrow">${esc(ticket.priority)}</p><h3>${esc(ticket.title)}</h3><p class="ticket-stage">Этап 3 · интерпретация результата</p><p>${esc(ticket.diagnosis.prompt)}</p><p><code dir="ltr">${esc(command.command)}</code></p><pre dir="ltr">${esc(command.output)}</pre><div class="ticket-choices">${ticket.diagnosis.choices.map(function (choice, index) { return `<button type="button" class="ticket-choice" data-diagnosis="${index}">${esc(choice.text)}</button>`; }).join('')}</div><div id="ticket-stage-feedback" role="status"></div><button type="button" class="primary-button" id="ticket-next-stage" disabled>Перейти к апдейту клиенту</button>`;
    } else {
      root.innerHTML = `<p class="eyebrow">${esc(ticket.priority)}</p><h3>${esc(ticket.title)}</h3><p class="ticket-stage">Этап 4 · апдейт клиенту</p><p>${esc(ticket.stage4.prompt)}</p><div class="ticket-choices">${ticketOrders.stage4.map(function (index) { const choice = ticket.stage4.choices[index]; return `<button type="button" class="ticket-choice" data-final="${index}" dir="rtl" lang="he">${choice.text}</button>`; }).join('')}</div><div id="ticket-stage-feedback" role="status"></div><button type="button" class="primary-button" id="ticket-finish" disabled>Завершить тикет</button>`;
    }
  }
  function showTicketCommand(index) {
    const ticket = ticketById(); const chosen = ticket.stage2.commands[index];
    byId('ticket-cli-output').innerHTML = `<h4 dir="ltr">${esc(chosen.command)}</h4><pre dir="ltr">${esc(chosen.output)}</pre>`;
  }
  function handleTicketChoice(index) {
    const ticket = ticketById(); const choice = ticket.stage1.choices[index];
    byId('ticket-stage-feedback').innerHTML = `<p>${esc(choice.feedback)}</p>`;
    byId('ticket-next-stage').disabled = !choice.correct;
    document.querySelectorAll('[data-choice]').forEach(function (button) {
      button.classList.remove('is-correct', 'is-incorrect');
      if (Number(button.dataset.choice) === index) button.classList.add(choice.correct ? 'is-correct' : 'is-incorrect');
    });
  }

  function renderHebrewPractice() {
    byId('hebrew-practice').innerHTML = PLAN_DATA.hebrewTexts.map(function (item) {
      return `<article class="hebrew-card"><p class="eyebrow">День ${item.day}</p><h3>${esc(item.title)}</h3><p dir="rtl" lang="he">${item.text}</p><p class="translation"><strong>Перевод:</strong> ${esc(item.translation)}</p><p class="mini-glossary"><strong>Мини-словарь:</strong> ${item.glossary.map(function (pair) { return `${esc(pair[0])} — ${esc(pair[1])}`; }).join(' · ')}</p><button type="button" class="language-done" data-language-day="${item.day}">${state.languageStats[item.day] ? 'Повторить текст' : 'Отметить прочитанным'}</button></article>`;
    }).join('');
  }
  function renderEnglish() {
    englishOrders = {};
    byId('english-cards').innerHTML = INTERVIEW.englishCards.map(function (card) {
      const answer = state.languageStats[card.id];
      englishOrders[card.id] = shuffledOrder(card.options.length);
      return `<article class="english-card"><p class="eyebrow">Карточка ${esc(card.id.replace('eng-', ''))} / 20</p><blockquote lang="en" dir="ltr">${esc(card.excerpt)}</blockquote><h3 lang="en" dir="ltr">${esc(card.question)}</h3><div class="english-options">${englishOrders[card.id].map(function (index) { return `<button type="button" data-english="${esc(card.id)}" data-option="${index}" dir="ltr" lang="en">${esc(card.options[index])}</button>`; }).join('')}</div><div class="answer-key" id="english-feedback-${esc(card.id)}" ${answer == null ? 'hidden' : ''}>${answer == null ? '' : (answer === card.answer ? 'Верно. ' : 'Пока неверно. ' ) + esc(card.explanation)}</div></article>`;
    }).join('');
  }
  function renderGlossary() {
    const query = (byId('glossary-search').value || '').trim().toLowerCase();
    const terms = INTERVIEW.glossary.filter(function (row) { return !query || row.join(' ').toLowerCase().includes(query); });
    byId('glossary-content').innerHTML = `<div class="glossary-list">${terms.map(function (row) { return `<div class="glossary-row"><strong>${esc(row[0])}</strong><span dir="rtl" lang="he">${esc(row[1])}</span><span dir="ltr" lang="en">${esc(row[2])}</span></div>`; }).join('')}</div>`;
  }

  function renderStars() {
    byId('star-question-list').innerHTML = INTERVIEW.starQuestions.map(function (item) {
      return `<article class="star-card"><p class="eyebrow">${esc(item.topic)}</p><h3>${esc(item.question)}</h3><details><summary>Эталонный каркас</summary><p><strong>Русский:</strong> ${esc(item.frameworkRu)}</p><div dir="rtl" lang="he">${item.frameworkHe}</div></details><label class="search-label" for="story-${esc(item.id)}">Моя история</label><textarea id="story-${esc(item.id)}" data-star-story="${esc(item.id)}" rows="5" placeholder="Situation · Task · Action · Result">${esc(state.starStories[item.id] || '')}</textarea></article>`;
    }).join('');
  }
  function renderTechnicalQuestions() {
    const questions = INTERVIEW.technicalQuestions.filter(function (item) { return activeQuestionFilter === 'all' || state.technicalStats[item.id] === 'unknown'; });
    setText('weak-question-count', INTERVIEW.technicalQuestions.filter(function (item) { return state.technicalStats[item.id] === 'unknown'; }).length);
    byId('technical-question-list').innerHTML = questions.length ? questions.map(function (item) {
      const status = state.technicalStats[item.id];
      return `<article class="question-card"><p class="eyebrow">${esc(item.topic)}${status ? ` · ${status === 'known' ? 'Знал' : 'Повторить'}` : ''}</p><h3>${esc(item.question)}</h3><details><summary>Показать эталонный ответ</summary><p>${esc(item.answer)}</p></details><div class="question-actions"><button type="button" class="known-button" data-tech-rating="known" data-tech-id="${esc(item.id)}">Знал</button><button type="button" class="unknown-button" data-tech-rating="unknown" data-tech-id="${esc(item.id)}">Не знал</button></div></article>`;
    }).join('') : '<p>Слабых вопросов пока нет. Отметь вопрос «Не знал», чтобы добавить его сюда.</p>';
  }
  function chooseStressScenario() {
    stressScenario = INTERVIEW.stressScenarios[randomInt(0, INTERVIEW.stressScenarios.length - 1)];
    stressTarget = null;
    setText('stress-prompt', '');
    byId('stress-prompt').innerHTML = stressScenario.prompt;
    setText('stress-timer', '01:30');
    byId('stress-answer-content').innerHTML = '';
  }
  function tickStress() {
    if (!stressTarget) return;
    const remaining = Math.max(0, stressTarget - Date.now());
    setText('stress-timer', formatClock(remaining));
    if (remaining <= 0) stressTarget = null;
  }
  function startStress() {
    if (!stressScenario) chooseStressScenario();
    stressTarget = Date.now() + 90000;
    tickStress();
    if (stressTimerHandle) clearInterval(stressTimerHandle);
    stressTimerHandle = setInterval(tickStress, 250);
  }
  function showStressAnswer() {
    if (!stressScenario) chooseStressScenario();
    byId('stress-answer-content').innerHTML = `<div class="stress-answer"><h3>Структура ответа: 4 шага</h3><ol>${stressScenario.answer.map(function (step) { return `<li>${esc(step)}</li>`; }).join('')}</ol></div>`;
  }

  function randomEnglishQuestion(source) {
    source = source || INTERVIEW.englishCards[randomInt(0, INTERVIEW.englishCards.length - 1)];
    const order = shuffledOrder(source.options.length);
    return { kind: 'choice', category: 'Английский', prompt: source.question, choices: order.map(function (index) { return source.options[index]; }), answer: order.indexOf(source.answer), feedback: source.explanation, weak: source.id };
  }
  function randomTechnicalQuestion(source) {
    source = source || INTERVIEW.technicalQuestions[randomInt(0, INTERVIEW.technicalQuestions.length - 1)];
    const distractors = INTERVIEW.technicalQuestions.filter(function (item) { return item.id !== source.id; }).sort(function () { return Math.random() - 0.5; }).slice(0, 2).map(function (item) { return item.answer; });
    const choices = [source.answer].concat(distractors).sort(function () { return Math.random() - 0.5; });
    return { kind: 'choice', category: source.topic, prompt: source.question, choices: choices, answer: choices.indexOf(source.answer), feedback: source.answer, weak: source.id };
  }
  function randomSubnetExamQuestion(includeVlsm) {
    if (includeVlsm) {
      const hosts = [12, 28, 50, 100][randomInt(0, 3)];
      const expectedPrefix = Math.floor(32 - Math.log2(hosts + 2));
      const options = [expectedPrefix, expectedPrefix + 1, expectedPrefix - 1, expectedPrefix + 2].filter(function (prefix, index, all) { return prefix >= 24 && prefix <= 30 && all.indexOf(prefix) === index; });
      while (options.length < 4) { const candidate = randomInt(24, 30); if (!options.includes(candidate)) options.push(candidate); }
      const choices = options.map(function (prefix) { return `/${prefix}`; }).sort(function () { return Math.random() - 0.5; });
      const answerValue = `/${expectedPrefix}`;
      return { kind: 'choice', category: 'VLSM', prompt: `В сети 192.168.10.0/24 нужно разместить минимум ${hosts} узлов. Какой самый узкий префикс даст нужное число usable адресов?`, choices: choices, answer: choices.indexOf(answerValue), feedback: `${hosts} узлов + 2 служебных адреса требуют блока минимум ${hosts + 2}; подходит /${expectedPrefix} с ${Math.pow(2, 32 - expectedPrefix) - 2} usable адресами.`, weak: 'vlsm' };
    }
    const prefix = randomInt(24, 30); const block = Math.pow(2, 32 - prefix); const octet = Math.floor(randomInt(0, 255) / block) * block;
    const ip = `10.42.${randomInt(1, 200)}.${octet + randomInt(1, Math.max(1, block - 2))}`;
    const details = subnetDetails(ip, prefix);
    const field = ['network', 'broadcast', 'hosts'][randomInt(0, 2)];
    const expected = field === 'hosts' ? String(details.hosts) : details[field];
    let choices = [expected];
    while (choices.length < 4) {
      const distractor = field === 'hosts' ? String(details.hosts + randomInt(2, 60)) : numberToIp((ipToNumber(expected) + randomInt(1, 16)) >>> 0);
      if (!choices.includes(distractor)) choices.push(distractor);
    }
    choices.sort(function () { return Math.random() - 0.5; });
    return { kind: 'choice', category: 'Subnetting', prompt: `Для ${ip}/${prefix} укажи ${field === 'network' ? 'Network ID' : field === 'broadcast' ? 'Broadcast' : 'количество доступных хостов'}.`, choices: choices, answer: choices.indexOf(expected), feedback: `${field === 'hosts' ? 'Хостов' : field === 'network' ? 'Network ID' : 'Broadcast'}: ${expected}.`, weak: 'subnetting' };
  }
  function randomTicketExamQuestion(includeDiagnosis, source) {
    source = source || TICKETS[randomInt(0, TICKETS.length - 1)];
    if (includeDiagnosis) {
      const choices = source.diagnosis.choices;
      const order = shuffledOrder(choices.length);
      return { kind: 'choice', category: 'Тикет · диагностика', prompt: source.diagnosis.prompt, choices: order.map(function (index) { return choices[index].text; }), answer: order.indexOf(choices.findIndex(function (choice) { return choice.correct; })), feedback: choices.find(function (choice) { return choice.correct; }).feedback, weak: source.id };
    }
    const choices = source.stage1.choices;
    const correct = choices.findIndex(function (choice) { return choice.correct; });
    const order = shuffledOrder(choices.length);
    return { kind: 'choice', category: 'Тикет · сервис', prompt: source.stage1.prompt, choices: order.map(function (index) { return choices[index].text.replace(/<[^>]*>/g, ''); }), answer: order.indexOf(correct), feedback: choices[correct].feedback, weak: source.id };
  }
  function randomStressExamQuestion(source) {
    source = source || INTERVIEW.stressScenarios[randomInt(0, INTERVIEW.stressScenarios.length - 1)];
    const choices = [
      source.answer.join(' '),
      'Признать влияние и взять обращение в работу; уточнить затронутые площадки, сервис и время начала; проверить доступность и маршрут; пообещать полное восстановление за десять минут, хотя срок ещё не подтверждён.',
      'Сказать, что понимаешь срочность и начнёшь проверку; попросить клиента собрать конфигурации и журналы всех устройств; передать обращение профильной команде; связаться только после её окончательного ответа.',
      'Подтвердить, что проблема мешает работе, и самому вести проверку; уточнить масштаб и время начала; проверить ближайший сетевой участок; обещать следующий контакт лишь после появления нового результата, не назначая промежуточное время.'
    ];
    const order = shuffledOrder(choices.length);
    return { kind: 'choice', category: 'Стресс-сценарий', prompt: `Как построить ответ на реплику клиента: ${source.prompt.replace(/<[^>]*>/g, '')}`, choices: order.map(function (index) { return choices[index]; }), answer: order.indexOf(0), feedback: source.answer.join(' '), weak: source.id };
  }
  function buildExam() {
    const questions = [];
    questions.push(randomSubnetExamQuestion(false));
    questions.push(randomSubnetExamQuestion(false));
    questions.push(randomSubnetExamQuestion(true));
    sampleUnique(INTERVIEW.technicalQuestions, 5).forEach(function (source) { questions.push(randomTechnicalQuestion(source)); });
    sampleUnique(INTERVIEW.englishCards, 3).forEach(function (source) { questions.push(randomEnglishQuestion(source)); });
    const ticketPair = sampleUnique(TICKETS, 2);
    questions.push(randomTicketExamQuestion(false, ticketPair[0]));
    questions.push(randomTicketExamQuestion(true, ticketPair[1]));
    sampleUnique(INTERVIEW.stressScenarios, 2).forEach(function (source) { questions.push(randomStressExamQuestion(source)); });
    questions.sort(function () { return Math.random() - 0.5; });
    return questions;
  }
  function startExam() {
    exam = { questions: buildExam(), answers: Array(15).fill(null), startedAt: Date.now(), finished: false };
    examTarget = Date.now() + 25 * 60 * 1000;
    byId('exam-start').disabled = true; byId('exam-submit').disabled = false;
    byId('exam-results').innerHTML = '';
    renderExamQuestions(); tickExam();
    if (examTimerHandle) clearInterval(examTimerHandle);
    examTimerHandle = setInterval(tickExam, 250);
  }
  function renderExamQuestions() {
    if (!exam) return;
    setText('exam-question-count', `${exam.answers.filter(function (answer) { return answer != null; }).length} / 15 отвечено`);
    byId('exam-questions').innerHTML = exam.questions.map(function (question, index) {
      return `<article class="exam-question"><p class="eyebrow">Задание ${index + 1} · ${esc(question.category)}</p><h3>${question.prompt}</h3><div class="exam-options">${question.choices.map(function (choice, choiceIndex) { const display = choice.replace(/<[^>]*>/g, ''); return `<button type="button" class="exam-option" data-exam-question="${index}" data-exam-choice="${choiceIndex}" aria-pressed="${exam.answers[index] === choiceIndex}">${esc(display)}</button>`; }).join('')}</div></article>`;
    }).join('');
  }
  function tickExam() {
    if (!exam || exam.finished || !examTarget) return;
    const remaining = Math.max(0, examTarget - Date.now());
    setText('exam-timer', formatClock(remaining));
    if (remaining <= 0) finishExam(true);
  }
  function finishExam(timeExpired) {
    if (!exam || exam.finished) return;
    exam.finished = true; examTarget = null;
    if (examTimerHandle) clearInterval(examTimerHandle);
    const score = exam.questions.reduce(function (sum, question, index) { return sum + (exam.answers[index] === question.answer ? 1 : 0); }, 0);
    const weak = exam.questions.map(function (question, index) { return exam.answers[index] === question.answer ? null : question.category; }).filter(Boolean);
    const weakCounts = weak.reduce(function (acc, topic) { acc[topic] = (acc[topic] || 0) + 1; return acc; }, {});
    state.lastExam = { date: new Date().toISOString(), score: score, total: 15, weakTopics: weakCounts };
    state.examHistory.push(state.lastExam); saveState();
    byId('exam-start').disabled = false; byId('exam-submit').disabled = true;
    const pass = score >= 12;
    byId('exam-results').innerHTML = `<article class="exam-results-card ${pass ? 'pass' : 'fail'}"><h3>${pass ? 'Экзамен сдан' : 'Нужно повторить темы'}</h3><p>Результат: <strong>${score} / 15 (${Math.round(score / 15 * 100)}%)</strong>${timeExpired ? ' · время вышло' : ''}</p><p>${pass ? 'Порог 80% достигнут.' : 'Для прохождения нужно 12 правильных ответов из 15.'}</p><h4>Темы для повторения</h4>${Object.keys(weakCounts).length ? `<ul>${Object.keys(weakCounts).map(function (topic) { return `<li>${esc(topic)} — ${weakCounts[topic]}</li>`; }).join('')}</ul>` : '<p>Ошибок нет — отличная работа.</p>'}</article>`;
    setText('exam-question-count', 'Экзамен завершён');
  }

  function renderProgress() {
    const techKnown = Object.values(state.technicalStats).filter(function (v) { return v === 'known'; }).length;
    const techWeak = Object.values(state.technicalStats).filter(function (v) { return v === 'unknown'; }).length;
    const starCount = Object.values(state.starStories).filter(function (value) { return value && value.trim(); }).length;
    byId('progress-summary').innerHTML = `<div class="progress-stat"><strong>${state.completedDays.length}/14</strong><span>дней завершено</span></div><div class="progress-stat"><strong>${formatDuration(state.totalSessionMs)}</strong><span>учебного времени</span></div><div class="progress-stat"><strong>${techKnown}</strong><span>технических ответов отмечено «Знал»</span></div><div class="progress-stat"><strong>${techWeak}</strong><span>вопросов в повторении</span></div><div class="progress-stat"><strong>${starCount}/15</strong><span>STAR-историй записано</span></div><div class="progress-stat"><strong>${state.subnetStats.correct}/${state.subnetStats.attempted}</strong><span>верных задач subnetting</span></div><div class="progress-stat"><strong>${state.lastExam ? `${state.lastExam.score}/15` : '—'}</strong><span>последний экзамен</span></div><div class="progress-stat"><strong>${state.streak}</strong><span>серия дней</span></div>`;
    byId('user-notes').value = state.notes || '';
  }
  function exportProgress() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), state: state }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `ipvpn-quest-progress-${dateKey(new Date())}.json`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    notify('data-status', 'Файл прогресса подготовлен для скачивания.');
  }
  function importProgress(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed.state || parsed;
        if (!incoming || typeof incoming !== 'object') throw new Error('invalid');
        state = Object.assign({}, defaults, incoming);
        saveState();
        initializeViews();
        notify('data-status', 'Прогресс импортирован.');
      } catch (error) { notify('data-status', 'Не удалось прочитать JSON-файл прогресса.'); }
    };
    reader.readAsText(file);
  }

  function initializeViews() {
    renderPlan(); renderReferenceFilters(); renderReference(); renderTickets();
    renderHebrewPractice(); renderEnglish(); renderGlossary(); renderStars(); renderTechnicalQuestions();
    renderProgress(); updateSessionDisplay();
  }
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach(function (button) { button.addEventListener('click', function () { navigate(button.dataset.target); }); });
    byId('session-start').addEventListener('click', startSession);
    byId('session-pause').addEventListener('click', pauseSession);
    byId('session-reset').addEventListener('click', resetSession);
    byId('plan-days').addEventListener('click', function (event) {
      const button = event.target.closest('[data-day]'); if (!button) return;
      state.selectedDay = Number(button.dataset.day); saveState(); renderPlan();
    });
    byId('complete-day').addEventListener('click', function () {
      if (!state.completedDays.includes(state.selectedDay)) { state.completedDays.push(state.selectedDay); completeDailySession(); saveState(); renderPlan(); }
    });
    document.querySelectorAll('[data-subnet-mode]').forEach(function (button) {
      button.addEventListener('click', function () {
        const mode = button.dataset.subnetMode;
        document.querySelectorAll('[data-subnet-mode]').forEach(function (tab) { tab.setAttribute('aria-selected', String(tab === button)); });
        byId('panel-classic').hidden = mode !== 'classic'; byId('panel-vlsm').hidden = mode !== 'vlsm';
        makeSubnetTask(mode);
      });
    });
    byId('subnet-new').addEventListener('click', function () { makeSubnetTask('classic'); });
    byId('vlsm-new').addEventListener('click', function () { makeSubnetTask('vlsm'); });
    byId('subnet-check').addEventListener('click', checkSubnet);
    byId('subnet-explain').addEventListener('click', showSubnetExplanation);
    byId('reference-search').addEventListener('input', renderReference);
    byId('reference-filters').addEventListener('click', function (event) {
      const button = event.target.closest('[data-category]'); if (!button) return;
      activeReferenceCategory = button.dataset.category; renderReferenceFilters(); renderReference();
    });
    byId('ticket-list').addEventListener('click', function (event) { const button = event.target.closest('[data-ticket]'); if (button) selectTicket(button.dataset.ticket); });
    byId('ticket-content').addEventListener('click', function (event) {
      const target = event.target.closest('button'); if (!target) return;
      if (target.dataset.choice != null) handleTicketChoice(Number(target.dataset.choice));
      if (target.id === 'ticket-next-stage') {
        if (ticketStep === 1) { ticketStep = 2; ticketCommandChoice = null; renderTicketStep(); }
        else if (ticketStep === 2) { ticketStep = 3; ticketDiagnosisChoice = null; renderTicketStep(); }
        else if (ticketStep === 3 && ticketDiagnosisChoice != null) { ticketStep = 4; renderTicketStep(); }
        return;
      }
      if (target.dataset.command != null) {
        ticketCommandChoice = Number(target.dataset.command);
        const command = ticketById().stage2.commands[ticketCommandChoice];
        showTicketCommand(ticketCommandChoice);
        byId('ticket-stage-feedback').textContent = command.correct ? 'Эта проверка отвечает на вопрос этапа. Изучи вывод; диагноз выберешь отдельно.' : `${command.finding} Выбери проверку, которая локализует заданный симптом.`;
        byId('ticket-next-stage').disabled = !command.correct;
        document.querySelectorAll('[data-command]').forEach(function (button) { button.classList.toggle('is-selected', button === target); });
      }
      if (target.dataset.diagnosis != null) {
        const ticket = ticketById(); const choice = ticket.diagnosis.choices[Number(target.dataset.diagnosis)];
        byId('ticket-stage-feedback').innerHTML = `<p>${esc(choice.feedback)}</p>`;
        document.querySelectorAll('[data-diagnosis]').forEach(function (button) {
          button.classList.remove('is-correct', 'is-incorrect');
          if (button === target) button.classList.add(choice.correct ? 'is-correct' : 'is-incorrect');
        });
        byId('ticket-next-stage').disabled = !choice.correct;
        ticketDiagnosisChoice = choice.correct ? Number(target.dataset.diagnosis) : null;
      }
      if (target.dataset.final != null) {
        const ticket = ticketById(); const choice = ticket.stage4.choices[Number(target.dataset.final)];
        byId('ticket-stage-feedback').innerHTML = `<p>${esc(choice.feedback)}</p>`;
        document.querySelectorAll('[data-final]').forEach(function (button) {
          button.classList.remove('is-correct', 'is-incorrect');
          if (button === target) button.classList.add(choice.correct ? 'is-correct' : 'is-incorrect');
        });
        byId('ticket-finish').disabled = !choice.correct;
      }
      if (target.id === 'ticket-finish') {
        state.ticketStats[selectedTicket] = { done: true, completedAt: new Date().toISOString() }; saveState();
        setText('ticket-stage-feedback', 'Тикет завершён. Можно выбрать следующий сценарий.');
        target.disabled = true; renderTickets();
      }
    });
    document.querySelectorAll('[data-language-mode]').forEach(function (button) {
      button.addEventListener('click', function () {
        document.querySelectorAll('[data-language-mode]').forEach(function (tab) { tab.setAttribute('aria-selected', String(tab === button)); });
        ['hebrew', 'english', 'glossary'].forEach(function (mode) { byId(`panel-${mode}`).hidden = mode !== button.dataset.languageMode; });
      });
    });
    byId('hebrew-practice').addEventListener('click', function (event) {
      const button = event.target.closest('[data-language-day]'); if (!button) return;
      state.languageStats[button.dataset.languageDay] = true; saveState(); button.textContent = 'Прочитано';
    });
    byId('english-cards').addEventListener('click', function (event) {
      const button = event.target.closest('[data-english]'); if (!button) return;
      const card = INTERVIEW.englishCards.find(function (item) { return item.id === button.dataset.english; });
      const chosen = Number(button.dataset.option); state.languageStats[card.id] = chosen === card.answer ? card.answer : -1; saveState();
      const feedback = byId(`english-feedback-${card.id}`); feedback.hidden = false; feedback.textContent = `${chosen === card.answer ? 'Верно. ' : 'Пока неверно. '}${card.explanation}`;
    });
    byId('glossary-search').addEventListener('input', renderGlossary);
    byId('star-question-list').addEventListener('input', function (event) {
      const area = event.target.closest('[data-star-story]'); if (!area) return;
      state.starStories[area.dataset.starStory] = area.value; saveState();
    });
    byId('technical-question-list').addEventListener('click', function (event) {
      const button = event.target.closest('[data-tech-rating]'); if (!button) return;
      state.technicalStats[button.dataset.techId] = button.dataset.techRating; saveState(); renderTechnicalQuestions();
    });
    byId('filter-all-questions').addEventListener('click', function () { activeQuestionFilter = 'all'; byId('filter-all-questions').setAttribute('aria-pressed', 'true'); byId('filter-weak-questions').setAttribute('aria-pressed', 'false'); renderTechnicalQuestions(); });
    byId('filter-weak-questions').addEventListener('click', function () { activeQuestionFilter = 'weak'; byId('filter-all-questions').setAttribute('aria-pressed', 'false'); byId('filter-weak-questions').setAttribute('aria-pressed', 'true'); renderTechnicalQuestions(); });
    byId('stress-start').addEventListener('click', startStress);
    byId('stress-next').addEventListener('click', chooseStressScenario);
    byId('stress-answer').addEventListener('click', showStressAnswer);
    byId('exam-start').addEventListener('click', startExam);
    byId('exam-submit').addEventListener('click', function () { finishExam(false); });
    byId('exam-questions').addEventListener('click', function (event) {
      const button = event.target.closest('[data-exam-question]'); if (!button || !exam || exam.finished) return;
      exam.answers[Number(button.dataset.examQuestion)] = Number(button.dataset.examChoice); renderExamQuestions();
    });
    byId('user-notes').addEventListener('input', function () { state.notes = byId('user-notes').value; saveState(); });
    byId('sync-create').addEventListener('click', createSyncCode);
    byId('sync-now').addEventListener('click', function () {
      const code = byId('sync-code').value.trim();
      if (code) synchronizeProgress(code, true);
      else syncStatus('Введи код синхронизации или создай новый.', true);
    });
    const savedSyncCode = localStorage.getItem(SYNC_CODE_KEY);
    if (savedSyncCode) byId('sync-code').value = savedSyncCode;
    byId('export-progress').addEventListener('click', exportProgress);
    byId('import-progress-file').addEventListener('change', function () { importProgress(byId('import-progress-file').files[0]); });
    document.addEventListener('visibilitychange', function () {
      if (state.sessionTarget) updateSessionDisplay();
      if (examTarget) tickExam();
      if (stressTarget) tickStress();
      if (subnetStartedAt) renderSubnetClock();
      if (document.visibilityState === 'visible') synchronizeProgress(localStorage.getItem(SYNC_CODE_KEY), true);
    });
    window.addEventListener('online', function () { synchronizeProgress(localStorage.getItem(SYNC_CODE_KEY), true); });
    setInterval(function () {
      if (document.visibilityState === 'visible') synchronizeProgress(localStorage.getItem(SYNC_CODE_KEY), true);
    }, 20000);
  }

  bindEvents();
  initializeViews();
  updateSessionDisplay();
  const initialSyncCode = localStorage.getItem(SYNC_CODE_KEY);
  if (initialSyncCode) setTimeout(function () { synchronizeProgress(initialSyncCode, true); }, 300);
  setInterval(function () {
    if (state.sessionTarget) {
      const remaining = Math.max(0, state.sessionTarget - Date.now());
      const elapsed = Math.max(0, state.sessionRemainingMs - remaining);
      if (elapsed > 0) state.totalSessionMs += elapsed;
      state.sessionRemainingMs = remaining;
      state.sessionTarget = remaining > 0 ? Date.now() + remaining : Date.now();
      updateSessionDisplay(); saveState();
    }
  }, 500);
}());
