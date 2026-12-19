import { Redirect } from 'expo-router';
import { homeRouteForRole, useAuthStore } from '../src/store/auth.store';

export default function IndexRoute() {
  const user = useAuthStore((s) => s.user);
  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Redirect href={homeRouteForRole(user.role)} />;
}
