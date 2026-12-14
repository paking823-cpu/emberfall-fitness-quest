/* Emberfall: the built-in Sage. Fixed rules that answer from the user's own data. Pure: no DOM. */
'use strict';

const INTENTS = [
  ['pain', /\b(hurts?|pain|painful|injur\w*|aches?|aching|sprain\w*|tweak\w*|strain\w*)\b/],
  ['substitute', /\b(swap|substitut\w*|replace|alternative\w*|instead of|can'?t do|cannot do)\b/],
  ['calories', /\b(calorie\w*|kcal|budget)\b|how much (can|should) i eat|left to eat/],
  ['protein', /\b(protein|macros?)\b/],
  ['meal', /what (should|can|do) i eat|\b(meal|snack|hungry|dinner|lunch|breakfast|recipe|food idea\w*)\b/],
  ['plateau', /\b(plateau\w*|stuck|stall\w*)\b|not (losing|gaining|improving|progressing)/],
  ['progress', /\b(progress|prs?|records?|stronger|improv\w*|stats)\b|how am i doing/],
  ['recovery', /\b(sore|soreness|doms|recover\w*|rest day|sleep|tired|fatigue\w*|exhausted)\b/],
  ['rank', /\b(rank\w*|level\w*|xp|arena|leaderboard|friends?|compete)\b/],
  ['motivation', /\b(motivat\w*|lazy|give up|discourag\w*|skip\w*)\b|don'?t feel like/],
  ['workout', /\b(workout|train\w*|routine|quest|exercise|lift\w*|gym)\b|what should i do today/],
  ['cardio', /\b(cardio|run|running|jog\w*|cycl\w*|bike|endurance|stamina|steps|walk\w*)\b/],
  ['weightloss', /\b(lose weight|fat|cut|cutting|lean|slim)\b/],
  ['muscle', /\b(muscle|bulk\w*|gain\w*|grow|bigger|size)\b/],
  ['greeting', /^(hi|hello|hey|greetings|yo|good (morning|evening|afternoon))\b/],
  ['help', /\b(help|what can you)\b/],
];

function matchIntent(text) {
  const t = String(text || '').toLowerCase().trim();
  for (const [id, re] of INTENTS) if (re.test(t)) return id;
  return 'fallback';
}

function exName(id, state) { const e = getEx(id, state); return e ? e.name : id; }
function goalLabel(state) { return (GOALS[state.profile.goal] || GOALS.general).label.toLowerCase(); }

function planDayText(day, state) {
  return day.items.map(it => {
    const n = exName(it.exId, state);
    return it.minutes ? '- ' + n + ': ' + it.minutes + ' min' : '- ' + n + ': ' + it.sets + ' x ' + it.reps;
  }).join('\n');
}

// Find the exercise the user named. Scores shared words, ignoring equipment words.
function findExerciseInText(text, state) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9 -]/g, ' ') + ' ';
  const skip = new Set(['barbell', 'dumbbell', 'one-arm', 'standing', 'seated', 'cable', 'machine', 'bars', 'chairs', 'table', 'bar', 'reps', 'seconds', 'held']);
  let best = null, bestScore = 0;
  allExercises(state).forEach(e => {
    const words = e.name.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z0-9-]+/).filter(w => w.length >= 3 && !skip.has(w));
    if (!words.length) return;
    const hits = words.filter(w => t.indexOf(' ' + w + ' ') >= 0 || t.indexOf(' ' + w.replace(/-/g, ' ') + ' ') >= 0 || t.indexOf(' ' + w + 's ') >= 0).length;
    const score = hits / words.length + hits * 0.01;
    if (hits && score > bestScore) { best = e; bestScore = score; }
  });
  return best;
}

function alternativesFor(ex, state) {
  const allowed = EQUIP_ALLOWED[state.profile.equipment] || EQUIP_ALLOWED.gym;
  return allExercises(state)
    .filter(e => e.id !== ex.id && e.muscle === ex.muscle && allowed.includes(e.equip))
    .slice(0, 4);
}

