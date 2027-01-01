/**
 * Fills a local database with enough data to exercise every screen.
 *
 * Run it from `backend/`:
 *
 *     npm run seed:dev            # seed (or re-seed) the cohort
 *     npm run seed:dev -- --check # run the fixture self-check only
 *
 * It is **not** part of the app: `AppModule` never imports it, so it cannot
 * run on the Pi. It also refuses to run when `NODE_ENV=production`.
 *
 * ## Stop the backend first
 *
 * TypeORM is configured with `type: 'sqljs'` (`app.module.ts`), which holds the
 * whole database in memory and writes the file out on change. A running
 * backend therefore has its own copy, and its next write would flatten
 * everything this script does. The script refuses to start while something is
 * listening on `PORT` for exactly that reason.
 *
 * ## Why it writes rows instead of calling the services
 *
 * ponytail: this bypasses `WorkoutsService`, so the rules those methods
 * enforce (an empty session is discarded, a PR is derived on log, currency is
 * awarded on completion) are reproduced here rather than reused. That is
 * deliberate — the services are built around *now*, and a backdated 13-week
 * history cannot be written through them without lying about the clock. The
 * ceiling: if a write rule changes, this file has to change with it. The
 * fixtures' own shape is checked by `dev-fixtures.ts`, not by the services.
 *
 * ## Who reads what this writes
 *
 * Every table seeded here has a named reader, per `docs/ENGINEERING.md`:
 *
 * | written | read by |
 * | --- | --- |
 * | `users`, `onboarding_progress` | `/auth/me`, Profile, Edit Profile |
 * | `gym_sessions`, `workout_sets` | Home summary, Ranks, Progress, Recovery, the feeds, `/workouts/last-values` |
 * | `personal_records` | Achievements, Profile's PR block |
 * | `goals` | Home's "Your Goal" |
 * | `body_weight_logs`, `health_logs` | Profile ▸ Health |
 * | `creatine_logs`, `supplements`, `supplement_logs` | Dashboard's trackers |
 * | `routine_folders`, `routines` | Workout builder, Home's suggestion, `/routine/:code` |
 * | `friendships` | Friends tab, the friends leaderboard |
 * | `post_reactions`, `post_comments` | the feed |
 * | `feedback` | Profile ▸ Feedback, Admin ▸ Feedback |
 */
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, In, Like, Repository } from 'typeorm';
import { createConnection } from 'net';

import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';
import { User, UserRole } from '../users/user.entity';
import { OnboardingProgress } from '../users/onboarding.entity';
import { GymSession } from '../workouts/gym-session.entity';
import { WorkoutSet } from '../workouts/workout-set.entity';
import { PersonalRecord } from '../workouts/personal-record.entity';
import { Goal } from '../goals/goal.entity';
import { BodyWeightLog } from '../body-weight/body-weight-log.entity';
import { HealthLog } from '../profile/health-log.entity';
import { CreatineLog } from '../creatine/creatine-log.entity';
import { Supplement } from '../supplements/supplement.entity';
import { SupplementLog } from '../supplements/supplement-log.entity';
import { Routine, RoutineFolder } from '../profile/routine.entity';
import { Friendship } from '../social/friendship.entity';
import { PostReaction } from '../social/post-reaction.entity';
import { PostComment } from '../social/post-comment.entity';
import { Feedback } from '../feedback/feedback.entity';

import {
  ADMIN,
  DEV_DOMAIN,
  DEV_PASSWORD,
  FRIENDS,
  HERO,
  __selfcheck,
  buildSessions,
  heroRoutines,
  planFor,
  topLifts,
  type FixtureProfile,
  type FixtureSession,
} from './dev-fixtures';

// ── helpers ──────────────────────────────────────────────────────────

