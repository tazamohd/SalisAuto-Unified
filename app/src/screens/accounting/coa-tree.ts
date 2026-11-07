/** The chart of accounts as a tree: account groups (by code-prefix range,
 *  nested by `parentId`) holding accounts, with each group's balance rolled
 *  up from everything beneath it (finance F1-01).
 *
 *  An account sits in the group it names (`groupId`). One that names none is
 *  placed the way Odoo places it — in the narrowest group whose range covers
 *  its code — and one no group covers stays at the top level. Balances are
 *  summed in integer halalas, never in riyals, so a roll-up of many accounts
 *  cannot drift by a rounding error. */
import { codeInGroupRange } from '@contract'
import { parseSar } from '@/components/ui/Money'
import type { AccountGroupRow, AccountRow } from '@/data/repository/rows-accounts'

export interface AccountLeaf {
  kind: 'account'
  account: AccountRow
  balanceHalalas: number
}

export interface GroupNode {
  kind: 'group'
  group: AccountGroupRow
  children: TreeNode[]
  /** Sum of every account beneath this group, at any depth. */
  balanceHalalas: number
}

export type TreeNode = GroupNode | AccountLeaf

/** An account's balance in halalas: the wire's integer when the server sent
 *  it, the display string otherwise (the fixture build's rows). */
export function accountHalalas(account: AccountRow): number {
  if (typeof account.balanceHalalas === 'number') return account.balanceHalalas
  return Math.round(parseSar(account.balance) * 100)
}

function narrowest(groups: readonly AccountGroupRow[], code: string): AccountGroupRow | undefined {
  return groups
    .filter((g) => codeInGroupRange(code, g.codePrefixStart, g.codePrefixEnd))
    .sort(
      (a, b) =>
        b.codePrefixStart.length - a.codePrefixStart.length ||
        a.codePrefixEnd.localeCompare(b.codePrefixEnd) ||
        b.codePrefixStart.localeCompare(a.codePrefixStart),
    )[0]
}

const groupKey = (g: AccountGroupRow) => g._id ?? `${g.codePrefixStart}-${g.codePrefixEnd}`

export function buildAccountTree(
  groups: readonly AccountGroupRow[],
  accounts: readonly AccountRow[],
): TreeNode[] {
  const nodes = new Map<string, GroupNode>()
  for (const group of groups) {
    nodes.set(groupKey(group), { kind: 'group', group, children: [], balanceHalalas: 0 })
  }

  const roots: TreeNode[] = []
  for (const node of nodes.values()) {
    const parent = node.group.parentId ? nodes.get(node.group.parentId) : undefined
    if (parent && parent !== node) parent.children.push(node)
    else roots.push(node)
  }

  for (const account of accounts) {
    const named = account.groupId ? nodes.get(account.groupId) : undefined
    const home = named ?? (() => {
      const covering = narrowest(groups, account.code)
      return covering ? nodes.get(groupKey(covering)) : undefined
    })()
    const leaf: AccountLeaf = { kind: 'account', account, balanceHalalas: accountHalalas(account) }
    if (home) home.children.push(leaf)
    else roots.push(leaf)
  }

  /* Roll up and sort, depth first. A group that is (wrongly) its own ancestor
   * is visited once: `seen` stops the walk instead of looping. */
  const seen = new Set<GroupNode>()
  const settle = (list: TreeNode[]): number => {
    list.sort((a, b) => codeOf(a).localeCompare(codeOf(b)))
    let total = 0
    for (const node of list) {
      if (node.kind === 'group') {
        if (seen.has(node)) continue
        seen.add(node)
        node.balanceHalalas = settle(node.children)
      }
      total += node.balanceHalalas
    }
    return total
  }
  settle(roots)
  return roots
}

function codeOf(node: TreeNode): string {
  return node.kind === 'group' ? node.group.codePrefixStart : node.account.code
}
