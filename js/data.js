/* Emberfall: game data. All names, numbers and art here are original. */
'use strict';

// kind: w = weight x reps, b = bodyweight reps (extra weight optional), c = cardio (minutes, km)
const EXERCISES = [
  ['bb_squat', 'Barbell Back Squat', 'legs', 'barbell', 'w'],
  ['front_squat', 'Front Squat', 'legs', 'barbell', 'w'],
  ['goblet_squat', 'Goblet Squat', 'legs', 'dumbbell', 'w'],
  ['bw_squat', 'Bodyweight Squat', 'legs', 'body', 'b'],
  ['leg_press', 'Leg Press', 'legs', 'machine', 'w'],
  ['lunge', 'Dumbbell Lunge', 'legs', 'dumbbell', 'w'],
  ['split_squat', 'Bulgarian Split Squat', 'legs', 'dumbbell', 'w'],
  ['bw_lunge', 'Walking Lunge', 'legs', 'body', 'b'],
  ['rdl', 'Romanian Deadlift', 'hamstrings', 'barbell', 'w'],
  ['db_rdl', 'Dumbbell Romanian Deadlift', 'hamstrings', 'dumbbell', 'w'],
  ['deadlift', 'Deadlift', 'back', 'barbell', 'w'],
  ['leg_curl', 'Leg Curl', 'hamstrings', 'machine', 'w'],
  ['glute_bridge', 'Glute Bridge', 'glutes', 'body', 'b'],
  ['hip_thrust', 'Barbell Hip Thrust', 'glutes', 'barbell', 'w'],
  ['calf_raise', 'Standing Calf Raise', 'calves', 'body', 'b'],
  ['bench', 'Barbell Bench Press', 'chest', 'barbell', 'w'],
  ['db_bench', 'Dumbbell Bench Press', 'chest', 'dumbbell', 'w'],
  ['incline_db', 'Incline Dumbbell Press', 'chest', 'dumbbell', 'w'],
  ['pushup', 'Push-up', 'chest', 'body', 'b'],
  ['dip', 'Dip (bars or chairs)', 'chest', 'body', 'b'],
  ['cable_fly', 'Cable Fly', 'chest', 'cable', 'w'],
  ['ohp', 'Overhead Press', 'shoulders', 'barbell', 'w'],
  ['db_ohp', 'Dumbbell Shoulder Press', 'shoulders', 'dumbbell', 'w'],
  ['pike_pushup', 'Pike Push-up', 'shoulders', 'body', 'b'],
  ['lat_raise', 'Lateral Raise', 'shoulders', 'dumbbell', 'w'],
  ['face_pull', 'Face Pull', 'shoulders', 'cable', 'w'],
  ['row', 'Barbell Row', 'back', 'barbell', 'w'],
  ['db_row', 'One-arm Dumbbell Row', 'back', 'dumbbell', 'w'],
  ['pullup', 'Pull-up', 'back', 'body', 'b'],
  ['lat_pulldown', 'Lat Pulldown', 'back', 'cable', 'w'],
  ['inverted_row', 'Inverted Row (table or bar)', 'back', 'body', 'b'],
  ['seated_row', 'Seated Cable Row', 'back', 'cable', 'w'],
  ['curl', 'Barbell Curl', 'arms', 'barbell', 'w'],
  ['db_curl', 'Dumbbell Curl', 'arms', 'dumbbell', 'w'],
  ['hammer_curl', 'Hammer Curl', 'arms', 'dumbbell', 'w'],
  ['tri_pushdown', 'Triceps Pushdown', 'arms', 'cable', 'w'],
  ['skull', 'Dumbbell Skull Crusher', 'arms', 'dumbbell', 'w'],
  ['diamond_pushup', 'Diamond Push-up', 'arms', 'body', 'b'],
  ['plank', 'Plank (reps = seconds held)', 'core', 'body', 'b'],
  ['hanging_raise', 'Hanging Leg Raise', 'core', 'body', 'b'],
  ['crunch', 'Crunch', 'core', 'body', 'b'],
  ['russian_twist', 'Russian Twist', 'core', 'body', 'b'],
  ['burpee', 'Burpee', 'full body', 'body', 'b'],
  ['kb_swing', 'Kettlebell Swing', 'full body', 'dumbbell', 'w'],
  ['run', 'Run', 'cardio', 'cardio', 'c'],
  ['cycle', 'Cycling', 'cardio', 'cardio', 'c'],
  ['row_erg', 'Rowing Machine', 'cardio', 'cardio', 'c'],
  ['walk', 'Brisk Walk', 'cardio', 'cardio', 'c'],
  ['jump_rope', 'Jump Rope', 'cardio', 'cardio', 'c'],
].map(([id, name, muscle, equip, kind]) => ({ id, name, muscle, equip, kind }));

