import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { buildTree } from '@/domain/tree.ts'
import { TreeSelect } from './TreeSelect.tsx'

const roots = buildTree([
  { id: 'eng', name: 'Engineering', parentId: null },
  { id: 'platform', name: 'Platform', parentId: 'eng' },
  { id: 'mobile', name: 'Mobile', parentId: 'eng' },
  { id: 'legal', name: 'Legal', parentId: null },
])

function Example() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  return (
    <>
      <TreeSelect
        label="Cost centre"
        allLabel="All"
        roots={roots}
        selectedLeaves={selected}
        onChange={setSelected}
      />
      <button type="button">After</button>
    </>
  )
}

async function openTree() {
  const user = userEvent.setup()
  render(<Example />)
  await user.click(screen.getByRole('button', { name: 'Cost centre All' }))
  return user
}
const item = (name: string) => screen.getByRole('treeitem', { name })

it('opens with focus on the first item and only the top level showing', async () => {
  await openTree()
  expect(item('Engineering')).toHaveFocus()
  expect(item('Engineering')).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getAllByRole('treeitem')).toHaveLength(2)
})

it('can be used with the keyboard alone', async () => {
  const user = await openTree()

  await user.keyboard('{ArrowRight}') // open the branch
  expect(item('Engineering')).toHaveAttribute('aria-expanded', 'true')
  await user.keyboard('{ArrowRight}') // step into it
  expect(item('Platform')).toHaveFocus()
  expect(item('Platform')).toHaveAttribute('aria-level', '2')

  await user.keyboard(' ')
  expect(item('Platform')).toBeChecked()
  expect(item('Engineering')).toHaveAttribute('aria-checked', 'mixed')

  await user.keyboard('{ArrowDown} ')
  expect(item('Engineering')).toBeChecked()

  await user.keyboard('{End}')
  expect(item('Legal')).toHaveFocus()
  await user.keyboard('{Home}{ArrowLeft}')
  expect(item('Engineering')).toHaveAttribute('aria-expanded', 'false')
})

it('goes from a child to its parent with the left arrow', async () => {
  const user = await openTree()
  await user.keyboard('{ArrowRight}{ArrowDown}{ArrowDown}')
  expect(item('Mobile')).toHaveFocus()
  await user.keyboard('{ArrowLeft}')
  expect(item('Engineering')).toHaveFocus()
})

it('has one tab stop, and closes when focus leaves', async () => {
  const user = await openTree()
  await user.tab()
  expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
  expect(screen.queryByRole('tree')).not.toBeInTheDocument()
})

it('closes with Escape and gives focus back to its button', async () => {
  const user = await openTree()
  await user.keyboard(' {Escape}')
  expect(screen.queryByRole('tree')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cost centre Engineering' })).toHaveFocus()
})

it('works with the mouse and closes on a press outside', async () => {
  const user = await openTree()
  await user.click(item('Legal'))
  expect(item('Legal')).toBeChecked()
  await user.click(screen.getByRole('button', { name: 'After' }))
  expect(screen.queryByRole('tree')).not.toBeInTheDocument()
})
