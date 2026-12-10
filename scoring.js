/*
 * BountyBoard scoring model.
 * Pure functions only: no DOM, no network, no wallet.
 * The same file is loaded by index.html and required by the Node tests.
 */
(function (global) {
  'use strict';

  var RISK_FLAGS = {
    paid:           { label: 'Paid task / purchase required', penalty: 8 },
    kyc:            { label: 'KYC / identity documents', penalty: 8 },
    audience:       { label: 'Scored on reach / audience', penalty: 7 },
    aiBan:          { label: 'AI-generated content banned', penalty: 10, hardNoGo: true },
    walletFunding:  { label: 'Wallet funding / trading volume', penalty: 8 },
    referral:       { label: 'Referral sign-ups scored', penalty: 7 },
    region:         { label: 'Region / eligibility mismatch', penalty: 10, hardNoGo: true },
    signup:         { label: 'Extra platform sign-up required', penalty: 3 },
    longCommitment: { label: 'Multi-week commitment', penalty: 4 }
  };

  function isNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  /* Whole days from todayISO to deadlineISO (both YYYY-MM-DD), or null. */
  function daysUntil(deadlineISO, todayISO) {
    if (!deadlineISO || !todayISO) return null;
    var deadline = Date.parse(deadlineISO + 'T00:00:00Z');
    var today = Date.parse(todayISO + 'T00:00:00Z');
    if (!isFinite(deadline) || !isFinite(today)) return null;
    return Math.round((deadline - today) / 86400000);
  }

  function rewardScore(reward) {
    if (!isNumber(reward) || reward < 0) return 8; // unknown: neutral, verify it
    // Log scale so a 50,000 headline does not swamp every other factor.
    return clamp(Math.log10(reward + 1) / Math.log10(5001) * 25, 0, 25);
  }

  function placesScore(paidPlaces) {
    if (!isNumber(paidPlaces) || paidPlaces < 0) return 6; // unknown
    return clamp(paidPlaces / 15 * 20, 0, 20);
  }

  function competitionScore(submissions, paidPlaces) {
    if (!isNumber(submissions) || submissions < 0) return 8; // unknown
    var places = isNumber(paidPlaces) && paidPlaces > 0 ? paidPlaces : 5;
    var perPlace = submissions / places;
    return clamp(25 * Math.exp(-perPlace / 30), 0, 25);
  }

  function effortScore(effort) {
    var level = isNumber(effort) ? clamp(effort, 1, 5) : 3;
    return (6 - level) / 5 * 15;
  }

  function runwayScore(daysLeft) {
    if (daysLeft === null) return 6; // unknown deadline: neutral, verify it
    if (daysLeft < 0) return 0;
    if (daysLeft < 3) return 2;
    if (daysLeft < 7) return 6;
    if (daysLeft < 14) return 10;
    return 15;
  }

  /*
   * How trustworthy are the numbers on a card? Based only on the date the
   * builder last checked the source listing: fresh <= 3 days, aging 4-7,
   * stale > 7, missing/invalid date = never verified. This never changes
   * the score; it tells the builder when to re-check before trusting it.
   */
  var FRESH_DAYS = 3;
  var STALE_DAYS = 7;

  function verificationStatus(opp, todayISO) {
    opp = opp || {};
    var verified = typeof opp.lastVerified === 'string' ? opp.lastVerified : null;
    var age = verified ? daysUntil(todayISO, verified) : null;
    if (!verified || age === null) {
      return {
        state: 'missing', ageDays: null, needsRecheck: true,
        label: 'Not verified — check the source listing'
      };
    }
    if (age < 0) {
      return {
        state: 'future', ageDays: age, needsRecheck: true,
        label: 'Verified date is in the future (' + verified + ') — fix it'
      };
    }
    if (age <= FRESH_DAYS) {
      return {
        state: 'fresh', ageDays: age, needsRecheck: false,
        label: 'Verified ' + verified + (age === 0 ? ' (today)' : ' (' + age + 'd ago)')
      };
    }
    if (age <= STALE_DAYS) {
      return {
        state: 'aging', ageDays: age, needsRecheck: false,
        label: 'Verified ' + verified + ' (' + age + 'd ago) — re-check soon'
      };
    }
    return {
      state: 'stale', ageDays: age, needsRecheck: true,
      label: 'Stale: last verified ' + verified + ' (' + age + 'd ago) — re-check the source'
    };
  }

  function urgencyLabel(daysLeft) {
    if (daysLeft === null) return 'Deadline unknown — verify';
    if (daysLeft < 0) return 'Expired ' + Math.abs(daysLeft) + 'd ago';
    if (daysLeft === 0) return 'Due today';
    if (daysLeft === 1) return 'Due tomorrow';
    if (daysLeft < 7) return 'Due in ' + daysLeft + ' days — urgent';
    if (daysLeft < 14) return 'Due in ' + daysLeft + ' days';
    return 'Due in ' + daysLeft + ' days — comfortable runway';
  }

  /*
   * Score an opportunity 0–100.
   * Weights: reward 25, paid places 20, competition 25, effort 15, runway 15,
   * minus risk-flag penalties. Unknown inputs score neutrally and are surfaced
   * in the checklist instead of being silently treated as good or bad.
   */
  function scoreOpportunity(opp, todayISO) {
    opp = opp || {};
    var risks = Array.isArray(opp.risks) ? opp.risks : [];
    var riskPenalty = 0;
    var hardNoGoReasons = [];
    risks.forEach(function (key) {
      var flag = RISK_FLAGS[key];
      if (!flag) return;
      riskPenalty += flag.penalty;
      if (flag.hardNoGo) hardNoGoReasons.push(flag.label);
    });
    riskPenalty = Math.min(riskPenalty, 35);

    var daysLeft = daysUntil(opp.deadline, todayISO);
    var breakdown = {
      reward: round1(rewardScore(opp.reward)),
      places: round1(placesScore(opp.paidPlaces)),
      competition: round1(competitionScore(opp.submissions, opp.paidPlaces)),
      effort: round1(effortScore(opp.effort)),
      runway: round1(runwayScore(daysLeft)),
      riskPenalty: -riskPenalty
    };
    var gross = breakdown.reward + breakdown.places + breakdown.competition +
      breakdown.effort + breakdown.runway;
    var score = Math.round(clamp(gross - riskPenalty, 0, 100));

    var expired = daysLeft !== null && daysLeft < 0;
    var verdict;
    if (expired || hardNoGoReasons.length > 0) verdict = 'NO-GO';
    else if (score >= 65) verdict = 'GO';
    else if (score >= 45) verdict = 'MAYBE';
    else verdict = 'NO-GO';

    var submissionsPerPlace = null;
    if (isNumber(opp.submissions) && isNumber(opp.paidPlaces) && opp.paidPlaces > 0) {
      submissionsPerPlace = round1(opp.submissions / opp.paidPlaces);
    }

    return {
      score: score,
      verdict: verdict,
      breakdown: breakdown,
      daysLeft: daysLeft,
      urgency: urgencyLabel(daysLeft),
      submissionsPerPlace: submissionsPerPlace,
      hardNoGoReasons: hardNoGoReasons,
      expired: expired,
      verification: verificationStatus(opp, todayISO)
    };
  }

  /* Plain-language go / no-go checklist for one opportunity. */
  function buildChecklist(opp, result, todayISO) {
    opp = opp || {};
    result = result || scoreOpportunity(opp, todayISO || null);
    var risks = Array.isArray(opp.risks) ? opp.risks : [];
    var items = [];

    if (result.expired) {
      items.push({ label: 'Deadline has passed — do not start', status: 'fail' });
    } else if (result.daysLeft === null) {
      items.push({ label: 'Confirm the real deadline on the listing', status: 'warn' });
    } else if (result.daysLeft < 7) {
      items.push({ label: 'Less than a week left — only start if a draft already exists', status: 'warn' });
    } else {
      items.push({ label: 'Deadline runway looks workable (' + result.daysLeft + ' days)', status: 'pass' });
    }

    if (!isNumber(opp.reward)) {
      items.push({ label: 'Reward amount is unknown — verify before investing effort', status: 'warn' });
    } else if (!isNumber(opp.paidPlaces)) {
      items.push({ label: 'Paid places unknown — a big headline reward may pay very few people', status: 'warn' });
    } else {
      items.push({
        label: opp.paidPlaces + ' paid place' + (opp.paidPlaces === 1 ? '' : 's') +
          ' for a ' + opp.reward + ' reward pool',
        status: opp.paidPlaces >= 10 ? 'pass' : 'warn'
      });
    }

    if (result.submissionsPerPlace === null) {
      items.push({ label: 'Submission count unknown — check how crowded it already is', status: 'warn' });
    } else if (result.submissionsPerPlace > 40) {
      items.push({
        label: 'Crowded: ~' + result.submissionsPerPlace + ' submissions per paid place',
        status: 'fail'
      });
    } else if (result.submissionsPerPlace > 15) {
      items.push({
        label: 'Competitive: ~' + result.submissionsPerPlace + ' submissions per paid place',
        status: 'warn'
      });
    } else {
      items.push({
        label: 'Field is still thin: ~' + result.submissionsPerPlace + ' submissions per paid place',
        status: 'pass'
      });
    }

    risks.forEach(function (key) {
      var flag = RISK_FLAGS[key];
      if (!flag) return;
      items.push({
        label: flag.label + (flag.hardNoGo ? ' — hard blocker for this workflow' : ''),
        status: flag.hardNoGo ? 'fail' : 'warn'
      });
    });
    if (risks.length === 0) {
      items.push({ label: 'No risk flags recorded — re-read the brief for hidden requirements', status: 'pass' });
    }

    var effort = isNumber(opp.effort) ? clamp(opp.effort, 1, 5) : 3;
    items.push({
      label: 'Effort level ' + effort + '/5' +
        (effort >= 4 ? ' — schedule real build time, not spare minutes' : ''),
      status: effort >= 4 ? 'warn' : 'pass'
    });

    var verification = result.verification || verificationStatus(opp, todayISO || null);
    items.push({
      label: verification.label,
      status: verification.state === 'fresh' ? 'pass'
        : (verification.state === 'aging' ? 'warn' : 'fail')
    });
    if (!opp.url) {
      items.push({ label: 'No source URL recorded — add the listing link so numbers can be re-checked', status: 'warn' });
    }

    items.push({
      label: 'Verdict: ' + result.verdict + ' (' + result.score + '/100). ' +
        'A score is a filter, not a promise of payment.',
      status: result.verdict === 'GO' ? 'pass' : (result.verdict === 'MAYBE' ? 'warn' : 'fail')
    });

    return items;
  }

  /*
   * Backup export/import for the builder's own entries. Pure validation so
   * a malformed or hostile file cannot inject markup, javascript: URLs,
   * unknown risk flags, or absurd numbers into the board.
   */
  var BACKUP_FORMAT = 'bountyboard-backup';
  var BACKUP_VERSION = 1;
  var MAX_IMPORT_ENTRIES = 200;

  function cleanText(value, maxLength) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
  }

  function cleanNumber(value) {
    return isNumber(value) && value >= 0 && value <= 1e9 ? value : null;
  }

  function cleanDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    return isFinite(Date.parse(value + 'T00:00:00Z')) ? value : null;
  }

  function cleanUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      var parsed = new URL(value.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (error) { /* fall through */ }
    return '';
  }

  /* Returns a safe opportunity object, or null if it has no usable title. */
  function normalizeOpportunity(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var title = cleanText(raw.title, 120);
    if (!title) return null;
    var risks = Array.isArray(raw.risks)
      ? raw.risks.filter(function (key) { return !!RISK_FLAGS[key]; })
      : [];
    return {
      id: cleanText(raw.id, 80) || null,
      title: title,
      sponsor: cleanText(raw.sponsor, 80),
      reward: cleanNumber(raw.reward),
      rewardLabel: cleanText(raw.rewardLabel, 40) || null,
      paidPlaces: cleanNumber(raw.paidPlaces),
      submissions: cleanNumber(raw.submissions),
      deadline: cleanDate(raw.deadline),
      effort: isNumber(raw.effort) ? clamp(Math.round(raw.effort), 1, 5) : 3,
      risks: risks,
      url: cleanUrl(raw.url),
      lastVerified: cleanDate(raw.lastVerified),
      notes: cleanText(raw.notes, 500)
    };
  }

  function serializeBackup(entries, exportedAtISO) {
    var clean = (Array.isArray(entries) ? entries : [])
      .map(normalizeOpportunity)
      .filter(Boolean);
    return JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: exportedAtISO || null,
      entries: clean
    }, null, 2);
  }

  /*
   * Parse a backup file. Accepts the wrapped format above or a bare array.
   * Returns { entries, skipped } or throws with a plain-language message.
   */
  function parseBackup(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error('That file is not valid JSON.');
    }
    var list = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && parsed.format === BACKUP_FORMAT && Array.isArray(parsed.entries)) {
      if (parsed.version > BACKUP_VERSION) {
        throw new Error('That backup was made by a newer BountyBoard version.');
      }
      list = parsed.entries;
    }
    if (!list) throw new Error('That JSON is not a BountyBoard backup.');
    if (list.length > MAX_IMPORT_ENTRIES) {
      throw new Error('Backup has more than ' + MAX_IMPORT_ENTRIES + ' entries; refusing to import.');
    }
    var entries = [];
    var skipped = 0;
    list.forEach(function (raw) {
      var clean = normalizeOpportunity(raw);
      if (clean) entries.push(clean); else skipped += 1;
    });
    return { entries: entries, skipped: skipped };
  }

  var api = {
    RISK_FLAGS: RISK_FLAGS,
    FRESH_DAYS: FRESH_DAYS,
    STALE_DAYS: STALE_DAYS,
    daysUntil: daysUntil,
    urgencyLabel: urgencyLabel,
    verificationStatus: verificationStatus,
    scoreOpportunity: scoreOpportunity,
    buildChecklist: buildChecklist,
    normalizeOpportunity: normalizeOpportunity,
    serializeBackup: serializeBackup,
    parseBackup: parseBackup
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.BountyScoring = api;
})(typeof window !== 'undefined' ? window : globalThis);