const MUSCLES = ['legs', 'hamstrings', 'glutes', 'calves', 'chest', 'shoulders', 'back', 'arms', 'core', 'full body', 'cardio'];

// Slot -> exercise for [full gym, dumbbells only, bodyweight only]
const SLOTS = {
  squat: ['bb_squat', 'goblet_squat', 'bw_squat'],
  hinge: ['rdl', 'db_rdl', 'glute_bridge'],
  deadlift: ['deadlift', 'db_rdl', 'glute_bridge'],
  legacc: ['leg_press', 'split_squat', 'bw_lunge'],
  hamacc: ['leg_curl', 'lunge', 'bw_squat'],
  glute: ['hip_thrust', 'lunge', 'glute_bridge'],
  calf: ['calf_raise', 'calf_raise', 'calf_raise'],
  hpush: ['bench', 'db_bench', 'pushup'],
  ipush: ['incline_db', 'incline_db', 'dip'],
  vpush: ['ohp', 'db_ohp', 'pike_pushup'],
  hpull: ['row', 'db_row', 'inverted_row'],
  vpull: ['lat_pulldown', 'pullup', 'pullup'],
  lateral: ['lat_raise', 'lat_raise', 'burpee'],
  biceps: ['curl', 'db_curl', 'diamond_pushup'],
  biceps2: ['hammer_curl', 'hammer_curl', 'crunch'],
  triceps: ['tri_pushdown', 'skull', 'diamond_pushup'],
  core: ['hanging_raise', 'russian_twist', 'plank'],
  core2: ['plank', 'plank', 'crunch'],
  cardio: ['row_erg', 'run', 'run'],
};

const DAY_TEMPLATES = {
  fullA: ['Full Body: Vanguard', ['squat', 'hpush', 'hpull', 'vpush', 'core']],
  fullB: ['Full Body: Rearguard', ['deadlift', 'vpull', 'ipush', 'legacc', 'core2']],
  fullC: ['Full Body: Skirmish', ['squat', 'ipush', 'hpull', 'lateral', 'hinge', 'core']],
  upperA: ['Upper: Shieldwall', ['hpush', 'hpull', 'vpush', 'vpull', 'biceps', 'triceps']],
  lowerA: ['Lower: Rootstride', ['squat', 'hinge', 'legacc', 'calf', 'core']],
  upperB: ['Upper: Banner', ['ipush', 'vpull', 'vpush', 'hpull', 'lateral', 'core2']],
  lowerB: ['Lower: Stonestep', ['deadlift', 'legacc', 'hamacc', 'calf', 'core2']],
  push: ['Push: Battering Ram', ['hpush', 'vpush', 'ipush', 'lateral', 'triceps']],
  pull: ['Pull: Grappling Hook', ['vpull', 'hpull', 'biceps', 'biceps2', 'core']],
  legs: ['Legs: Siege Tower', ['squat', 'hinge', 'legacc', 'glute', 'calf']],
};

const SPLITS = {
  2: ['fullA', 'fullB'],
  3: ['fullA', 'fullB', 'fullC'],
  4: ['upperA', 'lowerA', 'upperB', 'lowerB'],
  5: ['push', 'pull', 'legs', 'upperA', 'lowerA'],
  6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
};

