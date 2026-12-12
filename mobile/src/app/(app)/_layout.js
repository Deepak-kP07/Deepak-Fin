import { useEffect } from 'react'
import { Stack, useRouter } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { colors } from '../../lib/theme'
import { routeForUrl } from '../../lib/push'
import { AppLockProvider } from '../../ui/AppLock'
import { ErrorScreen } from '../../ui/ErrorScreen'

// Everything behind sign-in. Forms open as modals; module screens push on top of the tabs.
const MODALS = ['transaction']
// A shortcut/link straight to a form still has the app's main screen underneath it to go back to.
export const unstable_settings = { initialRouteName: 'index' }

// Tapping a push notification opens the screen it's about (the server sends a web-style
// "/?view=…" link, mapped to a native route).
function useNotificationTaps() {
  const router = useRouter()
  useEffect(() => {
    const open = (response) => {
      const route = routeForUrl(response?.notification?.request?.content?.data?.url)
      if (route && route !== '/') router.navigate(route)
    }
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) { open(r); Notifications.clearLastNotificationResponseAsync?.() } }).catch(() => {})
    const sub = Notifications.addNotificationResponseReceivedListener(open)
    return () => sub.remove()
  }, [router])
}

// An unexpected error in any screen below shows a "Try again" screen instead of closing the app.
export function ErrorBoundary(props) { return <ErrorScreen {...props} /> }

export default function AppLayout() {
  useNotificationTaps()
  return (
    <AppLockProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Screen name="index" />
        {MODALS.map((name) => <Stack.Screen key={name} name={name} options={{ presentation: 'modal' }} />)}
      </Stack>
    </AppLockProvider>
  )
}