/** Midnight-anchored local date, `n` days before today. */
function daysAgo(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

/** A plausible evening slot on a given day. */
function at(dayOffset: number, hour: number, minute = 0): Date {
  const d = daysAgo(dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * SQLite takes at most 999 bound parameters per statement, and a seeded run
 * inserts a couple of thousand sets. Chunking keeps it to a few dozen
 * statements, which matters more than usual here: `autoSave` serialises the
 * entire database after every modifying statement.
 */
async function insertAll<T extends object>(repo: Repository<T>, rows: T[], chunk = 60) {
  for (let i = 0; i < rows.length; i += chunk) {
    await repo.insert(rows.slice(i, i + chunk) as never);
  }
}

/**
 * `@CreateDateColumn` ignores whatever you pass on insert — TypeORM sets it
 * from the clock. A backdated history needs the value corrected afterwards,
 * which an explicit UPDATE does. Sent through the query builder so the column's
 * own driver transform still applies; hand-formatted date strings are how this
 * silently writes unreadable values.
 */
async function backdate<T extends object>(
  ds: DataSource,
  target: new () => T,
  id: number,
  values: Record<string, unknown>,
) {
  await ds
    .createQueryBuilder()
    .update(target)
    .set(values as never)
    .where('id = :id', { id })
    .execute();
}

/** Nothing is listening on `port`. */
function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    const done = (free: boolean) => {
      socket.destroy();
      resolve(free);
    };
    socket.setTimeout(700);
    socket.on('connect', () => done(false));
    socket.on('timeout', () => done(true));
    socket.on('error', () => done(true));
  });
}

