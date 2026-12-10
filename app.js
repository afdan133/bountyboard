(function () {
  'use strict';

  var STORAGE_KEY = 'bountyboard.custom.v1';
  var scoring = window.BountyScoring;

  /*
   * Sample snapshot, 10 Dec 2026. Figures are the listing facts checked that
   * day; they are demonstration data, not a live feed. Unknown paid-place
   * counts stay null so the UI flags them for verification.
   */
  var SAMPLES = [
    {
      id: 'sample-build-station',
      title: 'Build Station: Winter Challenge | Race Updates',
      sponsor: 'Superteam Vietnam',
      reward: 1000,
      rewardLabel: '1,000 USDC',
      paidPlaces: 15,
      submissions: 28,
      deadline: '2027-01-19',
      effort: 3,
      risks: ['longCommitment'],
      url: 'https://superteam.fun/earn/listing/build-station-winter-challenge-race-updates',
      notes: 'Sample snapshot 10 Dec 2026. One strong video up to 2 minutes can win; ' +
        'participation via a Winter Challenge session or project registration is required. ' +
        'Views and likes do not affect scoring.',
      lastVerified: '2026-12-10',
      sample: true
    },
    {
      id: 'sample-corium',
      title: 'Write the Best X Thread or Article About Corium',
      sponsor: 'Corium',
      reward: 350,
      rewardLabel: '350 USDC',
      paidPlaces: 3,
      submissions: 187,
      deadline: '2026-12-14',
      effort: 2,
      risks: ['aiBan', 'audience'],
      url: 'https://superteam.fun/earn/listing/write-the-best-x-thread-or-article-about-corium',
      notes: 'Sample snapshot 10 Dec 2026. Listing states AI-generated content will be ' +
        'disqualified and judging includes organic reach.',
      lastVerified: '2026-12-10',
      sample: true
    },
    {
      id: 'sample-anna',
      title: 'Create an Engaging X Thread Introducing Anna AI Messenger',
      sponsor: 'Anna',
      reward: 500,
      rewardLabel: '500 USDG',
      paidPlaces: 5,
      submissions: 1129,
      deadline: '2026-12-18',
      effort: 2,
      risks: ['audience'],
      url: 'https://superteam.fun/earn/listing/create-an-engaging-x-thread-introducing-anna-ai-messenger-1',
      notes: 'Sample snapshot 10 Dec 2026. Reach and engagement are judging factors, ' +
        'and the field is already crowded.',
      lastVerified: '2026-12-10',
      sample: true
    },
    {
      id: 'sample-raenest',
      title: 'The Raenest Global Bounty — Writing, Video & Animation',
      sponsor: 'Raenest',
      reward: 13000,
      rewardLabel: '13,000 USDC',
      paidPlaces: null,
      submissions: 592,
      deadline: null,
      effort: 4,
      risks: ['referral', 'signup'],
      url: 'https://superteam.fun/earn/listing/the-raenest-global-bounty-writing-video-and-animation',
      notes: 'Sample snapshot 10 Dec 2026. Referral sign-ups were reported as half the ' +
        'score; paid places and exact deadline must be verified on the live listing.',
      lastVerified: '2026-12-10',
      sample: true
    },
    {
      id: 'sample-oobe',
      title: 'Build an Autonomous Capital Agent on Solana',
      sponsor: 'OOBE Protocol',
      reward: 500,
      rewardLabel: '500 USDC',
      paidPlaces: null,
      submissions: 25,
      deadline: '2026-12-25',
      effort: 5,
      risks: ['walletFunding', 'paid'],
      url: 'https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards',
      notes: 'Sample snapshot 10 Dec 2026. Requires funding an agent wallet and paid ' +
        'API calls; scoring involves trading volume.',
      lastVerified: '2026-12-10',
      sample: true
    },
    {
      id: 'sample-uk-internships',
      title: 'Superteam UK Internships with Startups',
      sponsor: 'Superteam UK',
      reward: 2500,
      rewardLabel: '2,500 USDC',
      paidPlaces: null,
      submissions: 52,
      deadline: '2027-01-29',
      effort: 4,
      risks: ['region'],
      url: 'https://superteam.fun/earn/listing/superteam-uk-internships-with-startups',
      notes: 'Sample snapshot 10 Dec 2026. Only for UK-based university students or ' +
        'recent graduates, so it is a hard no-go for a builder outside that eligibility.',
      lastVerified: '2026-12-10',
      sample: true
    }
  ];

  function todayISO() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, '0');
    var day = String(now.getDate()).padStart(2, '0');
    return now.getFullYear() + '-' + month + '-' + day;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(value) {
    if (!value) return '';
    try {
      var parsed = new URL(value);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (error) {
      return '';
    }
    return '';
  }

  function loadCustom() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(function (item) {
        return scoring.normalizeOpportunity(item);
      }).filter(Boolean).map(function (item, index) {
        if (!item.id) item.id = 'custom-restored-' + index;
        item.sample = false;
        item.custom = true;
        return item;
      });
    } catch (error) {
      return [];
    }
  }

  function saveCustom(items) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      return true;
    } catch (error) {
      return false;
    }
  }

  var custom = loadCustom();
  var boardEl = document.getElementById('board');
  var summaryEl = document.getElementById('summary');
  var emptyEl = document.getElementById('empty-state');
  var searchEl = document.getElementById('search');
  var verdictEl = document.getElementById('verdict-filter');
  var freshnessEl = document.getElementById('freshness-filter');
  var sortEl = document.getElementById('sort');

  function allOpportunities() {
    return SAMPLES.concat(custom);
  }

  function scoredOpportunities() {
    var today = todayISO();
    return allOpportunities().map(function (opp) {
      return { opp: opp, result: scoring.scoreOpportunity(opp, today) };
    });
  }

  function formatNumber(value) {
    if (typeof value !== 'number' || !isFinite(value)) return 'Unknown — verify';
    return value.toLocaleString('en-US');
  }

  function bar(label, value, max, penalty) {
    var pct = max > 0 ? Math.min(100, Math.abs(value) / max * 100) : 0;
    return '<div class="bar-row"><span>' + escapeHtml(label) + '</span>' +
      '<span class="bar-track" aria-hidden="true"><span class="bar-fill' +
      (penalty ? ' penalty' : '') + '" style="display:block;width:' + pct + '%"></span></span>' +
      '<span class="bar-value">' + (value > 0 && penalty ? '−' : '') +
      escapeHtml(Math.abs(value)) + '</span></div>';
  }

  function cardHtml(entry) {
    var opp = entry.opp;
    var result = entry.result;
    var verdictClass = 'verdict-' + result.verdict.toLowerCase().replace(' ', '-');
    var url = safeUrl(opp.url);
    var chips = [];

    if (opp.sample) chips.push('<li class="chip sample">Sample · 10 Dec 2026</li>');
    if (opp.custom) chips.push('<li class="chip custom">Your entry · saved on this device</li>');
    var verification = result.verification;
    chips.push('<li class="chip freshness-' + escapeHtml(verification.state) + '">' +
      escapeHtml(verification.label) + '</li>');
    (opp.risks || []).forEach(function (key) {
      var flag = scoring.RISK_FLAGS[key];
      if (!flag) return;
      chips.push('<li class="chip' + (flag.hardNoGo ? ' hard' : '') + '">' +
        escapeHtml(flag.label) + '</li>');
    });
    if (!opp.risks || opp.risks.length === 0) {
      chips.push('<li class="chip sample">No risk flags recorded</li>');
    }

    var checklist = scoring.buildChecklist(opp, result, todayISO()).map(function (item) {
      var marker = item.status === 'pass' ? '✓' : (item.status === 'warn' ? '!' : '✕');
      return '<li class="' + escapeHtml(item.status) + '">' + marker + ' ' +
        escapeHtml(item.label) + '</li>';
    }).join('');

    var urgencyClass = result.expired ? 'urgency expired'
      : (result.daysLeft !== null && result.daysLeft < 7 ? 'urgency urgent' : 'urgency');
    var rewardText = opp.rewardLabel || (typeof opp.reward === 'number'
      ? formatNumber(opp.reward) + ' USD' : 'Unknown — verify');

    return '<article class="card">' +
      '<div class="card-top"><div>' +
        '<h3>' + escapeHtml(opp.title) + '</h3>' +
        '<p class="sponsor">' + escapeHtml(opp.sponsor || 'Sponsor unknown') + '</p>' +
      '</div>' +
      '<div class="score-badge" aria-label="Score ' + result.score + ' out of 100, verdict ' +
        escapeHtml(result.verdict) + '"><strong>' + result.score + '</strong>' +
        '<span class="' + verdictClass + '">' + escapeHtml(result.verdict) + '</span></div></div>' +

      '<ul class="chips">' + chips.join('') + '</ul>' +

      '<dl class="meta">' +
        '<div><dt>Reward pool</dt><dd>' + escapeHtml(rewardText) + '</dd></div>' +
        '<div><dt>Paid places</dt><dd>' + escapeHtml(formatNumber(opp.paidPlaces)) + '</dd></div>' +
        '<div><dt>Submissions</dt><dd>' + escapeHtml(formatNumber(opp.submissions)) +
          (result.submissionsPerPlace !== null
            ? ' (~' + result.submissionsPerPlace + '/place)' : '') + '</dd></div>' +
        '<div><dt>Deadline</dt><dd>' + escapeHtml(opp.deadline || 'Unknown — verify') +
          '<br><span class="' + urgencyClass + '">' + escapeHtml(result.urgency) +
          '</span></dd></div>' +
        '<div><dt>Last verified</dt><dd>' +
          escapeHtml(opp.lastVerified || 'Never — verify') + '</dd></div>' +
        '<div><dt>Source</dt><dd>' + (url
          ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(new URL(url).hostname) + '</a>'
          : 'No source URL recorded') + '</dd></div>' +
      '</dl>' +

      (verification.needsRecheck
        ? '<p class="stale-warning" role="note">⚠ ' + escapeHtml(verification.label) +
          '. Numbers on this card may have moved.</p>'
        : '') +

      (opp.notes ? '<p class="notes">' + escapeHtml(opp.notes) + '</p>' : '') +

      '<div class="breakdown" aria-label="Score breakdown">' +
        bar('Reward', result.breakdown.reward, 25, false) +
        bar('Paid places', result.breakdown.places, 20, false) +
        bar('Competition', result.breakdown.competition, 25, false) +
        bar('Effort', result.breakdown.effort, 15, false) +
        bar('Runway', result.breakdown.runway, 15, false) +
        bar('Risk penalty', Math.abs(result.breakdown.riskPenalty), 35, true) +
      '</div>' +

      '<details class="checklist"><summary>Go / no-go checklist</summary><ul>' +
        checklist + '</ul></details>' +

      '<div class="card-actions">' +
        (url ? '<a class="button" href="' + escapeHtml(url) +
          '" target="_blank" rel="noopener noreferrer">Open listing</a>' : '') +
        (opp.custom ? '<button type="button" class="button" data-verified="' +
          escapeHtml(opp.id) + '">I re-checked the source today</button>' : '') +
        (opp.custom ? '<button type="button" class="button danger" data-delete="' +
          escapeHtml(opp.id) + '">Delete my entry</button>' : '') +
      '</div>' +
    '</article>';
  }

  function renderSummary(scored) {
    var go = scored.filter(function (e) { return e.result.verdict === 'GO'; }).length;
    var maybe = scored.filter(function (e) { return e.result.verdict === 'MAYBE'; }).length;
    var noGo = scored.filter(function (e) { return e.result.verdict === 'NO-GO'; }).length;
    var recheck = scored.filter(function (e) {
      return e.result.verification.needsRecheck;
    }).length;
    summaryEl.innerHTML =
      '<div class="stat"><strong>' + scored.length + '</strong><span>opportunities tracked</span></div>' +
      '<div class="stat"><strong>' + go + '</strong><span>GO</span></div>' +
      '<div class="stat"><strong>' + maybe + '</strong><span>MAYBE — verify first</span></div>' +
      '<div class="stat"><strong>' + noGo + '</strong><span>NO-GO</span></div>' +
      '<div class="stat"><strong>' + recheck + '</strong><span>need re-check (stale/unverified)</span></div>';
  }

  function render() {
    var scored = scoredOpportunities();
    renderSummary(scored);

    var query = searchEl.value.trim().toLowerCase();
    var verdict = verdictEl.value;
    var visible = scored.filter(function (entry) {
      var haystack = (entry.opp.title + ' ' + (entry.opp.sponsor || '')).toLowerCase();
      if (query && haystack.indexOf(query) === -1) return false;
      if (verdict !== 'ALL' && entry.result.verdict !== verdict) return false;
      if (freshnessEl.value === 'fresh' && entry.result.verification.needsRecheck) return false;
      if (freshnessEl.value === 'recheck' && !entry.result.verification.needsRecheck) return false;
      return true;
    });

    visible.sort(function (a, b) {
      if (sortEl.value === 'deadline') {
        var ad = a.opp.deadline || '9999-12-31';
        var bd = b.opp.deadline || '9999-12-31';
        return ad < bd ? -1 : (ad > bd ? 1 : b.result.score - a.result.score);
      }
      if (sortEl.value === 'reward') {
        return (b.opp.reward || -1) - (a.opp.reward || -1);
      }
      if (sortEl.value === 'verified') {
        var av = a.opp.lastVerified || '0000-01-01';
        var bv = b.opp.lastVerified || '0000-01-01';
        return av < bv ? -1 : (av > bv ? 1 : b.result.score - a.result.score);
      }
      return b.result.score - a.result.score;
    });

    boardEl.innerHTML = visible.map(cardHtml).join('');
    emptyEl.hidden = visible.length !== 0;
  }

  function buildRiskOptions() {
    var container = document.getElementById('risk-options');
    container.innerHTML = Object.keys(scoring.RISK_FLAGS).map(function (key) {
      var flag = scoring.RISK_FLAGS[key];
      return '<label class="risk-option"><input type="checkbox" name="risks" value="' +
        escapeHtml(key) + '"><span>' + escapeHtml(flag.label) +
        ' <span aria-hidden="true">(−' + flag.penalty + ')</span></span></label>';
    }).join('');
  }

  function numberOrNull(value) {
    if (value === '' || value === null || value === undefined) return null;
    var parsed = Number(value);
    return isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function wireForm() {
    var form = document.getElementById('add-form');
    var errorEl = document.getElementById('form-error');

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var title = String(data.get('title') || '').trim();
      if (!title) {
        errorEl.textContent = 'Give the opportunity a title first.';
        errorEl.hidden = false;
        return;
      }
      var url = String(data.get('url') || '').trim();
      if (url && !safeUrl(url)) {
        errorEl.textContent = 'That source URL does not look like a valid http(s) link.';
        errorEl.hidden = false;
        return;
      }
      var lastVerified = String(data.get('lastVerified') || '') || null;
      if (lastVerified && lastVerified > todayISO()) {
        errorEl.textContent = 'Last-verified date cannot be in the future.';
        errorEl.hidden = false;
        return;
      }
      errorEl.hidden = true;

      custom.push({
        id: 'custom-' + Date.now().toString(36) + '-' +
          Math.random().toString(36).slice(2, 8),
        title: title,
        sponsor: String(data.get('sponsor') || '').trim(),
        reward: numberOrNull(data.get('reward')),
        paidPlaces: numberOrNull(data.get('paidPlaces')),
        submissions: numberOrNull(data.get('submissions')),
        deadline: String(data.get('deadline') || '') || null,
        effort: Number(data.get('effort')) || 3,
        risks: data.getAll('risks').map(String),
        url: url,
        lastVerified: lastVerified,
        notes: String(data.get('notes') || '').trim(),
        custom: true,
        sample: false
      });
      saveCustom(custom);
      form.reset();
      setVerifiedDefault(form);
      searchEl.value = '';
      verdictEl.value = 'ALL';
      sortEl.value = 'score';
      render();
      document.getElementById('board-heading').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('clear-custom').addEventListener('click', function () {
      if (custom.length === 0) return;
      custom = [];
      saveCustom(custom);
      render();
    });

    boardEl.addEventListener('click', function (event) {
      var verifiedButton = event.target.closest('[data-verified]');
      if (verifiedButton) {
        custom.forEach(function (item) {
          if (item.id === verifiedButton.dataset.verified) {
            item.lastVerified = todayISO();
          }
        });
        saveCustom(custom);
        render();
        return;
      }
      var button = event.target.closest('[data-delete]');
      if (!button) return;
      custom = custom.filter(function (item) { return item.id !== button.dataset.delete; });
      saveCustom(custom);
      render();
    });
  }

  function setVerifiedDefault(form) {
    var input = form.querySelector('[name="lastVerified"]');
    if (input) input.value = todayISO();
  }

  function wireBackup() {
    var statusEl = document.getElementById('backup-status');

    document.getElementById('export-backup').addEventListener('click', function () {
      if (custom.length === 0) {
        statusEl.textContent = 'No entries of your own to export yet — add one above first.';
        return;
      }
      var blob = new Blob(
        [scoring.serializeBackup(custom, todayISO())],
        { type: 'application/json' }
      );
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'bountyboard-backup-' + todayISO() + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      statusEl.textContent = 'Exported ' + custom.length + ' entr' +
        (custom.length === 1 ? 'y' : 'ies') + ' as JSON.';
    });

    document.getElementById('import-backup').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      file.text().then(function (text) {
        var parsed = scoring.parseBackup(text);
        var seen = {};
        custom.forEach(function (item) {
          seen[item.id] = true;
          seen[(item.title + '|' + (item.url || '')).toLowerCase()] = true;
        });
        var added = 0;
        var duplicates = 0;
        parsed.entries.forEach(function (entry) {
          var key = (entry.title + '|' + (entry.url || '')).toLowerCase();
          if ((entry.id && seen[entry.id]) || seen[key]) {
            duplicates += 1;
            return;
          }
          entry.id = entry.id || 'custom-import-' + Date.now().toString(36) + '-' +
            Math.random().toString(36).slice(2, 8);
          entry.sample = false;
          entry.custom = true;
          custom.push(entry);
          seen[entry.id] = true;
          seen[key] = true;
          added += 1;
        });
        saveCustom(custom);
        render();
        statusEl.textContent = 'Import done: ' + added + ' added, ' +
          duplicates + ' duplicate(s) skipped, ' + parsed.skipped + ' invalid skipped.';
      }).catch(function (error) {
        statusEl.textContent = 'Import failed: ' +
          (error && error.message ? error.message : 'could not read that file.');
      });
    });
  }

  searchEl.addEventListener('input', render);
  verdictEl.addEventListener('change', render);
  freshnessEl.addEventListener('change', render);
  sortEl.addEventListener('change', render);

  buildRiskOptions();
  wireForm();
  wireBackup();
  setVerifiedDefault(document.getElementById('add-form'));
  render();
})();
