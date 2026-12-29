'use client';
/**
 * Editing your own profile: the face, the name people see, the link and the bio.
 *
 * Why only what changed is sent: an unchanged username would be checked against
 * itself, and a field someone never touched must not overwrite a newer value
 * from another phone.
 */
import { useEffect, useRef, useState } from 'react';
import { PhotoSheet } from '@/components/profile/photo-sheet';
import {
  BackBar, Bone, Button, ErrorState, Portrait, Screen, TextField, toast,
  useBack, useLoad, useOnline, useUnsavedGuard,
} from '@/components/kit';
import { useAuth } from '@/lib/auth-context';
import { meApi, type Overview, type ProfilePatch } from '@/lib/api/me';
import { httpStatus } from '@/lib/api/people';
import { statsChanged } from '@/lib/shell-stats';

const USERNAME = /^[a-z0-9_]{3,20}$/;
const NEEDS_SIGNAL = 'This needs a signal.';
const BROKEN = 'That file won’t open. Try a JPG or PNG.';
/** Above this a phone runs out of memory decoding it. */
const MAX_BYTES = 25 * 1024 * 1024;

type Form = { name: string; username: string; bio: string };
const formOf = (o: Overview): Form => ({ name: o.header.name, username: o.header.username ?? '', bio: o.header.bio ?? '' });

export default function EditProfilePage() {
  const me = useLoad('profile/me', () => meApi.overview());
  const { refresh } = useAuth();
  const { online } = useOnline();
  const back = useBack('/profile');
  const head = me.data?.header;

  // What the fields started from; a newer answer replaces it only while nothing is typed.
  const [base, setBase] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Form>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const dirty = !!form && !!base && (form.name !== base.name || form.username !== base.username || form.bio !== base.bio);

  useEffect(() => {
    if (!me.data || dirty) return;
    const next = formOf(me.data);
    setBase(next);
    setForm(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a refetch must not wipe typing
  }, [me.data]);

  useUnsavedGuard(dirty && !done);
  // After the guard has heard that nothing is unsaved.
  useEffect(() => {
    if (done) back();
  }, [done, back]);

  const set = (name: keyof Form) => (value: string) => {
    setForm((f) => f && { ...f, [name]: name === 'username' ? value.toLowerCase() : value });
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const changed = async () => {
    await Promise.all([refresh(), me.reload()]);
    statsChanged();
  };

  const save = async () => {
    if (!form || !base || !dirty) return;
    if (!online) return void toast(NEEDS_SIGNAL, { bad: true });
    const patch: ProfilePatch = {};
    if (form.name !== base.name) patch.name = form.name.trim();
    if (form.username !== base.username) patch.username = form.username;
    if (form.bio !== base.bio) patch.bio = form.bio.trim();
    if (patch.name === '') return setErrors({ name: 'You need a name.' });
    if (patch.username !== undefined && !USERNAME.test(patch.username))
      return setErrors({ username: '3 to 20 of a to z, 0 to 9 and _.' });

    setSaving(true);
    try {
      await meApi.save(patch);
      await changed();
      toast('Saved');
      setDone(true);
    } catch (e) {
      const status = httpStatus(e);
      if (status === 409) setErrors({ username: 'Someone already has that name.' });
      else if (status === 400 && patch.username !== undefined) setErrors({ username: '3 to 20 of a to z, 0 to 9 and _.' });
      else toast(status === undefined ? NEEDS_SIGNAL : 'Couldn’t save. Try again.', { bad: true });
    } finally {
      setSaving(false);
    }
  };

  // The photo.
  const picker = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked); }, [picked]);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) return void toast(BROKEN, { bad: true });
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => setPicked(url);
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      toast(BROKEN, { bad: true });
    };
    probe.src = url;
  };

  const upload = async (dataUrl: string) => {
    try {
      await meApi.photo(dataUrl);
    } catch {
      throw new Error(online ? 'Couldn’t save your photo. Try again.' : NEEDS_SIGNAL);
    }
    await changed();
    setPicked(null);
  };

  const removePhoto = async () => {
    const old = head?.profileImage;
    if (!old) return;
    if (!online) return void toast(NEEDS_SIGNAL, { bad: true });
    try {
      await meApi.save({ profileImage: null });
    } catch {
      return void toast('Couldn’t remove it. Try again.', { bad: true });
    }
    await changed();
    toast('Photo removed', {
      undo: () => {
        void meApi.photo(old).then(changed).catch(() => toast('Couldn’t put it back.', { bad: true }));
      },
    });
  };

  return (
    <Screen
      title="Edit profile"
      top={<BackBar title="Edit profile" parent="/profile" />}
      foot={<Button onPress={save} busy={saving} disabled={!dirty}>Save</Button>}
    >
      {!head || !form ? (
        me.error ? <ErrorState what="your profile" onRetry={() => void me.reload()} /> : (
          <>
            <Bone h={150} />
            <Bone h={44} />
            <Bone h={200} />
          </>
        )
      ) : (
        <>
          <Portrait
            height={150}
            person={{ name: form.name || head.name, avatarId: head.avatarId, profileImage: head.profileImage }}
            banner={head.cosmetics.banner.free ? null : head.cosmetics.banner.paint}
          />
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(4.5rem, 45%), 1fr))' }}>
            <Button kind="line" size="small" href="/profile/inventory">Lifter</Button>
            <Button kind="line" size="small" onPress={() => picker.current?.click()}>Photo</Button>
            <Button kind="line" size="small" href="/profile/inventory?tab=borders">Border</Button>
            <Button kind="line" size="small" href="/profile/titles">Title</Button>
          </div>
          <input
            ref={picker}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              pick(e.target.files?.[0]);
              // So the same picture can be picked again.
              e.target.value = '';
            }}
          />
          {head.profileImage && (
            <button type="button" onClick={removePhoto} className="k-press t-s min-h-11 self-center font-bold text-mute">
              Remove photo
            </button>
          )}

          <TextField label="Display name" value={form.name} onChange={set('name')} max={40} error={errors.name} autoComplete="name" />
          <TextField
            label="Username"
            value={form.username}
            onChange={set('username')}
            max={20}
            error={errors.username}
            hint="Changing it breaks links you’ve shared."
            check={(s) => (s === base?.username || USERNAME.test(s) ? null : '3 to 20 of a to z, 0 to 9 and _.')}
            autoComplete="off"
          />
          <TextField label="Bio" value={form.bio} onChange={set('bio')} max={200} lines={3} error={errors.bio} />

          {head.username && (
            <Button kind="line" href={`/u/${head.username}`}>See my public profile</Button>
          )}
          <Button kind="line" href="/profile/settings">Privacy and safety</Button>
        </>
      )}
      <PhotoSheet src={picked} onClose={() => setPicked(null)} onUse={upload} />
    </Screen>
  );
}