const GOALS = {
  lose: { label: 'Lose fat', blurb: 'Lean out while keeping strength', kcal: -0.2, protein: 2.0, main: [3, 12], acc: [3, 12], cardio: 20 },
  muscle: { label: 'Build muscle', blurb: 'Grow size with steady volume', kcal: 0.1, protein: 1.8, main: [4, 10], acc: [3, 12], cardio: 0 },
  strength: { label: 'Get stronger', blurb: 'Heavier lifts, lower reps', kcal: 0.05, protein: 1.8, main: [5, 5], acc: [3, 8], cardio: 0 },
  endurance: { label: 'Endurance', blurb: 'More stamina, more miles', kcal: 0, protein: 1.5, main: [3, 15], acc: [3, 15], cardio: 25 },
  general: { label: 'General fitness', blurb: 'Feel better, move better', kcal: 0, protein: 1.6, main: [3, 10], acc: [3, 10], cardio: 15 },
};

const ACTIVITY = [
  ['sedentary', 'Mostly sitting', 1.2],
  ['light', 'On my feet a little', 1.375],
  ['moderate', 'Active most days', 1.55],
  ['high', 'Very active job or sport', 1.725],
];

const EXPERIENCE = [['new', 'New to training'], ['some', 'Under 2 years'], ['vet', '2+ years']];
const EQUIPMENT = [['gym', 'Full gym'], ['dumbbells', 'Dumbbells at home'], ['body', 'No equipment']];

const CLASSES = {
  warrior: { name: 'Warrior', perk: '+20% XP from personal records', color: '#c0532f', motto: 'Lift heavy. Stand firm.' },
  ranger: { name: 'Ranger', perk: '+20% XP from cardio', color: '#4f8a3a', motto: 'The trail never ends.' },
  druid: { name: 'Druid', perk: '+20% XP from feasting quests', color: '#3b8a7c', motto: 'Fuel the body, grow the soul.' },
  paladin: { name: 'Paladin', perk: '+20% XP from streak bonuses', color: '#c9a227', motto: 'Every day, without fail.' },
};

const RANKS = [
  [1, 'Recruit'], [4, 'Squire'], [8, 'Shieldbearer'], [13, 'Knight'],
  [19, 'Champion'], [26, 'Warlord'], [34, 'High Marshal'], [44, 'Grandmaster'], [55, 'Legend of Emberfall'],
];

// name, serving, kcal, protein, carbs, fat (common reference values, rounded)
const FOODS = [
  ['Chicken breast, cooked', '100 g', 165, 31, 0, 4],
  ['Egg', '1 large', 72, 6, 0, 5],
  ['White rice, cooked', '1 cup', 205, 4, 45, 0],
  ['Brown rice, cooked', '1 cup', 218, 5, 46, 2],
  ['Oats, dry', '40 g', 150, 5, 27, 3],
  ['Banana', '1 medium', 105, 1, 27, 0],
  ['Apple', '1 medium', 95, 0, 25, 0],
  ['Orange', '1 medium', 62, 1, 15, 0],
  ['Blueberries', '1 cup', 84, 1, 21, 0],
  ['Greek yogurt, plain nonfat', '170 g', 100, 17, 6, 1],
  ['Whey protein', '1 scoop (30 g)', 120, 24, 3, 2],
  ['Milk, whole', '1 cup', 150, 8, 12, 8],
  ['Milk, skim', '1 cup', 85, 8, 12, 0],
  ['Whole wheat bread', '1 slice', 80, 4, 14, 1],
  ['Bagel, plain', '1 bagel', 270, 10, 53, 2],
  ['Peanut butter', '2 tbsp', 190, 7, 7, 16],
  ['Salmon, cooked', '100 g', 208, 20, 0, 13],
  ['Tuna, canned in water', '100 g', 116, 26, 0, 1],
  ['Sardines, canned', '100 g', 208, 25, 0, 11],
  ['Lean ground beef, cooked', '100 g', 217, 26, 0, 12],
  ['Tofu, firm', '100 g', 144, 17, 3, 9],
  ['Cottage cheese, low fat', '1 cup', 163, 28, 6, 2],
  ['Cheddar cheese', '28 g', 113, 7, 0, 9],
  ['Lentils, cooked', '1 cup', 230, 18, 40, 1],
  ['Black beans, cooked', '1 cup', 227, 15, 41, 1],
  ['Pasta, cooked', '1 cup', 220, 8, 43, 1],
  ['Potato, baked', '1 medium', 160, 4, 37, 0],
  ['Sweet potato, baked', '1 medium', 112, 2, 26, 0],
  ['Broccoli', '1 cup', 31, 3, 6, 0],
  ['Mixed salad greens', '2 cups', 20, 2, 4, 0],
  ['Olive oil', '1 tbsp', 119, 0, 0, 14],
  ['Avocado', '1/2 fruit', 120, 2, 6, 11],
  ['Almonds', '28 g', 164, 6, 6, 14],
  ['Protein bar', '1 bar', 200, 20, 22, 7],
  ['Granola', '1/2 cup', 280, 6, 38, 12],
  ['Pizza', '1 slice', 285, 12, 36, 10],
  ['Cheeseburger, fast food', '1 burger', 300, 15, 33, 12],
  ['French fries', '1 medium', 365, 4, 48, 17],
  ['Instant noodles', '1 pack', 380, 8, 52, 14],
  ['Coffee, black', '1 cup', 2, 0, 0, 0],
  ['Latte, whole milk', '12 oz', 180, 10, 15, 9],
  ['Soda', '12 oz can', 140, 0, 39, 0],
  ['Beer', '12 oz', 153, 2, 13, 0],
].map(([name, serving, kcal, p, c, f]) => ({ name, serving, kcal, p, c, f }));

