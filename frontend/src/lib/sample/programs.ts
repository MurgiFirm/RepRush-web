/**
 * The programs the server does not have yet, and the sets and reps its package
 * list leaves out.
 *
 * Every lift name is the catalogue's own, so adding one of these makes real,
 * startable routines. `tools/checks/programs.mjs` fails if a name drifts.
 */

/** [catalogue name, sets, reps] */
export type SampleLift = [string, number, number];
export type SampleDay = { name: string; focus: string; lifts: SampleLift[] };
export type SampleProgram = {
  id: string; name: string; tagline: string; about: string; level: string;
  weeks: number | null; minutes: number; picture: string; days: SampleDay[];
};

const day = (name: string, focus: string, ...lifts: SampleLift[]): SampleDay => ({ name, focus, lifts });

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'sample.strong12', name: 'Strong in twelve', tagline: 'Gets your big three up',
    about: 'Three lifts, three days, twelve weeks. Bring snacks.', level: 'intermediate',
    weeks: 12, minutes: 60, picture: '/programs/barbell.webp',
    days: [
      day('Day A', 'Squat, bench, row',
        ['Barbell Squat', 5, 5], ['Barbell Bench Press - Medium Grip', 5, 5], ['Bent Over Barbell Row', 4, 8], ['Barbell Curl', 3, 10]),
      day('Day B', 'Deadlift, press, pull-up',
        ['Barbell Deadlift', 3, 5], ['Barbell Shoulder Press', 4, 6], ['Pullups', 4, 6], ['Lying Leg Curls', 3, 10]),
      day('Day C', 'Squat, bench, curls',
        ['Barbell Squat', 4, 8], ['Barbell Bench Press - Medium Grip', 4, 8], ['Barbell Curl', 3, 10], ['Barbell Hip Thrust', 3, 10]),
    ],
  },
  {
    id: 'sample.ppl', name: 'Push, pull, legs', tagline: 'The classic. For keen people',
    about: 'Each part twice a week. Six days, so bring a calendar.', level: 'intermediate',
    weeks: null, minutes: 60, picture: '/programs/gym.webp',
    days: [
      day('Push A', 'Bench, shoulders, triceps',
        ['Barbell Bench Press - Medium Grip', 4, 6], ['Dumbbell Shoulder Press', 3, 10], ['Incline Dumbbell Press', 3, 10],
        ['Seated Side Lateral Raise', 3, 12], ['Triceps Pushdown', 3, 12]),
      day('Pull A', 'Deadlift, back, biceps',
        ['Barbell Deadlift', 3, 5], ['Wide-Grip Lat Pulldown', 3, 10], ['Seated Cable Rows', 3, 10],
        ['Face Pull', 3, 15], ['Barbell Curl', 3, 10]),
      day('Legs A', 'Squat and hamstrings',
        ['Barbell Squat', 4, 6], ['Romanian Deadlift', 3, 8], ['Leg Press', 3, 10], ['Lying Leg Curls', 3, 12],
        ['Barbell Seated Calf Raise', 4, 12]),
      day('Push B', 'Press, chest, triceps',
        ['Barbell Shoulder Press', 4, 6], ['Barbell Incline Bench Press - Medium Grip', 3, 8], ['Dumbbell Flyes', 3, 12],
        ['Seated Side Lateral Raise', 3, 15], ['Dips - Triceps Version', 3, 10]),
      day('Pull B', 'Rows and arms',
        ['Bent Over Barbell Row', 4, 8], ['Pullups', 3, 8], ['One-Arm Dumbbell Row', 3, 10],
        ['Face Pull', 3, 15], ['Hammer Curls', 3, 12]),
      day('Legs B', 'Hips and quads',
        ['Barbell Hip Thrust', 4, 8], ['Leg Press', 4, 12], ['Dumbbell Lunges', 3, 10], ['Leg Extensions', 3, 12],
        ['Seated Leg Curl', 3, 12]),
    ],
  },
  {
    id: 'sample.home', name: 'Home, no excuses', tagline: 'Dumbbells and a floor',
    about: 'A pair of dumbbells, a bit of floor, four days.', level: 'beginner',
    weeks: null, minutes: 40, picture: '/programs/belt.webp',
    days: [
      day('Upper A', 'Press and row',
        ['Dumbbell Floor Press', 4, 10], ['One-Arm Dumbbell Row', 4, 10], ['Dumbbell Shoulder Press', 3, 10], ['Dumbbell Bicep Curl', 3, 12]),
      day('Lower A', 'Squat and lunge',
        ['Dumbbell Squat', 4, 10], ['Dumbbell Lunges', 3, 10], ['Single Leg Glute Bridge', 3, 12], ['Plank', 3, 1]),
      day('Upper B', 'Push-ups and arms',
        ['Pushups', 4, 12], ['Bent Over Two-Dumbbell Row', 4, 10], ['Seated Side Lateral Raise', 3, 12], ['Hammer Curls', 3, 12]),
      day('Lower B', 'Hinge and step',
        ['Stiff-Legged Dumbbell Deadlift', 4, 10], ['Dumbbell Step Ups', 3, 10], ['Dumbbell Rear Lunge', 3, 10],
        ['Single Leg Glute Bridge', 3, 12]),
    ],
  },
];

/** SAMPLE: sets and reps in GET /profile/routine-packages */
export const PACKAGE_SETS = 3;
export const PACKAGE_REPS = '5 to 8';
