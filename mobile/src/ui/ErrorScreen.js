import { Linking, Pressable, Text, View } from 'react-native'
import Constants from 'expo-constants'
import { SUPPORT_EMAIL } from '@/lib/constants/links'

// What shows when a screen hits an unexpected error, instead of the app going blank or closing.
// expo-router renders this from a layout's exported ErrorBoundary. Plain styles only — no theme
// context, tw() or providers — because whatever threw may be one of those.
export function ErrorScreen({ error, retry }) {
  const report = () => {
    const subject = encodeURIComponent(`Personal Fin: something went wrong (app ${Constants.expoConfig?.version || ''})`)
    const body = encodeURIComponent(`What were you doing when it happened?\n\n\n---\nError: ${String(error?.message || error || 'unknown').slice(0, 300)}`)
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(() => {})
  }
  return (
    <View style={{ flex: 1, backgroundColor: '#080b12', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Text style={{ color: '#fff', fontSize: 20, fontWeight: '600', textAlign: 'center' }}>Something went wrong</Text>
      <Text style={{ color: '#94a3b8', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 10 }}>
        This screen ran into a problem. Your data is safe. Try again, and if it keeps happening, let us know.
      </Text>
      <Pressable onPress={retry} style={({ pressed }) => ({ marginTop: 28, alignSelf: 'stretch', borderRadius: 14, paddingVertical: 15, alignItems: 'center', backgroundColor: '#e0c25c', opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ color: '#07101c', fontSize: 15, fontWeight: '600' }}>Try again</Text>
      </Pressable>
      <Pressable onPress={report} hitSlop={8} style={{ marginTop: 18 }}>
        <Text style={{ color: '#94a3b8', fontSize: 13, textDecorationLine: 'underline' }}>Report this problem</Text>
      </Pressable>
    </View>
  )
}
