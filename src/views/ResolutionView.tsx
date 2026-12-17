import { Link } from 'react-router-dom'
import { useGame } from '../game/useGame'
import { assets, blueEffortBudget, getDetectedVulnerabilities, getMitigationTargets, getUnattackedMitigationBonus, redEffortBudget, strideTargets, trustBoundaries, vulnerabilities } from '../game/gameData'

export default function ResolutionView() {
  const { game } = useGame()
  const blueWins = game.attackResults.filter(({ status }) => status === 'blue').length
  const redWins = game.attackResults.filter(({ status }) => status === 'red').length
  const blueEffortSpent = strideTargets.reduce((sum, { id }) => sum + game.mitigationPoints[id], 0)
  const blueEffortAvailable = blueEffortBudget - game.hintPenaltyPoints - game.redoPenaltyPoints
  const redEffortSpent = game.attackResults.reduce((sum, result) => sum + result.attackPoints, 0)
  const detectedVulnerabilities = getDetectedVulnerabilities(game.strideAssessments)
  const mitigationTargets = getMitigationTargets(game.confirmedStrideTargets, game.strideAssessments)
  const unattackedMitigationBonus = getUnattackedMitigationBonus(
    game.attackResults.map(({ vulnerabilityId }) => vulnerabilityId),
    game.mitigationPoints,
  )

  return (
    <div className="h-full overflow-y-auto bg-[#17231e] p-4 text-[#f4efdf] sm:p-8">
      <main className="mx-auto max-w-5xl">
        <header className="mb-6 border-b border-[#65766a] pb-4">
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#c7b78b]">THREMOLIA / ROUND REPORT</p>
          <h1 className="mt-2 text-2xl font-bold text-[#f2e8ca] sm:text-3xl">Exercise results</h1>
          <p className="mt-2 text-sm text-[#c0c9bd]">Each winning attack earns the effort difference multiplied by the threat severity. After all attacks, Blue also earns a 0.5× bonus on mitigation effort assigned to targets Red did not attack.</p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="border border-[#63796a] border-t-4 border-t-[#81a2c4] bg-[#202d28] p-5">
            <h2 className="text-lg font-bold text-[#a9c7e1]">Blue Team</h2>
            <dl className="mt-4 space-y-2 text-sm text-[#d0d8ce]">
              <div className="flex justify-between gap-3"><dt>Final score</dt><dd className="font-mono text-white">{game.blueScore}</dd></div>
              <div className="flex justify-between gap-3"><dt>Mitigation effort used</dt><dd className="font-mono text-white">{blueEffortSpent} / {blueEffortAvailable}</dd></div>
              <div className="flex justify-between gap-3"><dt>Effort spent on hints</dt><dd className="font-mono text-white">{game.hintPenaltyPoints}</dd></div>
              <div className="flex justify-between gap-3"><dt>Effort spent on redos</dt><dd className="font-mono text-white">{game.redoPenaltyPoints}</dd></div>
              <div className="flex justify-between gap-3"><dt>Unattacked mitigation bonus</dt><dd className="font-mono text-white">{unattackedMitigationBonus}</dd></div>
              <div className="flex justify-between gap-3"><dt>Vulnerabilities identified</dt><dd className="font-mono text-white">{game.identifiedVulnerabilities.length}</dd></div>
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
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#e4d7b4]">Blue Team allocations by component and boundary</h2>
            <span className="font-mono text-xs text-[#c7b78b]">{blueEffortSpent} / {blueEffortAvailable} PTS</span>
          </div>
          <div className="mt-3 grid gap-x-8 md:grid-cols-2">
            {mitigationTargets.map((targetId) => {
              const target = strideTargets.find(({ id }) => id === targetId)
              const targetVulnerabilityIds = detectedVulnerabilities.find(({ targetId: id }) => id === targetId)?.vulnerabilityIds ?? []
              const targetVulnerabilities = vulnerabilities.filter(({ id }) => targetVulnerabilityIds.includes(id))
              return (
                <div key={targetId} className="border-t border-[#44564b] py-3">
                  <div>
                    <p className="text-sm font-semibold text-[#f0eadb]">{target?.name}</p>
                    <p className="mt-1 text-xs text-[#b8c4b8]">Vulnerabilities: {targetVulnerabilities.map(({ name }) => name).join(', ')}</p>
                  </div>
                  <p className="mt-2 font-mono text-sm text-white">{game.mitigationPoints[targetId]} mitigation pts</p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-5 border border-[#63796a] bg-[#202d28] p-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#e4d7b4]">Red Team attack simulation log</h2>
          <div className="mt-3 divide-y divide-[#44564b]">
            {game.attackResults.map((result) => {
              const vulnerability = vulnerabilities.find(({ id }) => id === result.vulnerabilityId)
              const asset = vulnerability && assets.find(({ id }) => id === vulnerability.assetId)
              const boundary = vulnerability && trustBoundaries.find(({ id }) => id === vulnerability.boundaryId)
              const mitigationTarget = vulnerability && strideTargets.find(({ id }) => id === vulnerability.mitigationTargetId)
              return (
                <article key={result.vulnerabilityId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-[10px] text-[#aebaae]">{result.vulnerabilityId} · {asset?.name} · {boundary?.name}</p>
                    <h3 className="text-sm font-semibold text-[#f0eadb]">{vulnerability?.attackName}</h3>
                    <p className="text-xs leading-5 text-[#b8c4b8]">Mitigation target: {mitigationTarget?.name} · Red attack effort: {result.attackPoints} pts · Blue mitigation: {result.defensePoints} pts</p>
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
          <p className="text-xs text-[#aebaae]">Score = effort difference × severity multiplier: Low ×1, Medium ×1.5, High ×2. Draws earn no points.</p>
          <Link to="/" className="self-start border border-[#f0dca8] bg-[#d6c18d] px-4 py-2 text-sm font-bold text-[#1e2b23] hover:bg-[#f0dfad]">Start a new round</Link>
        </div>
      </main>
    </div>
  )
}