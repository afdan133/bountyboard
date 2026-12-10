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
      expired: expired
    };
  }

  /* Plain-language go / no-go checklist for one opportunity. */
  function buildChecklist(opp, result) {
    opp = opp || {};
    result = result || scoreOpportunity(opp, null);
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

    items.push({
      label: 'Verdict: ' + result.verdict + ' (' + result.score + '/100). ' +
        'A score is a filter, not a promise of payment.',
      status: result.verdict === 'GO' ? 'pass' : (result.verdict === 'MAYBE' ? 'warn' : 'fail')
    });

    return items;
  }

  var api = {
    RISK_FLAGS: RISK_FLAGS,
    daysUntil: daysUntil,
    urgencyLabel: urgencyLabel,
    scoreOpportunity: scoreOpportunity,
    buildChecklist: buildChecklist
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.BountyScoring = api;
})(typeof window !== 'undefined' ? window : globalThis);
