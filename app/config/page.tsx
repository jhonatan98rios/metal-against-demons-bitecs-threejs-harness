'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import {
  type AudioSettings,
  loadAudioSettings,
  saveAudioSettings
} from '@/src/game/audio/settings'

function VolumeSlider({
  label,
  value,
  onChange
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="flex flex-col gap-2 font-mono text-sm text-zinc-100">
      <span className="flex justify-between">
        {label}
        <span className="text-zinc-400">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="w-64 accent-red-500"
      />
    </label>
  )
}

function MuteToggle({
  muted,
  onChange
}: {
  muted: boolean
  onChange: (muted: boolean) => void
}) {
  return (
    <label className="flex items-center gap-2 font-mono text-sm text-zinc-100">
      <input
        type="checkbox"
        checked={muted}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-red-500"
      />
      Mute everything
    </label>
  )
}

/** The license of the songs requires this credit. */
function MusicCredits() {
  return (
    <p className="max-w-xs text-center font-mono text-xs text-zinc-400">
      Music by{' '}
      <a
        href="https://soundcloud.com/anttu-janhunen"
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        Anders (Anttu Janhunen)
      </a>
      : Prepare To Fight, Death Is The Enemy, Sixth Mass Extinction and Dark
      Dust Dispatcher. Licensed under{' '}
      <a
        href="https://creativecommons.org/licenses/by-nc-sa/3.0/"
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        CC BY-NC-SA 3.0
      </a>
      .
    </p>
  )
}

export default function ConfigPage() {
  const [settings, setSettings] = useState<AudioSettings | null>(null)

  useEffect(() => {
    // ponytail: localStorage only exists in the browser
    setSettings(loadAudioSettings())
  }, [])

  const change = (patch: Partial<AudioSettings>) => {
    if (!settings) return
    const next = { ...settings, ...patch }
    saveAudioSettings(next)
    setSettings(next)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-900">
      <h1 className="font-mono text-2xl font-bold text-zinc-100">Config</h1>
      {settings && (
        <div className="flex flex-col gap-5">
          <VolumeSlider
            label="Music"
            value={settings.music}
            onChange={(music) => change({ music })}
          />
          <VolumeSlider
            label="Effects"
            value={settings.effects}
            onChange={(effects) => change({ effects })}
          />
          <MuteToggle
            muted={settings.muted}
            onChange={(muted) => change({ muted })}
          />
        </div>
      )}
      <MusicCredits />
      <Link
        href="/"
        className="rounded bg-zinc-600 px-4 py-2 font-mono text-sm text-zinc-100 transition-colors hover:bg-zinc-500"
      >
        Back
      </Link>
    </div>
  )
}
