/**
 * A workout's stored type ("Push", "Full body", a typed name) as words for a title or a sentence.
 *
 * One place, so history, posts and notifications say "leg day" the same way.
 */
const KNOWN: Record<string, string> = {
  push: 'Push day', pull: 'Pull day', leg: 'Leg day', legs: 'Leg day',
  upper: 'Upper day', lower: 'Lower day', 'full body': 'Full body day',
};

/**
 * Known types read "Leg day" (title) or "leg day" (sentence), with or without "day" already on them.
 * Anything the person typed is shown as typed in both. Nothing at all is "Workout" / "workout".
 */
export function workoutName(type: string | null | undefined, form: 'title' | 'sentence'): string {
  const typed = (type ?? '').trim();
  if (!typed) return form === 'title' ? 'Workout' : 'workout';
  const key = typed.toLowerCase().replace(/\s+day$/, '');
  if (!Object.prototype.hasOwnProperty.call(KNOWN, key)) return typed;
  const name = KNOWN[key];
  return form === 'title' ? name : name[0].toLowerCase() + name.slice(1);
}

export function __selfcheck(): string {
  const cases: [string | null, 'title' | 'sentence', string][] = [
    ['Push', 'title', 'Push day'], ['PULL', 'sentence', 'pull day'], ['Legs', 'title', 'Leg day'],
    ['upper', 'title', 'Upper day'], ['Lower', 'sentence', 'lower day'], ['Full body', 'title', 'Full body day'],
    ['Leg day', 'title', 'Leg day'], ['Leg Day', 'sentence', 'leg day'], ['Monday', 'sentence', 'Monday'],
    ['Arms with Omar', 'sentence', 'Arms with Omar'], ['constructor', 'title', 'constructor'],
    ['', 'title', 'Workout'], [null, 'sentence', 'workout'],
  ];
  for (const [type, form, want] of cases) {
    const got = workoutName(type, form);
    if (got !== want) throw new Error(`workout-name: "${type}" ${form} gave "${got}", wanted "${want}"`);
  }
  return 'workout-name ok';
}