const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];

const ACHIEVEMENTS = [
  ['first_blood', 'First Battle', 'Finish your first workout', 30],
  ['five', 'Seasoned', 'Finish 5 workouts', 50],
  ['twenty', 'Veteran of Twenty', 'Finish 20 workouts', 120],
  ['first_pr', 'Record Breaker', 'Set a personal record', 30],
  ['ton', 'Mover of Mountains', 'Lift 10,000 kg in total', 80],
  ['streak3', 'Kindled', '3-day activity streak', 30],
  ['streak7', 'Eternal Flame', '7-day activity streak', 100],
  ['feast3', 'Quartermaster', 'Log food on 3 different days', 40],
  ['hydrated', 'Wellspring', 'Drink 8 cups of water in a day', 20],
  ['sage', 'Seeker of Wisdom', 'Ask the Sage a question', 15],
  ['ally', 'Sworn Ally', 'Add a friend to your Arena', 25],
  ['level5', 'Rising Star', 'Reach level 5', 0],
  ['level10', 'Tempered Steel', 'Reach level 10', 0],
].map(([id, name, desc, xp]) => ({ id, name, desc, xp }));

// Computer-run sparring rivals for the Arena. Clearly labelled as computer players in the UI.
const RIVALS = [
  { id: 'npc_brin', name: 'Brin of the Mill', cls: 'warrior', perDay: 55, start: 120 },
  { id: 'npc_sela', name: 'Sela Quickstep', cls: 'ranger', perDay: 85, start: 300 },
  { id: 'npc_oduma', name: 'Old Oduma', cls: 'druid', perDay: 35, start: 900 },
  { id: 'npc_vex', name: 'Vex the Relentless', cls: 'paladin', perDay: 120, start: 50 },
];

// Which exercise equipment each profile choice allows, and its column in SLOTS.
const EQUIP_ALLOWED = {
  gym: ['barbell', 'dumbbell', 'machine', 'cable', 'body', 'cardio'],
  dumbbells: ['dumbbell', 'body', 'cardio'],
  body: ['body', 'cardio'],
};
const EQUIP_INDEX = { gym: 0, dumbbells: 1, body: 2 };

const SAGE_CHIPS = [
  'What is my workout today?',
  'How many calories do I have left?',
  'How much protein should I eat?',
  'How is my progress?',
  'What should I eat next?',
  'I hit a plateau',
  'Swap an exercise',
  'How do I rank up?',
];

const SCHEMA_VERSION = 1;
