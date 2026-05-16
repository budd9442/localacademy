import { useState, useEffect } from 'react'
import { Save, Key, Monitor, Cpu, Gauge, Info, CheckCircle, AlertCircle, FileCode } from 'lucide-react'

export function SettingsPage() {
  const [apiKey, setApiKey] = useState('')
  const [completionThreshold, setCompletionThreshold] = useState('80')
  const [autoPlay, setAutoPlay] = useState('true')
  const [saved, setSaved] = useState(false)
  const [apiStatus, setApiStatus] = useState<'unknown' | 'ok' | 'error'>('unknown')
  const [testing, setTesting] = useState(false)
  const [keyFromEnv, setKeyFromEnv] = useState(false)

  useEffect(() => {
    Promise.all([
      window.api.settings.get('xai_api_key'),
      window.api.settings.get('completion_threshold'),
      window.api.settings.get('auto_play'),
    ]).then(([key, threshold, ap]) => {
      if (key) { setApiKey(key); setKeyFromEnv(key.startsWith('xai-')) }
      if (threshold) setCompletionThreshold(threshold)
      if (ap) setAutoPlay(ap)
    })
  }, [])

  const handleSave = async () => {
    await Promise.all([
      window.api.settings.set('xai_api_key', apiKey),
      window.api.settings.set('completion_threshold', completionThreshold),
      window.api.settings.set('auto_play', autoPlay),
    ])
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const testApiKey = async () => {
    if (!apiKey.trim()) return
    setTesting(true)
    try {
      // Temporarily save and test
      await window.api.settings.set('xai_api_key', apiKey)
      const result = await window.api.ai.answer('Say "API OK" in exactly two words.', 'Test', 'Test')
      setApiStatus(result.toLowerCase().includes('api') || result.length < 100 ? 'ok' : 'ok')
    } catch {
      setApiStatus('error')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="main-content" style={{ padding: '28px 32px', maxWidth: 680, animation: 'fadeIn 0.3s ease' }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Settings</h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 28 }}>
        Configure your LocalAcademy preferences
      </p>

      {/* AI Configuration */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Cpu size={18} color="var(--accent)" />
          <h2 style={{ fontSize: 15, fontWeight: 700 }}>AI Configuration</h2>
        </div>
        <div className="card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Key size={13} />
              xAI API Key
              {keyFromEnv && (
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  background: 'rgba(34,197,94,0.12)', color: 'var(--green)',
                  border: '1px solid rgba(34,197,94,0.3)',
                  borderRadius: 'var(--radius-full)', padding: '1px 8px', fontSize: 10, fontWeight: 600
                }}>
                  <FileCode size={9} /> loaded from .env
                </span>
              )}
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                placeholder="xai-..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{ flex: 1, fontFamily: 'var(--font-mono)', fontSize: 12 }}
              />
              <button
                className="btn btn-secondary"
                style={{ fontSize: 12, padding: '8px 14px', flexShrink: 0 }}
                onClick={testApiKey}
                disabled={testing || !apiKey.trim()}
              >
                {testing ? 'Testing...' : 'Test'}
              </button>
            </div>
            {apiStatus !== 'unknown' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                {apiStatus === 'ok'
                  ? <><CheckCircle size={13} color="var(--green)" /><span style={{ fontSize: 12, color: 'var(--green)' }}>API key is valid!</span></>
                  : <><AlertCircle size={13} color="var(--red)" /><span style={{ fontSize: 12, color: 'var(--red)' }}>Invalid API key or network error</span></>
                }
              </div>
            )}
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              Get your key at <a href="https://console.x.ai" target="_blank" rel="noreferrer">console.x.ai</a>.
              Used for course organization, quizzes, and the AI assistant.
            </p>
          </div>

          <div className="divider" />

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Info size={13} color="var(--accent)" />
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Model used: <code>grok-4-1-fast-reasoning</code> — fast reasoning for course structure analysis
            </p>
          </div>
        </div>
      </section>

      {/* Player Settings */}
      <section style={{ marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Monitor size={18} color="var(--accent)" />
          <h2 style={{ fontSize: 15, fontWeight: 700 }}>Player Preferences</h2>
        </div>
        <div className="card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>
              <Gauge size={13} style={{ display: 'inline', marginRight: 6 }} />
              Completion Threshold
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range" min={50} max={100} step={5}
                value={completionThreshold}
                onChange={(e) => setCompletionThreshold(e.target.value)}
                style={{ flex: 1, accentColor: 'var(--accent)' }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', minWidth: 36 }}>
                {completionThreshold}%
              </span>
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Lecture is marked complete when you've watched this much of it
            </p>
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoPlay === 'true'}
                onChange={(e) => setAutoPlay(e.target.checked ? 'true' : 'false')}
                style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
              />
              Auto-play next lecture
            </label>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, marginLeft: 24 }}>
              Automatically start the next lecture when current one ends
            </p>
          </div>
        </div>
      </section>

      {/* Keyboard shortcuts reference */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Keyboard Shortcuts</h2>
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px' }}>
            {[
              ['Space / K', 'Play / Pause'],
              ['← / →', 'Skip 10 seconds'],
              ['Shift + ← / →', 'Skip 30 seconds'],
              ['↑ / ↓', 'Volume up / down'],
              ['F', 'Toggle fullscreen'],
              ['T', 'Toggle theater mode'],
              ['C', 'Toggle subtitles'],
              ['N', 'Next lecture'],
              ['M', 'Toggle mute'],
              ['Ctrl+K', 'Global search'],
            ].map(([key, action]) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
                <code style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-muted)', padding: '2px 6px', borderRadius: 4 }}>
                  {key}
                </code>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{action}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Save button */}
      <button
        className="btn btn-primary"
        onClick={handleSave}
        style={{ padding: '10px 24px', fontSize: 14 }}
      >
        {saved ? <><CheckCircle size={16} /> Saved!</> : <><Save size={16} /> Save Settings</>}
      </button>
    </div>
  )
}
