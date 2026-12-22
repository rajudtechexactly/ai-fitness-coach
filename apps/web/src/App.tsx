import { useState } from 'react';
import { useMe, useLogout } from './features/auth/useAuth';
import { AuthForm } from './features/auth/AuthForm';
import { useProfile } from './features/profile/useProfile';
import { ProfileForm } from './features/profile/ProfileForm';
import { AssessmentCard } from './features/assessment/AssessmentCard';
import { WorkoutPlanCard } from './features/workout/WorkoutPlanCard';
import { DietPlanCard } from './features/diet/DietPlanCard';
import { CheckinCard } from './features/checkin/CheckinCard';
import { ProgressCard } from './features/progress/ProgressCard';
import { WeeklyReviewCard } from './features/review/WeeklyReviewCard';
import { RecommendationsCard } from './features/recommendation/RecommendationsCard';

export default function App() {
  const me = useMe();
  const isAuthed = !!me.data?.user;
  const profile = useProfile(isAuthed);
  const logout = useLogout();

  if (me.isLoading) {
    return <Centered>Loading…</Centered>;
  }

  if (!isAuthed) {
    return <AuthForm />;
  }

  const hasProfile = !!profile.data?.profile;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">🏋️ AI Fitness Coach</h1>
            <p className="text-sm text-gray-500">{me.data?.user.email}</p>
          </div>
          <button
            onClick={() => logout.mutate()}
            className="text-sm font-medium text-gray-500 hover:text-gray-800"
          >
            Log out
          </button>
        </header>

        {profile.isLoading ? (
          <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
            <p className="text-sm text-gray-500">Loading profile…</p>
          </div>
        ) : !hasProfile ? (
          <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Let's set up your profile</h2>
            <p className="text-sm text-gray-500 mb-6">
              This powers your fitness assessment, workouts and diet.
            </p>
            <ProfileForm />
          </div>
        ) : (
          <div className="space-y-6">
            <CheckinCard enabled={hasProfile} />
            {hasProfile && <RecommendationsCard />}
            <WeeklyReviewCard enabled={hasProfile} />
            <ProgressCard enabled={hasProfile} />
            <AssessmentCard enabled={hasProfile} />
            <DietPlanCard enabled={hasProfile} />
            <WorkoutPlanCard enabled={hasProfile} />
            <ProfileEditor
              summary={`Goal: ${profile
                .data!.profile!.goal.replace(/_/g, ' ')
                .toLowerCase()} · Budget ₹${profile.data!.profile!.budgetPerDayInr}/day`}
            >
              <ProfileForm existing={profile.data!.profile} />
            </ProfileEditor>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-gray-400">Milestone 12 — Weekly Review ✓ · Core loop complete</p>
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
      {children}
    </div>
  );
}

function ProfileEditor({ summary, children }: { summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Your profile</h2>
          <p className="text-sm text-gray-500">{summary}</p>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-sm font-medium text-brand hover:underline"
        >
          {open ? 'Close' : 'Edit'}
        </button>
      </div>
      {open && <div className="mt-6">{children}</div>}
    </div>
  );
}
