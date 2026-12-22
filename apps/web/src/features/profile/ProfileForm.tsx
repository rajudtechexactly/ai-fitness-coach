import { useState } from 'react';
import {
  FoodPreference,
  Gender,
  Goal,
  GymExperience,
  type ProfileDto,
  type ProfileInput,
} from '@fitness/shared';
import { errorMessage } from '../auth/useAuth';
import { useSaveProfile } from './useProfile';

const GENDERS = Object.values(Gender);
const GOALS = Object.values(Goal);
const EXPERIENCE = Object.values(GymExperience);
const FOOD = Object.values(FoodPreference);

const label = (v: string) =>
  v.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

interface Props {
  existing?: ProfileDto | null;
  onSaved?: () => void;
}

export function ProfileForm({ existing, onSaved }: Props) {
  const save = useSaveProfile();

  const [form, setForm] = useState<ProfileInput>({
    age: existing?.age ?? 26,
    heightCm: existing?.heightCm ?? 175,
    weightKg: existing?.weightKg ?? 80,
    gender: existing?.gender ?? Gender.MALE,
    goal: existing?.goal ?? Goal.RECOMPOSITION,
    gymExperience: existing?.gymExperience ?? GymExperience.BEGINNER,
    foodPreference: existing?.foodPreference ?? FoodPreference.NONVEG,
    budgetPerDayInr: existing?.budgetPerDayInr ?? 250,
    workoutDaysPerWeek: existing?.workoutDaysPerWeek ?? 5,
    wakeUpTime: existing?.wakeUpTime ?? '07:00',
    sleepTime: existing?.sleepTime ?? '23:00',
    timezone: existing?.timezone ?? 'Asia/Kolkata',
  });

  const set = <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(form, { onSuccess: () => onSaved?.() });
  };

  const inputCls =
    'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand focus:ring-brand';

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Age</span>
          <input type="number" min={13} max={100} value={form.age}
            onChange={(e) => set('age', Number(e.target.value))} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Gender</span>
          <select value={form.gender} onChange={(e) => set('gender', e.target.value as ProfileInput['gender'])} className={inputCls}>
            {GENDERS.map((g) => <option key={g} value={g}>{label(g)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Height (cm)</span>
          <input type="number" min={100} max={250} value={form.heightCm}
            onChange={(e) => set('heightCm', Number(e.target.value))} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Weight (kg)</span>
          <input type="number" min={30} max={300} step="0.1" value={form.weightKg}
            onChange={(e) => set('weightKg', Number(e.target.value))} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Goal</span>
          <select value={form.goal} onChange={(e) => set('goal', e.target.value as ProfileInput['goal'])} className={inputCls}>
            {GOALS.map((g) => <option key={g} value={g}>{label(g)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Gym Experience</span>
          <select value={form.gymExperience} onChange={(e) => set('gymExperience', e.target.value as ProfileInput['gymExperience'])} className={inputCls}>
            {EXPERIENCE.map((g) => <option key={g} value={g}>{label(g)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Food Preference</span>
          <select value={form.foodPreference} onChange={(e) => set('foodPreference', e.target.value as ProfileInput['foodPreference'])} className={inputCls}>
            {FOOD.map((g) => <option key={g} value={g}>{label(g)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Daily Budget (₹)</span>
          <input type="number" min={0} value={form.budgetPerDayInr}
            onChange={(e) => set('budgetPerDayInr', Number(e.target.value))} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Workout Days / Week</span>
          <input type="number" min={0} max={7} value={form.workoutDaysPerWeek}
            onChange={(e) => set('workoutDaysPerWeek', Number(e.target.value))} className={inputCls} />
        </label>
        <div />
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Wake Up Time</span>
          <input type="time" value={form.wakeUpTime}
            onChange={(e) => set('wakeUpTime', e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Sleep Time</span>
          <input type="time" value={form.sleepTime}
            onChange={(e) => set('sleepTime', e.target.value)} className={inputCls} />
        </label>
      </div>

      {save.isError && <p className="text-sm text-red-600">{errorMessage(save.error)}</p>}
      {save.isSuccess && <p className="text-sm text-green-600">Profile saved.</p>}

      <button type="submit" disabled={save.isPending}
        className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
        {save.isPending ? 'Saving…' : existing ? 'Update profile' : 'Save & continue'}
      </button>
    </form>
  );
}
