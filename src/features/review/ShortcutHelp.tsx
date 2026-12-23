import { useState } from 'react'
import { Button } from '@/components/ui/Button.tsx'
import { Dialog } from '@/components/ui/Dialog.tsx'
import { storage } from '@/storage.ts'

const STORAGE_KEY = 'spendwise.shortcuts'

// oxlint-disable-next-line react/only-export-components
export function useShortcutSetting() {
  const [isOn, setIsOn] = useState(() => storage.getItem(STORAGE_KEY) !== 'off')
  function update(next: boolean) {
    storage.setItem(STORAGE_KEY, next ? 'on' : 'off')
    setIsOn(next)
  }
  return [isOn, update] as const
}

const SHORTCUTS = [
  ['J', 'Next claim'],
  ['K', 'Previous claim'],
  ['A', 'Approve'],
  ['C', 'Request changes'],
  ['R', 'Reject'],
  ['?', 'Show this list'],
] as const

interface ShortcutHelpProps {
  isOn: boolean
  onToggle: (isOn: boolean) => void
  onClose: () => void
}

export function ShortcutHelp({ isOn, onToggle, onClose }: ShortcutHelpProps) {
  return (
    <Dialog title="Keyboard shortcuts" onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {SHORTCUTS.map(([key, meaning]) => (
          <div key={key} className="contents">
            <dt>
              <kbd className="inline-block min-w-8 rounded-sm border border-rule-strong bg-desk px-2 text-center font-sans font-semibold">
                {key}
              </kbd>
            </dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
      <label className="mt-5 flex items-center gap-2 border-t border-rule pt-4">
        <input
          type="checkbox"
          checked={isOn}
          onChange={(event) => onToggle(event.target.checked)}
          className="size-5 accent-carbon"
        />
        Use these shortcuts
      </label>
      <p className="mt-1 text-sm text-ink-soft">
        Turn them off if you control your computer by voice.
      </p>
      <div className="mt-5 flex justify-end">
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
  )
}
