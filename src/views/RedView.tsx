import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useGame } from '../game/useGame'
import { assets, maxAttackSelections, minimumAttackEffort, redEffortBudget, strideTargets, vulnerabilities, type StrideTargetId } from '../game/gameData'

type DesktopWindow = 'terminal' | StrideTargetId

const redTutorialPreferenceKey = 'thremolia-red-tutorial-disabled'

export default function RedView() {
  const [activeWindow, setActiveWindow] = useState<DesktopWindow | null>('terminal')
  const [command, setCommand] = useState('')
  const [tutorialOpen, setTutorialOpen] = useState(() => {
    return localStorage.getItem(redTutorialPreferenceKey) !== 'true'
  })
  const [lines, setLines] = useState([
    'THREMOLIA RED TEAM WORKSTATION  v1.4',
    'Isolated training environment. No external systems are contacted.',
    'Preparation: ping, scan every host, list, inspect <target>, select <target>. Attack: attack <target> <points>. Share 100 effort across all attacks.',
  ])
  const terminalOutputRef = useRef<HTMLDivElement>(null)
  const { game, discoverAssets, discoverVulnerabilities, selectAttack, beginAttackPhase, resolveAttack } = useGame()
  const attackTargets = strideTargets.map((target) => ({
    ...target,
    vulnerabilities: vulnerabilities.filter(({ mitigationTargetId }) => mitigationTargetId === target.id),
  })).filter(({ vulnerabilities: targetVulnerabilities }) => targetVulnerabilities.length > 0)
  const selectedAttackTargetIds = game.selectedAttacks.flatMap((id) => {
    const vulnerability = vulnerabilities.find(({ id: vulnerabilityId }) => vulnerabilityId === id)
    return vulnerability ? [vulnerability.mitigationTargetId] : []
  })
  const spentAttackEffort = game.attackResults.reduce((sum, result) => sum + result.attackPoints, 0)
  const pendingAttacks = game.selectedAttacks.length - game.attackResults.length
  const scannedAssetCount = assets.filter(({ id }) => vulnerabilities
    .filter(({ assetId }) => assetId === id)
    .every(({ id: vulnerabilityId }) => game.discoveredVulnerabilities.includes(vulnerabilityId))).length
  const allAssetsScanned = scannedAssetCount === assets.length
  const maxAttackPoints = Math.max(0, redEffortBudget - spentAttackEffort - Math.max(0, pendingAttacks - 1) * minimumAttackEffort)
  const minAttackPoints = pendingAttacks === 1
    ? redEffortBudget - spentAttackEffort
    : minimumAttackEffort

  useEffect(() => {
    const output = terminalOutputRef.current
    if (output) output.scrollTop = output.scrollHeight
  }, [lines])

  function runCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = command.trim()
    if (!input) return

    const [verb, ...args] = input.split(/\s+/)
    const action = verb.toLowerCase()
    const reference = args[0]?.toUpperCase()
    const target = strideTargets.find(({ id }) => id.toUpperCase() === reference)
    const targetOptions = attackTargets.find(({ id }) => id === target?.id)
    const asset = assets.find(({ address, host }) => address === reference || host.toUpperCase() === reference)
    let response: string[]

    if (action === 'help') {
      response = ['ping | assets | scan every host | list | inspect <TARGET-ID> | select <TARGET-ID>', 'status | phase attack | attack <TARGET-ID> <POINTS: 1 to available>']
    } else if (action === 'ping') {
      if (game.phase !== 'preparation') {
        response = ['Asset discovery is only available during preparation.']
      } else {
        discoverAssets()
        response = [
          'Simulated ping sweep complete: isolated lab subnet 10.24.0.0/16.',
          ...assets.map(({ address, host }) => `${address}  ${host}  ONLINE`),
          'Run "scan <IP>" to check a discovered asset for potential vulnerabilities.',
        ]
      }
    } else if (action === 'assets') {
      const foundAssets = assets.filter(({ id }) => game.discoveredAssets.includes(id))
      response = foundAssets.length
        ? foundAssets.map(({ address, host, service }) => `${address}  ${host}  ${service}`)
        : ['No assets discovered. Run "ping" first.']
    } else if (action === 'scan') {
      if (game.phase !== 'preparation') {
        response = ['Asset scanning is only available during preparation.']
      } else if (!asset || !game.discoveredAssets.includes(asset.id)) {
        response = ['Asset not found in discovery results. Run "ping" and scan a discovered IP or hostname.']
      } else {
        const found = discoverVulnerabilities(asset.id)
        const foundVulnerabilities = found.map((id) => {
          const vulnerability = vulnerabilities.find(({ id: vulnerabilityId }) => vulnerabilityId === id)
          const mitigationTarget = vulnerability && strideTargets.find(({ id: targetId }) => targetId === vulnerability.mitigationTargetId)
          return `${id}  ${vulnerability?.name}  TARGET: ${mitigationTarget?.name}`
        })
        response = [`Scan complete: ${asset.host} (${asset.address}).`, ...foundVulnerabilities, 'Open the unlocked target card or use "list" to review targets.']
      }
    } else if (action === 'list') {
      const foundTargets = attackTargets.filter(({ vulnerabilities: targetVulnerabilities }) => {
        return targetVulnerabilities.every(({ id }) => game.discoveredVulnerabilities.includes(id))
      })
      response = foundTargets.length
        ? foundTargets.map(({ id, name, vulnerabilities: targetVulnerabilities }) => {
          return `${id}  ${name}  [${targetVulnerabilities.map(({ id: vulnerabilityId, attackName }) => `${vulnerabilityId}: ${attackName}`).join('; ')}]`
        })
        : ['No vulnerabilities identified yet. Run "ping", then "scan <IP>" on a discovered asset.']
    } else if (action === 'inspect') {
      response = targetOptions && targetOptions.vulnerabilities.every(({ id }) => game.discoveredVulnerabilities.includes(id))
        ? [
          `${targetOptions.id} / ${targetOptions.name}`,
          ...targetOptions.vulnerabilities.flatMap((vulnerability) => [
            `${vulnerability.id} / ${vulnerability.category}: ${vulnerability.attackName}`,
            vulnerability.summary,
            vulnerability.attackDescription,
          ]),
        ]
        : ['Target not identified. Run "ping", then scan its component before inspecting it.']
    } else if (action === 'select') {
      if (args.length > 1) {
        response = ['Select a target only. Every target has one attack option, even when it has multiple associated findings.']
      } else if (!targetOptions) {
        response = ['Target not found. Use "list" to see identified attack targets.']
      } else if (!targetOptions.vulnerabilities.every(({ id }) => game.discoveredVulnerabilities.includes(id))) {
        response = ['Target not identified yet. Run "ping" and scan its component before selecting it.']
      } else if (game.phase !== 'preparation') {
        response = ['Selection is locked after the preparation phase.']
      } else if (selectedAttackTargetIds.includes(targetOptions.id)) {
        response = [`${targetOptions.name} is already selected. Choose a different target.`]
      } else if (game.selectedAttacks.length >= maxAttackSelections) {
        response = [`Selection limit reached: choose up to ${maxAttackSelections} distinct targets.`]
      } else {
        const selectedVulnerability = targetOptions.vulnerabilities[0]
        if (selectedVulnerability && selectAttack(selectedVulnerability.id)) {
          response = [
            `${targetOptions.name} added as one target-based attack option.`,
            `${game.selectedAttacks.length + 1} of ${maxAttackSelections} target selections used.`,
          ]
        } else {
          response = ['The target could not be added in the current game state.']
        }
      }
    } else if (action === 'status') {
      response = [
        `Phase: ${game.phase}`,
        `Assets discovered: ${game.discoveredAssets.length}`,
        `Vulnerabilities identified: ${game.discoveredVulnerabilities.length}`,
        `Components scanned: ${scannedAssetCount} / ${assets.length}`,
        `Selected targets: ${selectedAttackTargetIds.length ? selectedAttackTargetIds.join(', ') : 'none'}`,
        `Attacks simulated: ${game.attackResults.length}`,
        `Attack effort spent: ${spentAttackEffort} / ${redEffortBudget}`,
        `Effort available for this attack: ${maxAttackPoints}`,
      ]
    } else if (action === 'phase' && args[0]?.toLowerCase() === 'attack') {
      if (game.selectedAttacks.length === 0) {
        response = ['Select at least one briefing before starting the attack phase.']
      } else if (!allAssetsScanned) {
        response = [`Scan every component first (${scannedAssetCount}/${assets.length} scanned).`]
      } else if (beginAttackPhase()) {
        response = ['Attack phase started. Use "attack <TARGET-ID> <POINTS>" to run each local simulation.']
      } else {
        response = ['The attack phase cannot start in the current game state.']
      }
    } else if (action === 'attack') {
      if (game.phase !== 'attack') {
        response = ['Start the attack phase first with "phase attack".']
      } else if (!targetOptions || !selectedAttackTargetIds.includes(targetOptions.id)) {
        response = ['That target is not in the operation plan. Use "status" to review your selections.']
      } else {
        const selectedVulnerabilityId = game.selectedAttacks.find((id) => {
          return vulnerabilities.find(({ id: vulnerabilityId }) => vulnerabilityId === id)?.mitigationTargetId === targetOptions.id
        })
        const attackPoints = Number(args[1])
        const result = args[1] !== undefined && Number.isInteger(attackPoints)
          && attackPoints >= minAttackPoints && attackPoints <= maxAttackPoints
          && selectedVulnerabilityId
          ? resolveAttack(selectedVulnerabilityId, attackPoints)
          : null
        response = result
          ? ['Attack simulation recorded. Outcome is withheld until the round report.', 'Local simulation complete. No external system was contacted.']
          : [`Use "attack ${targetOptions.id} <POINTS>" with ${minAttackPoints} to ${maxAttackPoints} points available for this attack. Spend all remaining effort on the final attack. The target may already have been simulated.`]
      }
    } else {
      response = ['Unknown command. Type "help" for the command list.']
    }

    setLines((current) => [...current, `red@workstation:~$ ${input}`, ...response])
    setCommand('')
  }

  function disableTutorial() {
    localStorage.setItem(redTutorialPreferenceKey, 'true')
    setTutorialOpen(false)
  }

  const currentTarget = activeWindow === 'terminal' ? undefined : strideTargets.find(({ id }) => id === activeWindow)
  const currentTargetOptions = attackTargets.find(({ id }) => id === currentTarget?.id)
  const currentAsset = currentTargetOptions && assets.find(({ id }) => id === currentTargetOptions.vulnerabilities[0]?.assetId)
  const selectedAttackForTarget = currentTargetOptions && game.selectedAttacks.find((id) => {
    return vulnerabilities.find(({ id: vulnerabilityId }) => vulnerabilityId === id)?.mitigationTargetId === currentTargetOptions.id
  })
  const activeTitle = activeWindow === 'terminal'
    ? 'REDTEAM.EXE - Command Terminal'
    : `${currentTarget?.name ?? 'TARGET'} - ATTACK OPTIONS`

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#087e78] font-mono text-sm text-white selection:bg-[#f5d547] selection:text-[#171717]">
      {tutorialOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#003d3a]/80 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="red-tutorial-title" className="w-full max-w-md border-2 border-[#f4f4f4] bg-[#c6c6c6] p-4 text-[#171717] shadow-[6px_6px_0_#003f3c]">
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#555] pb-3">
              <div>
                <p className="text-[9px] font-bold tracking-[0.12em] text-[#a72929]">RED TEAM · QUICK TUTORIAL</p>
                <h2 id="red-tutorial-title" className="mt-1 text-lg font-black text-[#101e55]">Run the isolated attack exercise</h2>
              </div>
              <button type="button" onClick={() => setTutorialOpen(false)} aria-label="Close tutorial" className="flex h-6 w-7 shrink-0 items-center justify-center border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#c6c6c6] text-sm font-black hover:bg-[#e7e7e7]">×</button>
            </div>
            <div className="mt-3 border-b border-[#777] pb-3">
              <p className="text-[9px] font-bold tracking-[0.1em] text-[#101e55]">WHAT TO DO</p>
              <p className="mt-1 text-xs leading-5">Use the terminal to discover assets, scan them for findings, inspect target briefings, and add distinct targets to your plan.</p>
            </div>
            <div className="mt-3">
              <p className="text-[9px] font-bold tracking-[0.1em] text-[#101e55]">GOOD TO KNOW</p>
              <p className="mt-1 text-xs leading-5">This is a local simulation. You can select up to three distinct target-based attack options and must spend the available effort across them before the round ends.</p>
            </div>
            <div className="mt-4 flex flex-wrap justify-between gap-2">
              <button type="button" onClick={disableTutorial} className="border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#c6c6c6] px-3 py-2 text-[10px] font-bold hover:bg-[#dedede]">DISABLE FUTURE TUTORIALS</button>
              <button type="button" onClick={() => setTutorialOpen(false)} className="border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#101e55] px-3 py-2 text-[10px] font-bold text-white hover:bg-[#22398f]">CONTINUE</button>
            </div>
          </section>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col bg-[linear-gradient(135deg,rgba(255,255,255,0.035)_25%,transparent_25%,transparent_50%,rgba(0,0,0,0.035)_50%,rgba(0,0,0,0.035)_75%,transparent_75%)] bg-size-[12px_12px]">
        <header className="flex items-center justify-between border-b-2 border-[#9af2d1] bg-[#075f5b] px-4 py-2 shadow-[0_2px_0_#004b47]">
          <div>
            <h1 className="text-base font-black tracking-[0.12em] text-[#fff3bc]">RED TEAM DESKTOP</h1>
            <p className="text-[10px] text-[#b8e5d3]">THREMOLIA SYSTEMS / TRAINING NODE 04</p>
          </div>
          <div className="text-right text-[10px] leading-4 text-[#d7f5e8]">
            <div>EFFORT: {spentAttackEffort} / {redEffortBudget} USED</div>
            <div>NETWORK: ISOLATED</div>
            <div>HOSTS: {game.discoveredAssets.length}/{assets.length} FOUND</div>
            <div>PHASE: <span className={game.phase === 'attack' ? 'text-[#ffb2a5]' : 'text-[#fff3bc]'}>{game.phase.toUpperCase()}</span></div>
          </div>
        </header>

        <main className="relative min-h-0 flex-1 overflow-hidden p-2 sm:p-3">
          <div className="grid w-full grid-cols-2 gap-1 sm:w-40 sm:grid-cols-2 sm:gap-1">
            {attackTargets.map((targetOption) => {
              const discovered = targetOption.vulnerabilities.every(({ id }) => game.discoveredVulnerabilities.includes(id))
              return (
                <button
                  key={targetOption.id}
                  type="button"
                  onClick={() => setActiveWindow(targetOption.id)}
                  disabled={!discovered}
                  className={`group flex min-h-12 items-center gap-2 border border-transparent p-1 text-left text-[9px] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-16 sm:flex-col sm:justify-center sm:gap-1 sm:p-1 sm:text-center ${discovered ? 'hover:border-red-300 hover:bg-[#ffffff1c]' : 'opacity-50'}`}
                  aria-label={discovered ? `Open ${targetOption.kind.toLowerCase()} attack target ${targetOption.name}` : `Locked ${targetOption.name} attack target`}
                >
                  <span className={`relative flex h-9 w-8 shrink-0 items-center justify-center border-2 border-[#e5e5e5] bg-[#fffdf0] text-[8px] font-black text-[#303030] shadow-[2px_2px_0_#003f3c] sm:h-11 sm:w-9 ${discovered ? '' : 'grayscale'}`}>
                    <span className="absolute inset-x-0 top-0.5 border-y border-[#cc5555] py-0.5 text-center text-[7px] text-[#a72929]">{targetOption.kind === 'BOUNDARY' ? 'ZONE' : 'HOST'}</span>
                    <span className="mt-3 text-[7px] text-[#555]">{discovered ? 'OPEN' : 'LOCK'}</span>
                  </span>
                  <span className="break-all leading-3 drop-shadow">{targetOption.name}</span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setActiveWindow('terminal')}
              className="group flex min-h-16 items-center gap-2 border border-transparent p-2 text-left text-[10px] text-white hover:border-[#b6e9df] hover:bg-[#ffffff1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-21 sm:flex-col sm:justify-center sm:gap-1 sm:text-center"
              aria-label="Open command terminal"
            >
              <span className="flex h-9 w-10 shrink-0 items-center justify-center border-2 border-[#e5e5e5] bg-[#202a35] text-sm font-bold text-[#9eff9b] shadow-[2px_2px_0_#003f3c] sm:h-10 sm:w-12">&gt;_</span>
              <span className="leading-3 drop-shadow">COMMAND<br className="hidden sm:block" /> TERMINAL</span>
            </button>
          </div>

          {activeWindow && (
            <section className="absolute inset-2 flex min-h-0 flex-col border-2 border-[#f4f4f4] bg-[#c6c6c6] p-1 text-[#171717] shadow-[3px_3px_0_#004b47] sm:inset-y-5 sm:left-44 sm:right-6">
              <div className="flex h-7 shrink-0 items-center justify-between bg-[#101e55] px-2 text-xs font-bold text-white">
                <span className="truncate">{activeTitle}</span>
                <button
                  type="button"
                  onClick={() => setActiveWindow(null)}
                  className="ml-2 flex h-5 w-6 shrink-0 items-center justify-center border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#c6c6c6] text-sm font-black leading-none text-black hover:bg-[#e7e7e7] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
                  aria-label="Close window"
                >×</button>
              </div>

              {activeWindow === 'terminal' ? (
                <div className="flex min-h-0 flex-1 flex-col border-2 border-t-[#777] border-l-[#777] border-b-white border-r-white bg-[#101010] p-3 text-[#a8f5a1]">
                  <div className="mb-2 flex shrink-0 items-center justify-between border-b border-[#315238] pb-2 text-[10px] text-[#a1cfa0]">
                    <span>{game.phase === 'preparation' ? 'ATTACK CATALOGUE' : 'ATTACK EXECUTION'}</span>
                    <span>{game.selectedAttacks.length}/{maxAttackSelections} TARGETS</span>
                  </div>
                  <div ref={terminalOutputRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto text-xs leading-5" aria-live="polite">
                    {lines.map((line, index) => <p key={`${index}-${line}`} className={line.startsWith('red@') ? 'text-[#fff3bc]' : ''}>{line}</p>)}
                  </div>
                  <form onSubmit={runCommand} className="mt-2 flex shrink-0 items-center gap-2 border-t border-[#315238] pt-2">
                    <label htmlFor="red-terminal-command" className="shrink-0 text-xs text-[#fff3bc]">&gt;_</label>
                    <input
                      id="red-terminal-command"
                      value={command}
                      onChange={(event) => setCommand(event.target.value)}
                      className="min-w-0 flex-1 bg-transparent text-xs text-[#a8f5a1] outline-none placeholder:text-[#648264]"
                      placeholder="type a command"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button type="submit" className="border border-[#91bd8d] px-2 py-1 text-[10px] text-[#d7f5d3] hover:bg-[#253c29] focus-visible:outline-2 focus-visible:outline-white">ENTER</button>
                  </form>
                  {game.phase === 'preparation' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (beginAttackPhase()) setLines((current) => [...current, 'Attack phase started. Use "attack <TARGET-ID> <POINTS>" to simulate each selected target.'])
                      }}
                      disabled={game.selectedAttacks.length === 0 || !allAssetsScanned}
                      className="mt-2 self-start border border-[#dfb7a9] px-3 py-1.5 text-[10px] font-bold text-[#ffe1d4] enabled:hover:bg-[#4a2925] disabled:opacity-40"
                    >
                      BEGIN ATTACK PHASE
                    </button>
                  )}
                  {game.phase === 'preparation' && !allAssetsScanned && (
                    <p className="mt-1 text-[9px] text-[#ffe1d4]">Scan every component before starting the attack phase ({scannedAssetCount}/{assets.length} scanned).</p>
                  )}
                  {game.phase === 'attack' && <p className="mt-2 shrink-0 border-t border-[#315238] pt-2 text-[10px] text-[#ffe1d4]">{pendingAttacks} attacks left · {spentAttackEffort}/{redEffortBudget} effort used · {minAttackPoints}–{maxAttackPoints} points on this attack. Spend all remaining effort on the final attack.</p>}
                </div>
              ) : currentTargetOptions ? (
                <article className="min-h-0 flex-1 overflow-y-auto border-2 border-t-[#777] border-l-[#777] border-b-white border-r-white bg-[#fffdf5] p-3 sm:p-4">
                  <div className="mx-auto max-w-2xl">
                    <div className="flex items-start justify-between gap-4 border-b-2 border-[#303030] pb-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-[#a72929]">Thremolia attack target / confidential</p>
                        <h2 className="mt-2 text-lg font-black leading-tight sm:text-2xl">{currentTargetOptions.name}</h2>
                      </div>
                    </div>
                    <dl className="my-4 grid grid-cols-[5.5rem_1fr] gap-y-2 text-xs sm:text-sm">
                      <dt className="font-bold">TARGET ID</dt><dd>{currentTargetOptions.id}</dd>
                      <dt className="font-bold">TARGET TYPE</dt><dd>{currentTargetOptions.kind}</dd>
                      <dt className="font-bold">ASSET</dt><dd>{currentAsset?.name}</dd>
                      <dt className="font-bold">MITIGATION</dt><dd>{currentTargetOptions.name}</dd>
                      <dt className="font-bold">HOST</dt><dd>{currentAsset?.host} / {currentAsset?.address}</dd>
                    </dl>
                    <p className="mt-4 text-[10px] font-bold uppercase text-[#a72929]">
                      {selectedAttackForTarget ? 'TARGET IN ATTACK PLAN' : game.phase === 'preparation' ? 'ONE ATTACK OPTION FOR THIS TARGET' : 'ATTACK PLAN LOCKED'}
                    </p>
                    <h3 className="mb-2 mt-4 text-xs font-bold uppercase">Associated vulnerability findings</h3>
                    <div className="mt-2 space-y-3">
                      {currentTargetOptions.vulnerabilities.map((vulnerability) => {
                        return (
                          <section key={vulnerability.id} className="border-l-4 border-[#a72929] bg-[#f2eee4] p-3 text-xs leading-5 sm:text-sm">
                            <p className="text-[10px] font-bold uppercase text-[#a72929]">{vulnerability.id} · {vulnerability.category}</p>
                            <h3 className="mt-1 font-bold">{vulnerability.attackName}</h3>
                            <p className="mt-2">{vulnerability.summary}</p>
                            <p className="mt-2 text-[#444]">{vulnerability.attackDescription}</p>
                          </section>
                        )
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const attackOption = currentTargetOptions.vulnerabilities[0]
                        if (attackOption && selectAttack(attackOption.id)) {
                          setLines((current) => [...current, `red@workstation:~$ select ${currentTargetOptions.id}`, `${currentTargetOptions.name} added as one target-based attack option.`, `${game.selectedAttacks.length + 1} of ${maxAttackSelections} target selections used.`])
                        }
                        setActiveWindow('terminal')
                      }}
                      disabled={!currentTargetOptions.vulnerabilities.every(({ id }) => game.discoveredVulnerabilities.includes(id)) || Boolean(selectedAttackForTarget) || game.phase !== 'preparation' || game.selectedAttacks.length >= maxAttackSelections}
                      className="mt-5 border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#c6c6c6] px-3 py-2 text-xs font-bold enabled:hover:bg-[#dedede] disabled:opacity-50"
                    >
                      {selectedAttackForTarget ? 'TARGET IN ATTACK PLAN' : game.phase === 'preparation' ? 'SELECT TARGET ATTACK' : 'ATTACK PLAN LOCKED'}
                    </button>
                  </div>
                </article>
              ) : null}
            </section>
          )}
        </main>
      </div>

      <footer className="z-10 flex h-11 shrink-0 items-center gap-2 border-t-2 border-white bg-[#c6c6c6] px-2 text-[#111] shadow-[0_-2px_0_#777]">
        <button type="button" onClick={() => setActiveWindow('terminal')} className="flex h-7 items-center gap-2 border-2 border-t-white border-l-white border-b-[#555] border-r-[#555] bg-[#c6c6c6] px-2 text-xs font-black hover:bg-[#e4e4e4]">
          <span className="text-[#a72929]">T</span> START
        </button>
        {activeWindow && (
          <button type="button" onClick={() => setActiveWindow(activeWindow)} className="flex h-7 min-w-0 max-w-48 items-center border-2 border-t-[#777] border-l-[#777] border-b-white border-r-white bg-[#b5b5b5] px-2 text-[10px] font-bold">
            <span className="truncate">{activeTitle}</span>
          </button>
        )}
        <div className="ml-auto flex h-7 items-center gap-2 border-2 border-t-[#777] border-l-[#777] border-b-white border-r-white px-2 text-[10px]">
          <span className="h-2 w-2 rounded-full bg-[#168644]" /> LOCAL
        </div>
      </footer>
    </div>
  )
}