function mealIdeas(state, remaining) {
  return FOODS.filter(f => f.kcal > 0 && f.kcal <= remaining)
    .map(f => ({ f, score: (f.p * 4) / f.kcal }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(x => x.f);
}

function todayCtx(state, now) {
  const key = dayKey(new Date(now));
  const tot = foodTotals(state, key);
  const tg = state.targets || { kcal: 2000, protein: 120, carbs: 200, fat: 60 };
  return { key, tot, tg, remaining: tg.kcal - tot.kcal, protLeft: tg.protein - tot.p };
}

function coachReply(text, state, now) {
  const intent = matchIntent(text);
  const p = state.profile;
  const c = todayCtx(state, now);
  const day = nextPlanDay(state);
  const units = p.units;
  const xp = totalXp(state);
  const lp = levelProgress(xp);
  const ws = finishedWorkouts(state);
  const st = streak(state, c.key);
  let out = '';
  let chips = [];
  let data = {};

  switch (intent) {
    case 'pain':
      out = 'Pain is a warning, not a challenge, ' + p.name + '. Stop any exercise that causes sharp pain, swelling or pain that gets worse as you go. ' +
        'Train the parts that feel fine, and keep the sore area moving gently only if it does not hurt.\n\n' +
        'If the pain is sharp, lasts more than a few days, or came from a fall or a pop, see a medical professional (a doctor or physiotherapist) before you train it again. I cannot examine you, so their word beats mine.';
      chips = ['Swap an exercise', 'What is my workout today?'];
      break;

    case 'substitute': {
      const ex = findExerciseInText(text, state);
      if (!ex) {
        out = 'Name the exercise you want to swap, for example "swap bench press".' + (day ? ' Today\'s quest has:\n' + planDayText(day, state) : '');
        chips = day ? day.items.slice(0, 3).map(it => 'Swap ' + exName(it.exId, state)) : [];
      } else {
        const alts = alternativesFor(ex, state);
        data.exId = ex.id;
        data.alts = alts.map(a => a.id);
        const eqLabel = (EQUIPMENT.find(e => e[0] === p.equipment) || EQUIPMENT[0])[1].toLowerCase();
        out = alts.length
          ? 'Good swaps for ' + ex.name + ' (' + ex.muscle + ') with your equipment (' + eqLabel + '):\n' + alts.map(a => '- ' + a.name).join('\n') + '\n\nKeep the same sets and reps, and pick a weight that leaves 1 to 3 reps in reserve.'
          : 'I found no other ' + ex.muscle + ' exercise for your equipment. Change the equipment in your profile, or add a custom exercise in Battle.';
        chips = ['What is my workout today?'];
      }
      break;
    }

    case 'calories':
      out = c.remaining >= 0
        ? 'You have ' + c.remaining + ' kcal left today. You have eaten ' + c.tot.kcal + ' of your ' + c.tg.kcal + ' kcal target.'
        : 'You are ' + (-c.remaining) + ' kcal over today\'s target. You have eaten ' + c.tot.kcal + ' of ' + c.tg.kcal + ' kcal. One day does not undo a week: get back on plan at the next meal.';
      out += '\nProtein: ' + c.tot.p + ' of ' + c.tg.protein + ' g. Carbs: ' + c.tot.c + ' of ' + c.tg.carbs + ' g. Fat: ' + c.tot.f + ' of ' + c.tg.fat + ' g.';
      out += '\n\nYour target comes from your stats (' + fmtWeight(p.weightKg, units) + ', ' + fmtHeight(p.heightCm, units) + ', age ' + p.age + '), your activity level and your goal to ' + goalLabel(state) + '.';
      data.remaining = c.remaining;
      chips = ['What should I eat next?', 'How much protein should I eat?'];
      break;

    case 'protein':
      out = 'Your protein target is ' + c.tg.protein + ' g a day (' + (GOALS[p.goal] || GOALS.general).protein + ' g per kg of body weight, set for your goal to ' + goalLabel(state) + '). ' +
        'Today you have ' + c.tot.p + ' g, so ' + (c.protLeft > 0 ? c.protLeft + ' g to go.' : 'you have hit it.') +
        '\n\nSpread it over 3 to 5 meals of 25 to 40 g. Easy sources: chicken, fish, eggs, Greek yogurt, cottage cheese, tofu, lentils, whey.';
      chips = ['What should I eat next?', 'How many calories do I have left?'];
      break;

    case 'meal': {
      if (c.remaining <= 40) {
        out = 'You are at your calorie target for today (' + c.tot.kcal + ' of ' + c.tg.kcal + ' kcal). If you are hungry, have water, tea, or a big bowl of greens.';
        data.foods = [];
      } else {
        const ideas = mealIdeas(state, c.remaining);
        data.foods = ideas.map(f => f.name);
        out = 'You have ' + c.remaining + ' kcal left' + (c.protLeft > 0 ? ' and need ' + c.protLeft + ' g more protein' : '') + '. Protein-rich picks that fit:\n' +
          ideas.map(f => '- ' + f.name + ' (' + f.serving + '): ' + f.kcal + ' kcal, ' + f.p + ' g protein').join('\n') +
          '\n\nAdd vegetables for volume. Log it in the Feast tab.';
      }
      chips = ['How many calories do I have left?'];
      break;
    }

    case 'plateau': {
      out = 'Plateaus are part of every campaign. Check these, in order:\n' +
        '1. Are you logging every meal? Hidden calories stall fat loss; too few calories stall muscle gain.\n' +
        '2. Add weight or reps a little each week. Use the "try" weight shown in Battle.\n' +
        '3. Sleep 7 to 9 hours.\n' +
        '4. After 6 to 8 hard weeks, take a lighter week (about half the sets).';
      if (p.goal === 'lose') out += '\n\nFor fat loss, judge by the weekly average weight, not single days. If it has not moved in 2 to 3 weeks, cut about 150 kcal.';
      chips = ['How is my progress?'];
      break;
    }

    case 'progress': {
      if (!ws.length) {
        out = 'No battles logged yet. Finish your first workout and I will track your records from then on.';
        chips = ['What is my workout today?'];
        break;
      }
      const recent = ws.slice(-5);
      const prs = ws.reduce((n, w) => n + (w.prs || []).length, 0);
      const vol = recent.reduce((s, w) => s + workoutVolume(w), 0);
      const lines = recent.slice().reverse().map(w => '- ' + dayKey(new Date(w.finishedAt)) + ': ' + w.name + ', ' + workoutSetCount(w) + ' sets, ' + fmtWeight(workoutVolume(w), units) + ' moved');
      out = 'You have finished ' + ws.length + ' workout' + (ws.length > 1 ? 's' : '') + ' and set ' + prs + ' personal record' + (prs === 1 ? '' : 's') + '. ' +
        'Your streak is ' + st + ' day' + (st === 1 ? '' : 's') + ' and you are level ' + lp.level + '.\n\nRecent battles:\n' + lines.join('\n') +
        '\n\nThose ' + recent.length + ' sessions moved ' + fmtWeight(vol, units) + ' in total.';
      const wl = state.weightLog || [];
      if (wl.length >= 2) {
        const diff = wl[wl.length - 1].kg - wl[0].kg;
        out += '\nBody weight: ' + (diff >= 0 ? '+' : '') + fmtWeight(diff, units) + ' since you started.';
      }
      chips = ['I hit a plateau', 'What is my workout today?'];
      break;
    }

    case 'recovery':
      out = 'Recovery is where the gains are forged. Sleep 7 to 9 hours, eat your protein (' + c.tg.protein + ' g), and drink water.\n' +
        'Mild soreness is normal 1 to 2 days after training. Light movement such as a walk helps. If a muscle is very sore, train other parts today.' +
        '\nYou train ' + p.daysPerWeek + ' days a week, so keep at least one full rest day.';
      chips = ['What is my workout today?'];
      break;

    case 'rank': {
      const ri = rankIndex(lp.level);
      const next = RANKS[ri + 1];
      out = 'You are level ' + lp.level + ', ' + RANKS[ri][1] + ', with ' + xp + ' XP. ' + (lp.need - lp.into) + ' XP to the next level.' +
        (next ? ' The next rank, ' + next[1] + ', comes at level ' + next[0] + '.' : ' You hold the highest rank.') +
        '\n\nEarn XP by finishing workouts (more for sets and records), logging food, hitting your calorie and protein targets, keeping your streak, and earning achievements. ' +
        'Your class (' + CLASSES[p.cls].name + ') gives ' + CLASSES[p.cls].perk + '.\n\nIn the Arena, share your banner code with friends and paste theirs to compare.';
      chips = ['What is my workout today?'];
      break;
    }

    case 'motivation':
      out = 'Every legend had days they did not want to march. Make the deal small: put on your shoes and do one warm-up set. Most days, the rest follows.' +
        (st ? '\nYou are on a ' + st + '-day streak. Do not let the flame go out.' : '\nStart a streak today. Even logging a meal counts.') +
        (day ? '\nToday\'s quest is ' + day.name + '.' : '');
      chips = ['What is my workout today?'];
      break;

    case 'workout':
      if (!day) { out = 'You have no plan yet. Finish setting up your profile.'; break; }
      out = 'Today\'s quest: ' + day.name + '.\n' + planDayText(day, state) +
        '\n\nThis plan is built for your goal to ' + goalLabel(state) + ', ' + p.daysPerWeek + ' days a week, with ' + (EQUIPMENT.find(e => e[0] === p.equipment) || EQUIPMENT[0])[1].toLowerCase() + '. ' +
        'Warm up for 5 minutes, then start each lift with a lighter set. Open Battle and tap Begin.';
      data.dayId = day.id;
      chips = ['Swap an exercise', 'How many calories do I have left?'];
      break;

    case 'cardio':
      out = 'For your goal to ' + goalLabel(state) + ': ' +
        (p.goal === 'endurance' ? 'build up time slowly, about 10% more per week, and keep most sessions at a pace where you can still talk.'
          : p.goal === 'lose' ? 'cardio helps, but food matters more. Add walks and the ' + (GOALS.lose.cardio) + '-minute finisher in your plan.'
            : 'two or three 20 to 30 minute sessions a week keep the heart strong without hurting strength gains.') +
        '\nLog cardio in Battle with minutes and distance.';
      chips = ['What is my workout today?'];
      break;

    case 'weightloss':
      out = 'Fat loss is a calorie deficit kept up over weeks. Your target is ' + c.tg.kcal + ' kcal' + (p.goal === 'lose' ? ', about 20% under what you burn (' + c.tg.tdee + ' kcal)' : '') + '. ' +
        'Keep protein high (' + c.tg.protein + ' g) and keep lifting so the weight you lose is fat, not muscle. Aim for about 0.5 to 1% of body weight a week.' +
        (p.goal !== 'lose' ? '\n\nYour current goal is to ' + goalLabel(state) + '. Change it in your profile if fat loss is now the aim.' : '');
      chips = ['How many calories do I have left?', 'What should I eat next?'];
      break;

    case 'muscle':
      out = 'Muscle grows from hard sets, enough protein and enough food. Aim for 10 to 20 hard sets per muscle per week, add reps or weight over time, eat ' + c.tg.protein + ' g protein, and sleep well.' +
        (p.goal === 'muscle' ? ' Your target of ' + c.tg.kcal + ' kcal is a small surplus over what you burn (' + c.tg.tdee + ' kcal).' : '\n\nYour current goal is to ' + goalLabel(state) + '. Change it in your profile if muscle is now the aim.');
      chips = ['What is my workout today?', 'How much protein should I eat?'];
      break;

    case 'greeting':
      out = 'Well met, ' + p.name + '. ' + (day ? 'Today\'s quest is ' + day.name + '. ' : '') + 'You have ' + Math.max(0, c.remaining) + ' kcal left today. What do you need?';
      chips = SAGE_CHIPS.slice(0, 4);
      break;

    case 'help':
      out = 'Ask me about your workout today, swapping an exercise, calories left, protein, what to eat, your progress, plateaus, soreness, cardio, or how to rank up. I answer from your profile and logs.';
      chips = SAGE_CHIPS.slice(0, 6);
      break;

    default:
      out = 'I am not sure what you mean, ' + p.name + '. Here is where you stand: level ' + lp.level + ', ' + st + '-day streak, ' + Math.max(0, c.remaining) + ' kcal left today' + (day ? ', and today\'s quest is ' + day.name : '') + '. Try one of these questions.';
      chips = SAGE_CHIPS.slice(0, 5);
  }
  return { intent, text: out, chips, data };
}

function buildSystemPrompt(state, now) {
  const p = state.profile;
  const c = todayCtx(state, now);
  const day = nextPlanDay(state);
  const ws = finishedWorkouts(state).slice(-5);
  const units = p.units;
  const items = foodDay(state, c.key).items.map(it => '- ' + it.meal + ': ' + it.name + ' x' + it.qty + ' (' + Math.round(it.kcal * it.qty) + ' kcal, ' + Math.round(it.p * it.qty) + ' g protein)');
  const wLines = ws.map(w => '- ' + dayKey(new Date(w.finishedAt)) + ' ' + w.name + ': ' + (w.entries || []).map(en => {
    const sets = doneSets(en);
    const ex = getEx(en.exId, state);
    if (!ex || !sets.length) return null;
    if (ex.kind === 'c') return ex.name + ' ' + sets.map(s => (s.min || 0) + ' min' + (s.km ? ' ' + s.km + ' km' : '')).join(', ');
    return ex.name + ' ' + sets.map(s => (s.w ? dispW(s.w, units) + weightUnit(units) + 'x' : '') + s.reps).join(', ');
  }).filter(Boolean).join('; '));
  const lp = levelProgress(totalXp(state));
  return [
    'You are the Sage of Emberfall, the coach inside a fantasy-themed fitness app. Speak with a light touch of fantasy flavour, but give clear, practical, safe advice in plain words and short paragraphs. Use plain text only: no markdown headings, tables or bold.',
    'Base every answer on the user\'s data below. Use their units (' + weightUnit(units) + '). Do not invent logged data. For pain, injury, illness, eating disorders or medical conditions, advise seeing a qualified professional. Never recommend eating below the calorie target given here.',
    '',
    'PROFILE: name ' + p.name + '; class ' + CLASSES[p.cls].name + '; sex ' + p.sex + '; age ' + p.age + '; height ' + fmtHeight(p.heightCm, units) + '; weight ' + fmtWeight(p.weightKg, units) + '; goal: ' + goalLabel(state) + '; activity: ' + p.activity + '; experience: ' + p.experience + '; equipment: ' + p.equipment + '; trains ' + p.daysPerWeek + ' days a week.',
    'TARGETS: ' + c.tg.kcal + ' kcal a day (maintenance about ' + c.tg.tdee + '), protein ' + c.tg.protein + ' g, carbs ' + c.tg.carbs + ' g, fat ' + c.tg.fat + ' g.',
    'TODAY (' + c.key + '): eaten ' + c.tot.kcal + ' kcal, protein ' + c.tot.p + ' g, carbs ' + c.tot.c + ' g, fat ' + c.tot.f + ' g; ' + c.remaining + ' kcal left.',
    items.length ? 'TODAY\'S FOOD:\n' + items.join('\n') : 'TODAY\'S FOOD: nothing logged yet.',
    day ? 'NEXT PLANNED WORKOUT: ' + day.name + '\n' + planDayText(day, state) : 'NO PLAN YET.',
    wLines.length ? 'RECENT WORKOUTS:\n' + wLines.join('\n') : 'RECENT WORKOUTS: none yet.',
    'GAME: level ' + lp.level + ' (' + rankForLevel(lp.level) + '), streak ' + streak(state, c.key) + ' days.',
  ].join('\n');
}
