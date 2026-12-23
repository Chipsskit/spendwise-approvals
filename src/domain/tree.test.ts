import {
  buildTree,
  compressSelection,
  expandSelection,
  getCheckState,
  getLeafIds,
  getLeafIdsUnder,
  getVisibleNodes,
  toggleNode,
} from './tree.ts'
import type { TreeNode } from './tree.ts'

const items = [
  { id: 'eng', name: 'Engineering', parentId: null },
  { id: 'platform', name: 'Platform', parentId: 'eng' },
  { id: 'cloud', name: 'Cloud', parentId: 'platform' },
  { id: 'tools', name: 'Developer tools', parentId: 'platform' },
  { id: 'mobile', name: 'Mobile', parentId: 'eng' },
  { id: 'legal', name: 'Legal', parentId: null },
]
const tree = buildTree(items)

function find(
  id: string,
  nodes: TreeNode<(typeof items)[number]>[] = tree,
): TreeNode<(typeof items)[number]> {
  for (const node of nodes) {
    if (node.item.id === id) return node
    if (getLeafIdsUnder([node], id).size > 0) return find(id, node.children)
  }
  throw new Error(`No node ${id}`)
}

it('nests a flat list and records the depth', () => {
  expect(tree.map((node) => node.item.id)).toEqual(['eng', 'legal'])
  expect(find('cloud').depth).toBe(2)
  expect(getLeafIds(find('eng'))).toEqual(['cloud', 'tools', 'mobile'])
})

describe('check state', () => {
  it('is worked out from the leaves', () => {
    expect(getCheckState(find('eng'), new Set())).toBe('unchecked')
    expect(getCheckState(find('eng'), new Set(['cloud']))).toBe('mixed')
    expect(getCheckState(find('platform'), new Set(['cloud', 'tools']))).toBe('checked')
  })

  it('ticks everything below a mixed parent, then clears it', () => {
    const all = toggleNode(find('eng'), new Set(['cloud']))
    expect([...all].toSorted()).toEqual(['cloud', 'mobile', 'tools'])
    expect(toggleNode(find('eng'), all).size).toBe(0)
  })

  it('leaves other branches and the original set alone', () => {
    const before = new Set(['legal'])
    const after = toggleNode(find('cloud'), before)
    expect(after).toEqual(new Set(['legal', 'cloud']))
    expect(before).toEqual(new Set(['legal']))
  })
})

it('shows only the children of open nodes', () => {
  const ids = (expanded: string[]) =>
    getVisibleNodes(tree, new Set(expanded)).map((node) => node.item.id)
  expect(ids([])).toEqual(['eng', 'legal'])
  expect(ids(['eng'])).toEqual(['eng', 'platform', 'mobile', 'legal'])
  expect(ids(['platform'])).toEqual(['eng', 'legal']) // its parent is closed
})

describe('selection in the URL', () => {
  it('uses one id for a whole branch', () => {
    expect(compressSelection(tree, new Set(['cloud', 'tools', 'mobile']))).toEqual(['eng'])
    expect(compressSelection(tree, new Set(['cloud', 'tools', 'legal']))).toEqual([
      'platform',
      'legal',
    ])
  })

  it('survives a round trip and ignores ids that no longer exist', () => {
    const leaves = new Set(['cloud', 'legal'])
    expect(expandSelection(tree, compressSelection(tree, leaves))).toEqual(leaves)
    expect(expandSelection(tree, ['deleted-team'])).toEqual(new Set())
  })
})
