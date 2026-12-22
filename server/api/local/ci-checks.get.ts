import { isLocalRepoMode } from '~/server/utils/local-repo'
import { runCiChecks, unavailableCiChecks, type CiChecksResult } from '~/server/utils/ci-checks'

export default defineEventHandler(async (event): Promise<CiChecksResult> => {
  if (!isLocalRepoMode()) {
    return unavailableCiChecks('Repo CI checks are only available in local repo mode.')
  }

  try {
    const query = getQuery(event)
    const refresh = query.refresh === '1' || query.refresh === 'true' || query.refresh === true
    return await runCiChecks({ refresh })
  } catch (error) {
    console.warn('[ci-checks] run failed:', error)
    return unavailableCiChecks(error instanceof Error ? error.message : 'Repo CI checks failed.')
  }
})
