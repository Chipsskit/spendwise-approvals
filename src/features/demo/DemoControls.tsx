import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { api } from '@/api/api.ts'
import { Button } from '@/components/ui/Button.tsx'
import { cx } from '@/components/ui/cx.ts'
import { Dialog } from '@/components/ui/Dialog.tsx'
import { getScenario, resetDemoData, SCENARIOS, setScenario } from '@/mocks/scenario.ts'
import type { Scenario } from '@/mocks/scenario.ts'

const DESCRIPTIONS: Record<Scenario, { title: string; detail: string }> = {
  normal: { title: 'Everything works', detail: 'The usual demo.' },
  slow: {
    title: 'Slow network',
    detail: 'Every request takes 2.5 seconds. Approvals still feel instant.',
  },
  conflict: {
    title: 'Someone else decides first',
    detail:
      'A colleague acts on each claim just before you do. Your approval is refused and undone.',
  },
  write_errors: { title: 'Saving fails', detail: 'Approvals and new claims get a server error.' },
  read_errors: {
    title: 'Loading fails',
    detail: 'Lists and claims get a server error, after two retries.',
  },
}

/** Shows how the app behaves on a bad day. Anyone can check the error handling in a few seconds. */
export function DemoControls() {
  const dispatch = useDispatch()
  const [isOpen, setIsOpen] = useState(false)
  const [scenario, setCurrent] = useState(getScenario)

  function choose(next: Scenario) {
    setScenario(next)
    setCurrent(next)
    dispatch(api.util.invalidateTags(['Claim', 'ClaimList', 'Overview', 'Budget']))
  }

  return (
    <>
      <Button
        variant="quiet"
        onClick={() => setIsOpen(true)}
        className={cx(
          'px-2 sm:px-3',
          scenario !== 'normal' && 'bg-canary text-canary-ink hover:bg-canary',
        )}
      >
        {scenario === 'normal' ? 'Break it' : DESCRIPTIONS[scenario].title}
      </Button>

      {isOpen && (
        <Dialog title="Break it on purpose" onClose={() => setIsOpen(false)}>
          <fieldset>
            <legend className="mb-3 text-ink-soft">
              Choose what goes wrong, then carry on using the app.
            </legend>
            {SCENARIOS.map((option) => (
              <label
                key={option}
                className="flex gap-3 border-t border-rule py-2.5 has-checked:bg-canary-soft"
              >
                <input
                  type="radio"
                  name="scenario"
                  value={option}
                  checked={scenario === option}
                  onChange={() => choose(option)}
                  className="mt-1 ml-2 size-4 accent-carbon"
                />
                <span>
                  <span className="block font-medium">{DESCRIPTIONS[option].title}</span>
                  <span className="block text-sm text-ink-soft">{DESCRIPTIONS[option].detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="mt-5 flex flex-wrap justify-between gap-3">
            <Button variant="danger" onClick={resetDemoData}>
              Reset demo data
            </Button>
            <Button variant="primary" onClick={() => setIsOpen(false)}>
              Done
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
