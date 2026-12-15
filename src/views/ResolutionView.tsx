import { Link } from 'react-router-dom'
import { useGame } from '../game/useGame'
import { assets, blueEffortBudget, getUndetectedMitigationAwards, redEffortBudget, trustBoundaries, vulnerabilities } from '../game/gameData'

export default function ResolutionView() {
  const { game } = useGame()
  const blueWins = game.attackResults.filter(({ status }) => status === 'blue').length
  const redWins = game.attackResults.filter(({ status }) => status === 'red').length
  const blueEffortSpent = Object.values(game.mitigationPoints).reduce((sum, points) => sum + points, 0)
  const blueEffortAvailable = blueEffortBudget - game.hintPenaltyPoints
  const redEffortSpent = game.attackResults.reduce((sum, result) => sum + result.attackPoints, 0)
  const attackedAssets = new Set(game.attackResults.flatMap(({ vulnerabilityId }) => {
    const vulnerability = vulnerabilities.find(({ id }) => id === vulnerabilityId)
    return vulnerability ? [vulnerability.assetId] : []
  }))
  const undetectedMitigationAwards = getUndetectedMitigationAwards(game.identifiedFindings, game.mitigationPoints, attackedAssets)
  const undetectedMitigationBonus = undetectedMitigationAwards.reduce((sum, award) => sum + award.pointsAwarded, 0)
  const mitigationFindings = vulnerabilities.filter(({ id }) => game.identifiedFindings.includes(id))

  return (
    <div className="h-full overflow-y-auto bg-[#17231e] p-4 text-[#f4efdf] sm:p-8">
      <main className="mx-auto max-w-5xl">
        <header className="mb-6 border-b border-[#65766a] pb-4">
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#c7b78b]">THREMOLIA / ROUND REPORT</p>
          <h1 className="mt-2 text-2xl font-bold text-[#f2e8ca] sm:text-3xl">Exercise results</h1>
          <p className="mt-2 text-sm text-[#c0c9bd]">Each winning attack earns the effort difference multiplied by the threat severity. Ties earn no points.</p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="border border-[#63796a] border-t-4 border-t-[#81a2c4] bg-[#202d28] p-5">
            <h2 className="text-lg font-bold text-[#a9c7e1]">Blue Team</h2>
            <dl className="mt-4 space-y-2 text-sm text-[#d0d8ce]">
              <div className="flex justify-between gap-3"><dt>Final score</dt><dd className="font-mono text-white">{game.blueScore}</dd></div>
              <div className="flex justify-between gap-3"><dt>Mitigation effort used</dt><dd className="font-mono text-white">{blueEffortSpent} / {blueEffortAvailable}</dd></div>
              <div className="flex justify-between gap-3"><dt>Effort spent on hints</dt><dd className="font-mono text-white">{game.hintPenaltyPoints}</dd></div>
              <div className="flex justify-between gap-3"><dt>Confirmed findings</dt><dd className="font-mono text-white">{game.identifiedFindings.length}</dd></div>
              <div className="flex justify-between gap-3"><dt>Unattacked-component bonus</dt><dd className="font-mono text-white">+{undetectedMitigationBonus}</dd></div>
              <div className="flex justify-between gap-3"><dt>Attacks won</dt><dd className="font-mono text-[#a9d19f]">{blueWins}</dd></div>
            </dl>
          </article>

          <article className="border border-[#63796a] border-t-4 border-t-[#c08070] bg-[#202d28] p-5">
            <h2 className="text-lg font-bold text-[#e3a99a]">Red Team</h2>
            <dl className="mt-4 space-y-2 text-sm text-[#d0d8ce]">
              <div className="flex justify-between gap-3"><dt>Final score</dt><dd className="font-mono text-white">{game.redScore}</dd></div>
              <div className="flex justify-between gap-3"><dt>Attack effort used</dt><dd className="font-mono text-white">{redEffortSpent} / {redEffortBudget}</dd></div>
              <div className="flex justify-between gap-3"><dt>Attack options selected</dt><dd className="font-mono text-white">{game.selectedAttacks.length}</dd></div>
              <div className="flex justify-between gap-3"><dt>Simulations completed</dt><dd className="font-mono text-white">{game.attackResults.length}</dd></div>
              <div className="flex justify-between gap-3"><dt>Attacks won</dt><dd className="font-mono text-[#e3a99a]">{redWins}</dd></div>
            </dl>
          </article>
        </section>

        <section className="mt-5 border border-[#63796a] bg-[#202d28] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#e4d7b4]">Blue Team allocations by threat and attack</h2>
            <span className="font-mono text-xs text-[#c7b78b]">{blueEffortSpent} / {blueEffortAvailable} PTS</span>
          </div>
          <div className="mt-3 grid gap-x-8 md:grid-cols-2">
            {mitigationFindings.map((finding) => {
              const asset = assets.find(({ id }) => id === finding.assetId)
              const boundary = trustBoundaries.find(({ id }) => id === finding.boundaryId)
              return (
                <div key={finding.id} className="border-t border-[#44564b] py-3">
                  <div>
                    <p className="font-mono text-[9px] text-[#aebaae]">{finding.id} · {finding.category} · {finding.severity.toUpperCase()}</p>
                    <p className="text-sm font-semibold text-[#f0eadb]">{finding.name}</p>
                    <p className="mt-1 text-xs text-[#b8c4b8]">{asset?.name} · {boundary?.name}</p>
                    <p className="mt-2 font-mono text-[9px] text-[#d9c98f]">ATTACK TO PREVENT · {finding.attackName}</p>
                    <p className="mt-1 text-xs text-[#b8c4b8]">{finding.attackDescription}</p>
                  </div>
                  <p className="mt-2 font-mono text-sm text-white">{game.mitigationPoints[finding.id]} mitigation pts</p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-5 border border-[#63796a] bg-[#202d28] p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#e4d7b4]">Mitigation bonus for unattacked findings</h2>
          <p className="mt-1 text-xs text-[#b8c4b8]">Blue earns 0.75 points per mitigation effort point on an identified finding when Red did not attack its component.</p>
          {undetectedMitigationAwards.length ? (
            <div className="mt-3 divide-y divide-[#44564b]">
              {undetectedMitigationAwards.map(({ vulnerabilityId, pointsAwarded }) => {
                const vulnerability = vulnerabilities.find(({ id }) => id === vulnerabilityId)
                const asset = vulnerability && assets.find(({ id }) => id === vulnerability.assetId)
                return (
                  <div key={vulnerabilityId} className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:justify-between">
                    <span>{vulnerabilityId} · {asset?.name} · {vulnerability?.name} · {game.mitigationPoints[vulnerabilityId]} effort pts × 0.75</span>
                    <span className="shrink-0 font-mono text-[#a9d19f]">+{pointsAwarded}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#b8c4b8]">No identified findings on unattacked components received mitigation effort.</p>
          )}
        </section>

        <section className="mt-5 border border-[#63796a] bg-[#202d28] p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#e4d7b4]">Red Team attack simulation log</h2>
          <div className="mt-3 divide-y divide-[#44564b]">
            {game.attackResults.map((result) => {
              const vulnerability = vulnerabilities.find(({ id }) => id === result.vulnerabilityId)
              const asset = vulnerability && assets.find(({ id }) => id === vulnerability.assetId)
              const boundary = vulnerability && trustBoundaries.find(({ id }) => id === vulnerability.boundaryId)
              return (
                <article key={result.vulnerabilityId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-[10px] text-[#aebaae]">{result.vulnerabilityId} · {asset?.name} · {boundary?.name}</p>
                    <h3 className="text-sm font-semibold text-[#f0eadb]">{vulnerability?.attackName}</h3>
                    <p className="text-xs leading-5 text-[#b8c4b8]">Red attack effort: {result.attackPoints} pts · Blue mitigation for this threat: {result.defensePoints} pts · {boundary?.name}</p>
                    <p className="text-xs leading-5 text-[#b8c4b8]">{vulnerability?.severity} threat · ×{result.multiplier} multiplier · {Math.abs(result.attackPoints - result.defensePoints)} base pts</p>
                  </div>
                  <span className={`font-mono text-xs font-bold ${result.status === 'blue' ? 'text-[#a9d19f]' : result.status === 'red' ? 'text-[#e3a99a]' : 'text-[#f0dca8]'}`}>
                    {result.status === 'draw' ? 'DRAW · NO POINTS' : `${result.status.toUpperCase()} +${result.pointsAwarded}`}
                  </span>
                </article>
              )
            })}
          </div>
        </section>

        <div className="mt-5 flex flex-col gap-4 border-t border-[#65766a] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#aebaae]">Score = effort difference × threat multiplier: Low ×1.5, Medium ×2, High ×3. Draws earn no points.</p>
          <Link to="/" className="self-start border border-[#f0dca8] bg-[#d6c18d] px-4 py-2 text-sm font-bold text-[#1e2b23] hover:bg-[#f0dfad]">Start a new round</Link>
        </div>
      </main>
    </div>
  )
}