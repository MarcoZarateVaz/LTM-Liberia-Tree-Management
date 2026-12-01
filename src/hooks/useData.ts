import { useLiveQuery } from 'dexie-react-hooks'
import { repository } from '../repository/db'

function useKeyedQuery<T>(key: string, query: (key: string) => Promise<T>) {
  const result = useLiveQuery(async () => ({ key, value: await query(key) }), [key, query])
  return result?.key === key ? result.value : undefined
}

export function useDatabase() {
  return useLiveQuery(() => repository.readDatabase())
}

export function useOrganization(orgId: string) {
  return useKeyedQuery(orgId, repository.readOrganization)
}

export function useWorkspace(orgId: string) {
  return useKeyedQuery(orgId, repository.readWorkspace)
}

export function useTree(treeId: string) {
  return useKeyedQuery(treeId, repository.readTree)
}

export function useTreeInspections(treeId: string) {
  return useKeyedQuery(treeId, repository.readTreeInspections)
}
