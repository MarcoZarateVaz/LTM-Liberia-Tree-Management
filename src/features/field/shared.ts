import type { Worker } from '../../models'

export function getFieldWorker(workers: Worker[], preferredId: string) {
  return workers.find(worker => worker.id === preferredId && worker.status === 'active')
    ?? workers.find(worker => worker.status === 'active')
}