// ── the seeder ───────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');

  // The fixtures are checked before anything is written, so a broken fixture
  // is a failed run rather than a half-seeded database.
  console.log(`fixtures: ${__selfcheck()}`);
  if (checkOnly) return;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('refusing to seed with NODE_ENV=production');
  }

  const port = Number(process.env.PORT ?? 3001);
  if (!(await portFree(port))) {
    throw new Error(
      `something is listening on :${port}. The backend holds the whole sqljs database in ` +
        `memory and would overwrite this seed on its next write — stop it, seed, then start it again.`,
    );
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const ds = app.get(DataSource);
    const users = app.get(UsersService);
    const repo = <T extends object>(e: new () => T) =>
      app.get<Repository<T>>(getRepositoryToken(e));

    const userRepo = repo(User);
    const sessionRepo = repo(GymSession);
    const setRepo = repo(WorkoutSet);

    // ── 1. the accounts ──────────────────────────────────────────────
    const profiles: { profile: FixtureProfile; role: UserRole }[] = [
      { profile: HERO, role: UserRole.USER },
      { profile: ADMIN, role: UserRole.ADMIN },
      ...FRIENDS.map((profile) => ({ profile, role: UserRole.USER })),
    ];

    const ids = new Map<string, number>();
    for (const { profile, role } of profiles) {
      const existing = await userRepo.findOne({ where: { email: profile.email } });
      // Reusing the row keeps ids stable across re-seeds, so a bookmarked
      // /u/<username> or a half-typed URL still resolves after one.
      const id =
        existing?.id ??
        (await users.createUser(profile.email, profile.name, DEV_PASSWORD, role, true)).user.id;
      ids.set(profile.email, id);

      await userRepo.update(id, {
        name: profile.name,
        username: profile.username,
        bio: profile.bio,
        sex: profile.sex,
        birthDate: profile.birthDate,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        avatarId: profile.avatarId,
        role,
        isActivated: true,
        referralCode: profile.username.slice(0, 6).toUpperCase(),
        remindWorkouts: true,
        remindSupplements: true,
      });
    }

    const heroId = ids.get(HERO.email)!;
    const ownedIds = Array.from(ids.values());

    // The hero gets a wallet, a worn set of cosmetics and a full inventory, so
    // the store, the inventory and Edit Profile all have something to show.
    await userRepo.update(heroId, {
      currency: 2400,
      titleId: 'title.grinder',
      borderId: 'border.cobalt',
      bannerId: 'banner.brand',
      cosmetics: JSON.stringify([
        'title.rookie',
        'title.grinder',
        'title.ironheart',
        'border.plain',
        'border.cobalt',
        'border.volt',
        'banner.slate',
        'banner.brand',
        'banner.dusk',
      ]),
      preferences: JSON.stringify({
        units: 'metric',
        weekStart: 'monday',
        analysisWindow: 'rolling',
        suggestedWorkouts: true,
        biggerDiscoveryPosts: false,
        autoShare: true,
        haptics: true,
        sfx: true,
        restAlert: true,
      }),
      equippedMedals: JSON.stringify([]),
    });
    for (const friend of FRIENDS) {
      await userRepo.update(ids.get(friend.email)!, { currency: 300 + FRIENDS.indexOf(friend) * 190 });
    }

    // Two friends joined on the hero's code, which is what the referral
    // quests count.
    await userRepo.update(
      [ids.get(FRIENDS[0].email)!, ids.get(FRIENDS[3].email)!],
      { referredByUserId: heroId },
    );

    // ── 2. clear what a previous run owned ───────────────────────────
    // Only rows belonging to @reprush.test users, which is why the domain is
    // the marker: a real account can never be caught by this.
    const sessionIds = (
      await sessionRepo.find({ where: { userId: In(ownedIds) }, select: ['id'] })
    ).map((s) => s.id);
    if (sessionIds.length) {
      await setRepo.delete({ sessionId: In(sessionIds) });
      await repo(PostReaction).delete({ sessionId: In(sessionIds) });
      await repo(PostComment).delete({ sessionId: In(sessionIds) });
    }
    // A reaction or comment left by a seeded user on someone else's post.
    await repo(PostReaction).delete({ userId: In(ownedIds) });
    await repo(PostComment).delete({ userId: In(ownedIds) });
    await sessionRepo.delete({ userId: In(ownedIds) });
    // Widened to one constructor type on purpose: every entity in the list
    // has a `userId`, and a union of ten exact constructors makes `repo()`
    // resolve to the first of them.
    const userOwned: (new () => object)[] = [
      PersonalRecord,
      Goal,
      BodyWeightLog,
      HealthLog,
      CreatineLog,
      SupplementLog,
      Supplement,
      Routine,
      RoutineFolder,
      Feedback,
    ];
    // Child rows before parents: a supplement's logs reference it.
    for (const entity of userOwned) {
      await repo(entity).delete({ userId: In(ownedIds) } as never);
    }
    await repo(Friendship).delete({ requesterId: In(ownedIds) });
    await repo(Friendship).delete({ addresseeId: In(ownedIds) });

    // ── 3. routines ─────────────────────────────────────────────────
    const folderRepo = repo(RoutineFolder);
    const routineRepo = repo(Routine);
    const folder = await folderRepo.save(
      folderRepo.create({
        userId: heroId,
        name: 'My Program',
        isDefault: true,
        // A share code so /routine/<code> is reachable without building one.
        shareCode: 'DEVPPL',
      }),
    );
    const routineIdByType = new Map<string, number>();
    for (const r of heroRoutines(HERO.strength)) {
      const saved = await routineRepo.save(
        routineRepo.create({
          userId: heroId,
          name: r.name,
          folderId: folder.id,
          sortOrder: r.sortOrder,
          exercises: JSON.stringify(r.exercises),
          lastUsedAt: at(2 + r.sortOrder, 18),
        }),
      );
      routineIdByType.set(r.name, saved.id);
    }

    // ── 4. the training history ─────────────────────────────────────
    // The three lifts the leaderboards score. `getRelativeStrengthLeaderboard`
    // drops anyone whose bench+squat+deadlift total is 0, so a user with a
    // training history but no PR rows is invisible there — which is why every
    // seeded account gets these, not just the hero.
    const prRepo = repo(PersonalRecord);
    const PR_TYPE: Record<string, string> = {
      'Barbell_Bench_Press_-_Medium_Grip': 'bench',
      Barbell_Squat: 'squat',
      Barbell_Deadlift: 'deadlift',
    };

    let sessionCount = 0;
    let setCount = 0;
    const postedByUser = new Map<number, number[]>();

    for (const { profile } of profiles) {
      const userId = ids.get(profile.email)!;
      const sessions = buildSessions(profile, userId * 7919);
      const posted: number[] = [];

      for (const session of sessions) {
        const started = at(session.dayOffset, 17 + (session.dayOffset % 3));
        const completed = new Date(started.getTime() + session.durationMin * 60_000);

        const row = await sessionRepo.save(
          sessionRepo.create({
            userId,
            workoutType: session.workoutType,
            routineId: userId === heroId ? (routineIdByType.get(session.workoutType) ?? null) : null,
            plan: JSON.stringify(planFor(session)),
            tracked: true,
            caption: session.caption ?? null,
            privacy: session.privacy ?? 'private',
            notes: session.notes ?? null,
          }),
        );
        await backdate(ds, GymSession, row.id, { startedAt: started, completedAt: completed });
        if (session.privacy) posted.push(row.id);

        const rows = session.exercises.flatMap((ex) =>
          ex.sets.map((set) =>
            setRepo.create({
              sessionId: row.id,
              exerciseName: ex.name,
              exerciseId: ex.exerciseId,
              setNumber: set.setNumber,
              targetReps: set.targetReps,
              actualReps: set.actualReps,
              weightKg: set.weightKg,
              isWarmup: set.isWarmup,
              rpe: set.rpe,
            }),
          ),
        );
        await insertAll(setRepo, rows);
        // One statement for the whole session rather than one per set: inside a
        // session only `setNumber` orders anything, and `loggedAt` is read as
        // "when was this session's work done".
        await ds
          .createQueryBuilder()
          .update(WorkoutSet)
          .set({ loggedAt: completed })
          .where('sessionId = :id', { id: row.id })
          .execute();

        sessionCount += 1;
        setCount += rows.length;
      }
      // Derived from the sets just written, so a PR can never disagree with
      // the history behind it — which is the bug this data exists to surface.
      for (const [exerciseId, lift] of topLifts(sessions)) {
        const type = PR_TYPE[exerciseId];
        // One non-big-three PR, on the hero only, so the "other" branch of the
        // PR table has a row to render.
        const heroExtra = userId === heroId && exerciseId === 'Bent_Over_Barbell_Row';
        if (!type && !heroExtra) continue;
        await prRepo.save(
          prRepo.create({
            userId,
            exerciseType: type ?? 'other',
            weightKg: lift.weightKg,
            reps: lift.reps,
            date: dayKey(daysAgo(lift.dayOffset)),
            isCurrentSeason: true,
          }),
        );
      }

      postedByUser.set(userId, posted);
    }

    // The backdating is the one step with no compile-time guarantee, so it is
    // asserted rather than assumed: a silently-ignored UPDATE would seed a
    // history that all happened in the last minute.
    const oldest = await sessionRepo.findOne({
      where: { userId: heroId },
      order: { startedAt: 'ASC' },
    });
    const ageDays = oldest
      ? Math.round((Date.now() - new Date(oldest.startedAt).getTime()) / 86_400_000)
      : 0;
    if (ageDays < HERO.weeks * 7 - 7) {
      throw new Error(
        `backdating failed: the hero's oldest session is ${ageDays} days old, expected ~${HERO.weeks * 7}`,
      );
    }

    // ── 5. goals ────────────────────────────────────────────────────
    // Anchored to what the hero actually lifted, so the progress bar is a real
    // fraction of a real best rather than a made-up number.
    const best = topLifts(buildSessions(HERO, heroId * 7919));
    const goalRepo = repo(Goal);
    const benchBest = best.get('Barbell_Bench_Press_-_Medium_Grip');
    const squatBest = best.get('Barbell_Squat');
    await goalRepo.save(
      goalRepo.create({
        userId: heroId,
        type: 'lift',
        exerciseName: 'Barbell Bench Press - Medium Grip',
        targetValue: 100,
        startValue: (benchBest?.weightKg ?? 80) - 12,
      }),
    );
    const achieved = await goalRepo.save(
      goalRepo.create({
        userId: heroId,
        type: 'lift',
        exerciseName: 'Barbell Squat',
        targetValue: Math.max(60, (squatBest?.weightKg ?? 110) - 5),
        startValue: (squatBest?.weightKg ?? 110) - 30,
        achievedAt: at(9, 19),
      }),
    );
    await backdate(ds, Goal, achieved.id, { createdAt: at(70, 10) });

    // ── 6. body weight and measurements ─────────────────────────────
    const bwRepo = repo(BodyWeightLog);
    const bwRows = [];
    for (let week = 14; week >= 0; week -= 1) {
      const d = daysAgo(week * 7);
      bwRows.push(
        bwRepo.create({
          userId: heroId,
          // A slow cut: 86kg down to the profile's 82, with a little noise so
          // the trend line is not a ruler.
          weightKg: Math.round((86 - (14 - week) * 0.28 + (week % 3) * 0.2) * 10) / 10,
          date: dayKey(d),
          note: week === 14 ? 'Starting point' : null,
        }),
      );
    }
    await insertAll(bwRepo, bwRows);

    const healthRepo = repo(HealthLog);
    const healthRows = [];
    for (const [metric, from, to] of [
      ['waist', 88, 84],
      ['chest', 102, 105],
      ['leftBicep', 35, 36.5],
      ['rightBicep', 35.5, 37],
      ['bodyFat', 19, 15.5],
    ] as const) {
      for (let i = 0; i < 4; i += 1) {
        healthRows.push(
          healthRepo.create({
            userId: heroId,
            metric,
            value: Math.round((from + ((to - from) * i) / 3) * 10) / 10,
            date: dayKey(daysAgo((3 - i) * 21)),
          }),
        );
      }
    }
    await insertAll(healthRepo, healthRows);

    // ── 7. supplements and creatine ─────────────────────────────────
    const creatineRepo = repo(CreatineLog);
    const creatineRows = [];
    for (let i = 1; i <= 40; i += 1) {
      // ~85% adherence, so the heatmap has gaps to render.
      if (i % 7 === 3) continue;
      creatineRows.push(creatineRepo.create({ userId: heroId, amountGrams: 5 }));
    }
    await insertAll(creatineRepo, creatineRows);
    // Logged in one pass, then spread back over the calendar.
    const creatineIds = (
      await creatineRepo.find({ where: { userId: heroId }, order: { id: 'ASC' }, select: ['id'] })
    ).map((r) => r.id);
    let day = 40;
    for (const id of creatineIds) {
      while (day % 7 === 3) day -= 1;
      await backdate(ds, CreatineLog, id, { loggedAt: at(day, 8, 30) });
      day -= 1;
    }

    const suppRepo = repo(Supplement);
    const suppLogRepo = repo(SupplementLog);
    const supps = [
      { name: 'Creatine', unit: 'g', defaultDose: 5, dailyTarget: 5, color: '#0a80f5' },
      { name: 'Whey protein', unit: 'g', defaultDose: 30, dailyTarget: 60, color: '#faba0c' },
      { name: 'Vitamin D', unit: 'IU', defaultDose: 2000, dailyTarget: 2000, color: '#34c759' },
    ];
    for (const [i, s] of supps.entries()) {
      const saved = await suppRepo.save(suppRepo.create({ userId: heroId, sortOrder: i, ...s }));
      const logs = [];
      for (let d = 1; d <= 21; d += 1) {
        if (d % 5 === 0) continue;
        logs.push(suppLogRepo.create({ userId: heroId, supplementId: saved.id, amount: s.defaultDose }));
      }
      await insertAll(suppLogRepo, logs);
    }
    const suppLogIds = (
      await suppLogRepo.find({ where: { userId: heroId }, order: { id: 'ASC' }, select: ['id'] })
    ).map((r) => r.id);
    // Awaited, not fired off: `app.close()` is a few lines away and an
    // in-flight update would be lost with the context.
    for (const [i, id] of suppLogIds.entries()) {
      await backdate(ds, SupplementLog, id, { loggedAt: at((i % 21) + 1, 9) });
    }

    // ── 8. the social graph ─────────────────────────────────────────
    // Four accepted, one request waiting on the hero, one the hero sent — so
    // both halves of the flow are on screen without creating an account.
    const friendshipRepo = repo(Friendship);
    const graph: { requesterId: number; addresseeId: number; status: string }[] = [
      ...[FRIENDS[0], FRIENDS[1], FRIENDS[2], FRIENDS[3]].map((f) => ({
        requesterId: ids.get(f.email)!,
        addresseeId: heroId,
        status: 'accepted',
      })),
      { requesterId: ids.get(FRIENDS[4].email)!, addresseeId: heroId, status: 'pending' },
      { requesterId: heroId, addresseeId: ids.get(FRIENDS[5].email)!, status: 'pending' },
      // A pair between two friends, so the graph is not a star around the hero.
      {
        requesterId: ids.get(FRIENDS[0].email)!,
        addresseeId: ids.get(FRIENDS[1].email)!,
        status: 'accepted',
      },
    ];
    for (const edge of graph) {
      const saved = await friendshipRepo.save(friendshipRepo.create(edge));
      await backdate(ds, Friendship, saved.id, {
        createdAt: at(30, 12),
        respondedAt: edge.status === 'accepted' ? at(29, 12) : null,
      });
    }

    // ── 9. reactions and comments ──────────────────────────────────
    const reactionRepo = repo(PostReaction);
    const commentRepo = repo(PostComment);
    const EMOJI = ['💪', '🔥', '👏', '🫡', '😤'];
    const COMMENTS = [
      'Strong work.',
      'That top set looked easy.',
      'Leg day respect.',
      'What rest are you taking between those?',
      'Beating me on volume again.',
      'Nice, that is a PR right?',
    ];
    const friendIds = FRIENDS.map((f) => ids.get(f.email)!);
    let pick = 0;
    for (const [userId, posts] of postedByUser) {
      for (const sessionId of posts) {
        // Two or three reactions on each post, from accounts that are not the
        // author — a reaction from the poster is not a thing the UI can make.
        const reactors = friendIds.concat(heroId).filter((id) => id !== userId);
        // Consecutive offsets, so the reactors on one post are distinct:
        // `post_reactions` is unique on (sessionId, userId) — one person, one
        // reaction — and a strided pick wrapped onto itself.
        for (let i = 0; i < 2 + (pick % 2); i += 1) {
          const reactor = reactors[(pick + i) % reactors.length];
          await reactionRepo.save(
            reactionRepo.create({ sessionId, userId: reactor, emoji: EMOJI[(pick + i) % EMOJI.length] }),
          );
        }
        if (pick % 3 === 0) {
          const commenter = reactors[(pick + 1) % reactors.length];
          await commentRepo.save(
            commentRepo.create({
              sessionId,
              userId: commenter,
              text: COMMENTS[pick % COMMENTS.length],
            }),
          );
        }
        pick += 1;
      }
    }

    // ── 10. feedback ────────────────────────────────────────────────
    const feedbackRepo = repo(Feedback);
    const feedback = [
      { topic: 'bug', message: 'The rest timer keeps running when I leave the session.', status: 'new' },
      { topic: 'idea', message: 'Let me reorder exercises mid-session by dragging them.', status: 'planned' },
      { topic: 'ranks', message: 'Olympian should show the percentile, not just the band.', status: 'done' },
    ];
    for (const f of feedback) {
      await feedbackRepo.save(
        feedbackRepo.create({ userId: heroId, ...f, context: JSON.stringify({ route: '/ranks' }) }),
      );
    }

    // ── 11. onboarding is behind them ───────────────────────────────
    const onboardingRepo = repo(OnboardingProgress);
    for (const id of ownedIds) {
      const row = await onboardingRepo.findOne({ where: { userId: id } });
      if (row) {
        await onboardingRepo.update(row.id, {
          hasHeightWeight: true,
          hasPRs: id === heroId,
          dismissed: true,
        });
      }
    }

    // ── summary ─────────────────────────────────────────────────────
    const owned = await userRepo.count({ where: { email: Like(`%${DEV_DOMAIN}`) } });
    console.log('');
    console.log(`seeded ${owned} accounts, all with the password: ${DEV_PASSWORD}`);
    console.log(`  hero            ${HERO.email}  (id ${heroId}, @${HERO.username})`);
    console.log(`  admin           ${ADMIN.email}`);
    console.log(`  friends         ${FRIENDS.map((f) => f.username).join(', ')}`);
    console.log(`  sessions / sets ${sessionCount} / ${setCount}`);
    console.log(`  posts           ${Array.from(postedByUser.values()).flat().length}`);
    console.log(`  streak          ${HERO.streakDays} days, history ${HERO.weeks} weeks`);
    console.log(`  shared routine  /routine/DEVPPL`);
    console.log('');
    console.log('Start the backend now — it loads the database from disk on boot.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(`\nseed failed: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
