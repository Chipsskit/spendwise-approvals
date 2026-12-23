/** Tree logic for the cost-centre filter. No React here, so every rule can be tested with plain data. */

export interface TreeItem {
  id: string
  name: string
  parentId: string | null
}

export interface TreeNode<T extends TreeItem> {
  item: T
  depth: number
  children: TreeNode<T>[]
}

/** Turns the flat list from the API into nested nodes in O(n). */
export function buildTree<T extends TreeItem>(items: readonly T[]): TreeNode<T>[] {
  const childrenByParent = new Map<string | null, T[]>()
  for (const item of items) {
    const siblings = childrenByParent.get(item.parentId)
    if (siblings) siblings.push(item)
    else childrenByParent.set(item.parentId, [item])
  }

  const toNodes = (parentId: string | null, depth: number): TreeNode<T>[] =>
    (childrenByParent.get(parentId) ?? []).map((item) => ({
      item,
      depth,
      children: toNodes(item.id, depth + 1),
    }))

  return toNodes(null, 0)
}

export function getLeafIds<T extends TreeItem>(node: TreeNode<T>): string[] {
  return node.children.length === 0 ? [node.item.id] : node.children.flatMap(getLeafIds)
}

export type CheckState = 'checked' | 'mixed' | 'unchecked'

/**
 * Only leaves are ever stored as selected. A parent's state is worked out from its leaves, so a parent
 * and its children can never disagree.
 */
export function getCheckState<T extends TreeItem>(
  node: TreeNode<T>,
  selectedLeaves: ReadonlySet<string>,
): CheckState {
  const leaves = getLeafIds(node)
  const count = leaves.filter((id) => selectedLeaves.has(id)).length
  if (count === 0) return 'unchecked'
  return count === leaves.length ? 'checked' : 'mixed'
}

/** Ticking a partly ticked parent ticks everything below it. Ticking a full one clears it. */
export function toggleNode<T extends TreeItem>(
  node: TreeNode<T>,
  selectedLeaves: ReadonlySet<string>,
): Set<string> {
  const next = new Set(selectedLeaves)
  const shouldClear = getCheckState(node, selectedLeaves) === 'checked'
  for (const id of getLeafIds(node)) {
    if (shouldClear) next.delete(id)
    else next.add(id)
  }
  return next
}

/** The rows on screen: every root, plus the children of each open node, from top to bottom. */
export function getVisibleNodes<T extends TreeItem>(
  nodes: readonly TreeNode<T>[],
  expandedIds: ReadonlySet<string>,
): TreeNode<T>[] {
  return nodes.flatMap((node) => [
    node,
    ...(expandedIds.has(node.item.id) ? getVisibleNodes(node.children, expandedIds) : []),
  ])
}

/** The shortest list of ids that means the same selection. Keeps the URL readable: "eng" instead of 5 ids. */
export function compressSelection<T extends TreeItem>(
  nodes: readonly TreeNode<T>[],
  selectedLeaves: ReadonlySet<string>,
): string[] {
  return nodes.flatMap((node) => {
    const state = getCheckState(node, selectedLeaves)
    if (state === 'checked') return [node.item.id]
    return state === 'mixed' ? compressSelection(node.children, selectedLeaves) : []
  })
}

/** The reverse of compressSelection. Unknown ids, for example from an old link, are ignored. */
export function expandSelection<T extends TreeItem>(
  nodes: readonly TreeNode<T>[],
  ids: readonly string[],
): Set<string> {
  const wanted = new Set(ids)
  const leaves = new Set<string>()
  const visit = (node: TreeNode<T>): void => {
    if (wanted.has(node.item.id)) for (const id of getLeafIds(node)) leaves.add(id)
    else node.children.forEach(visit)
  }
  nodes.forEach(visit)
  return leaves
}

/** The leaves below one id, used to find what a manager is responsible for. */
export const getLeafIdsUnder = <T extends TreeItem>(
  nodes: readonly TreeNode<T>[],
  id: string,
): Set<string> => expandSelection(nodes, [id])
