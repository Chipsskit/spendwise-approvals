import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { getCheckState, getVisibleNodes, toggleNode } from '@/domain/tree.ts'
import type { CheckState, TreeItem, TreeNode } from '@/domain/tree.ts'
import { cx } from './cx.ts'
import { inputStyles } from './Field.tsx'

interface TreeSelectProps<T extends TreeItem> {
  label: string
  /** What the button says when nothing is selected, which means "do not filter". */
  allLabel: string
  roots: readonly TreeNode<T>[]
  selectedLeaves: ReadonlySet<string>
  onChange: (selectedLeaves: Set<string>) => void
  className?: string
}

/**
 * A multi-select tree that follows the ARIA tree pattern: one tab stop, arrow keys to move, and
 * "mixed" for a parent that is only partly selected. All selection rules live in domain/tree.ts.
 */
export function TreeSelect<T extends TreeItem>({
  label,
  allLabel,
  roots,
  selectedLeaves,
  onChange,
  className,
}: TreeSelectProps<T>) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set())
  const [activeId, setActiveId] = useState(roots[0]?.item.id)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const rowRefs = useRef(new Map<string, HTMLDivElement>())

  const visible = getVisibleNodes(roots, expandedIds)

  const focusActiveRow = useEffectEvent(() => focusRow(activeId))

  useEffect(() => {
    if (!isOpen) return
    focusActiveRow() // The rows exist only after opening, so focus has to move in an effect.
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target))
        setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [isOpen])

  function focusRow(rowId: string | undefined) {
    if (!rowId) return
    setActiveId(rowId)
    rowRefs.current.get(rowId)?.focus()
  }

  function setExpanded(rowId: string, expanded: boolean) {
    const next = new Set(expandedIds)
    if (expanded) next.add(rowId)
    else next.delete(rowId)
    setExpandedIds(next)
  }

  function handleKeyDown(event: KeyboardEvent, node: TreeNode<T>) {
    const index = visible.indexOf(node)
    const rowId = node.item.id
    const isExpanded = expandedIds.has(rowId)

    switch (event.key) {
      case 'ArrowDown':
        focusRow(visible[index + 1]?.item.id)
        break
      case 'ArrowUp':
        focusRow(visible[index - 1]?.item.id)
        break
      case 'Home':
        focusRow(visible[0]?.item.id)
        break
      case 'End':
        focusRow(visible.at(-1)?.item.id)
        break
      case 'ArrowRight':
        if (node.children.length === 0) break
        if (isExpanded) focusRow(node.children[0]?.item.id)
        else setExpanded(rowId, true)
        break
      case 'ArrowLeft':
        if (isExpanded) setExpanded(rowId, false)
        else focusRow(node.item.parentId ?? undefined)
        break
      case ' ':
      case 'Enter':
        onChange(toggleNode(node, selectedLeaves))
        break
      case 'Escape':
        setIsOpen(false)
        triggerRef.current?.focus()
        break
      default:
        return // Leave Tab and everything else to the browser.
    }
    event.preventDefault()
  }

  return (
    <div
      ref={containerRef}
      className={cx('relative', className)}
      onBlur={(event) => {
        // Tabbing out closes the list. relatedTarget is where focus is going.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setIsOpen(false)
      }}
    >
      <span id={`${id}-label`} className="block font-medium">
        {label}
      </span>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="tree"
        aria-expanded={isOpen}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setIsOpen((open) => !open)}
        className={cx(inputStyles, 'mt-1 flex items-center justify-between gap-2 text-left')}
      >
        <span id={`${id}-value`} className="truncate">
          {describeSelection(roots, selectedLeaves, allLabel)}
        </span>
        <Chevron className={isOpen ? 'rotate-180' : undefined} />
      </button>

      {isOpen && (
        <div
          role="tree"
          aria-multiselectable="true"
          aria-labelledby={`${id}-label`}
          className="absolute z-20 mt-1 max-h-80 w-full min-w-64 overflow-y-auto rounded-md border border-rule-strong bg-sheet py-1 shadow-lg"
        >
          {visible.map((node) => {
            const rowId = node.item.id
            const hasChildren = node.children.length > 0
            const isExpanded = expandedIds.has(rowId)
            const state = getCheckState(node, selectedLeaves)
            const isActive = rowId === activeId
            return (
              <div
                key={rowId}
                ref={(element) => {
                  if (element) rowRefs.current.set(rowId, element)
                  return () => void rowRefs.current.delete(rowId)
                }}
                role="treeitem"
                aria-level={node.depth + 1}
                aria-expanded={hasChildren ? isExpanded : undefined}
                aria-checked={ARIA_CHECKED[state]}
                tabIndex={isActive ? 0 : -1}
                onKeyDown={(event) => handleKeyDown(event, node)}
                onFocus={() => setActiveId(rowId)}
                onClick={() => onChange(toggleNode(node, selectedLeaves))}
                className="flex min-h-9 items-center gap-2 pr-3 -outline-offset-2 hover:bg-blue-soft"
                style={{ paddingLeft: `${0.25 + node.depth * 1.25}rem` }}
              >
                {/* Mouse only. Keyboards use the arrow keys, so this stays out of the accessibility tree. */}
                <span
                  aria-hidden
                  className={cx('grid size-8 place-items-center', !hasChildren && 'invisible')}
                  onClick={(event) => {
                    event.stopPropagation()
                    setExpanded(rowId, !isExpanded)
                  }}
                >
                  <Chevron className={isExpanded ? undefined : '-rotate-90'} />
                </span>
                <CheckMark state={state} />
                {node.item.name}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const ARIA_CHECKED: Record<CheckState, boolean | 'mixed'> = {
  checked: true,
  mixed: 'mixed',
  unchecked: false,
}

function describeSelection<T extends TreeItem>(
  roots: readonly TreeNode<T>[],
  selectedLeaves: ReadonlySet<string>,
  allLabel: string,
): string {
  if (selectedLeaves.size === 0) return allLabel
  const names: string[] = []
  const visit = (node: TreeNode<T>): void => {
    const state = getCheckState(node, selectedLeaves)
    if (state === 'checked') names.push(node.item.name)
    else if (state === 'mixed') node.children.forEach(visit)
  }
  roots.forEach(visit)
  return names.length <= 2 ? names.join(', ') : `${names.length} selected`
}

function Chevron({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden
      className={cx('size-3 shrink-0 transition-transform', className)}
    >
      <path
        d="M2 4l4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CheckMark({ state }: { state: CheckState }) {
  return (
    <span
      aria-hidden
      className={cx(
        'grid size-5 shrink-0 place-items-center rounded-sm border',
        state === 'unchecked' ? 'border-rule-strong' : 'border-carbon bg-carbon text-on-carbon',
      )}
    >
      <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
        {state === 'checked' && <path d="M2 6.5l2.5 2.5L10 3" strokeLinecap="round" />}
        {state === 'mixed' && <path d="M2.5 6h7" strokeLinecap="round" />}
      </svg>
    </span>
  )
}
