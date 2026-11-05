import { Redirect } from 'expo-router';

import { Body, Card, H1, Screen } from '@/components/ui';
import { profileStore } from '@/data/profileStore';
import { useStore } from '@/data/persistedStore';

/** Today. Stream B replaces the body with the decision card; stream D adds the fuel card. */
export default function TodayScreen() {
  const profile = useStore(profileStore);
  if (!profile) return <Redirect href="/onboarding" />;
  return (
    <Screen>
      <H1>Today</H1>
      <Card>
        <Body muted>Decision card goes here.</Body>
      </Card>
    </Screen>
  );
}
