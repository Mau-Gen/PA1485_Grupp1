import { useState, type ReactNode } from 'react'
import { assets, getAccuratelyAssessedTargets, getDetectedFindings, getStrideHintCost, isValidBoundaryLine, maxAttackSelections, minimumAttackEffort, strideCategories, strideTargets, teamEffortBudget, trustBoundaries, vulnerabilities, type AssetId, type BoundaryId, type BoundaryLine, type StrideCategory, type StrideTargetId, type VulnerabilityId } from './gameData'
import { GameContext, type AttackResult, type GameState } from './gameContext'

function emptyMitigations(): Record<StrideTargetId, number> {
  return Object.fromEntries(strideTargets.map(({ id }) => [id, 0])) as Record<StrideTargetId, number>
}

function clearStrideAssessments(): Record<string, 'threat' | 'clear'> {
  return Object.fromEntries(strideTargets.flatMap(({ id }) => strideCategories.map(({ id: category }) => [`${id}:${category}`, 'clear']))) as Record<string, 'threat' | 'clear'>
}

function createInitialGame(): GameState {
  return {
    phase: 'preparation',
    stage: 'blue',
    identifiedAssets: [],
    identifiedBoundaries: [],
    boundaryLines: {},
    strideAssessments: clearStrideAssessments(),
    confirmedStrideTargets: [],
    revealedStrideHints: [],
    hintPenaltyPoints: 0,
    identifiedFindings: [],
    mitigationPoints: emptyMitigations(),
    blueScore: 0,
    redScore: 0,
    discoveredAssets: [],
    discoveredVulnerabilities: [],
    selectedAttacks: [],
    attackResults: [],
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState(createInitialGame)
  const hasCompleteDiagram = game.identifiedAssets.length === assets.length
    && game.identifiedBoundaries.length === trustBoundaries.length
  const availableMitigationEffort = teamEffortBudget - game.hintPenaltyPoints
  const mitigationEffortSpent = strideTargets.reduce((sum, { id }) => sum + game.mitigationPoints[id], 0)
  const accuratelyAssessedTargets = getAccuratelyAssessedTargets(game.strideAssessments)
  const surfacedFindings = getDetectedFindings(game.strideAssessments)
  const hasConfirmedFindings = surfacedFindings.every(({ id }) => game.identifiedFindings.includes(id))
  const canLockDefenses = strideTargets.every(({ id }) => game.confirmedStrideTargets.includes(id))
    && game.identifiedAssets.length === assets.length
    && game.identifiedBoundaries.length === trustBoundaries.length
    && strideTargets.every(({ id }) => Number.isInteger(game.mitigationPoints[id])
      && (accuratelyAssessedTargets.has(id) || game.mitigationPoints[id] === 0))
    && hasConfirmedFindings
    && mitigationEffortSpent === availableMitigationEffort
    && game.stage === 'blue'
    && game.phase === 'preparation'

  function identifyAsset(assetId: AssetId) {
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.identifiedAssets.includes(assetId)
      || current.identifiedBoundaries.length > 0
      ? current
      : { ...current, identifiedAssets: [...current.identifiedAssets, assetId] })
  }

  function identifyBoundary(boundaryId: BoundaryId, line: BoundaryLine) {
    if (!isValidBoundaryLine(boundaryId, line)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.identifiedBoundaries.includes(boundaryId)
      || current.identifiedAssets.length !== assets.length
      ? current
      : {
        ...current,
        identifiedBoundaries: [...current.identifiedBoundaries, boundaryId],
        boundaryLines: { ...current.boundaryLines, [boundaryId]: line },
      })
  }

  function assessStride(targetId: StrideTargetId, category: StrideCategory, assessment: 'threat' | 'clear') {
    const key = `${targetId}:${category}`
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.confirmedStrideTargets.includes(targetId)
      ? current
      : { ...current, strideAssessments: { ...current.strideAssessments, [key]: assessment } })
  }

  function showStrideHint(targetId: StrideTargetId) {
    const hintCost = getStrideHintCost(targetId)
    if (!strideTargets.some(({ id }) => id === targetId)
      || game.phase !== 'preparation' || game.stage !== 'blue'
      || game.confirmedStrideTargets.includes(targetId)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.confirmedStrideTargets.includes(targetId)
      || current.hintPenaltyPoints + hintCost > teamEffortBudget
      ? current
      : {
        ...current,
        hintPenaltyPoints: current.hintPenaltyPoints + hintCost,
        revealedStrideHints: current.revealedStrideHints.includes(targetId)
          ? current.revealedStrideHints
          : [...current.revealedStrideHints, targetId],
      })
  }

  function confirmStride(targetId: StrideTargetId) {
    if (!hasCompleteDiagram
      || !strideTargets.some(({ id }) => id === targetId)
      || game.confirmedStrideTargets.includes(targetId)
      || game.phase !== 'preparation'
      || game.stage !== 'blue') return false
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.confirmedStrideTargets.includes(targetId)
      ? current
      : (() => {
        const findings = getDetectedFindings(current.strideAssessments)
          .filter(({ targetId: findingTargetId }) => findingTargetId === targetId)
          .map(({ id }) => id)
        return {
          ...current,
          confirmedStrideTargets: [...current.confirmedStrideTargets, targetId],
          identifiedFindings: [...new Set([...current.identifiedFindings, ...findings])],
        }
      })())
    return true
  }

  function redoStride() {
    if (game.confirmedStrideTargets.length === 0 || game.phase !== 'preparation' || game.stage !== 'blue') return false
    setGame((current) => ({
      ...current,
      strideAssessments: clearStrideAssessments(),
      confirmedStrideTargets: [],
      identifiedFindings: [],
      mitigationPoints: emptyMitigations(),
    }))
    return true
  }

  function redoStrideTarget(targetId: StrideTargetId) {
    if (!strideTargets.some(({ id }) => id === targetId)
      || !game.confirmedStrideTargets.includes(targetId)
      || game.phase !== 'preparation'
      || game.stage !== 'blue') return false
    setGame((current) => current.phase !== 'preparation'
      || current.stage !== 'blue'
      || !current.confirmedStrideTargets.includes(targetId)
      ? current
      : {
        ...current,
        strideAssessments: {
          ...current.strideAssessments,
          ...Object.fromEntries(strideCategories.map(({ id: category }) => [
            `${targetId}:${category}`,
            'clear',
          ])),
        },
        confirmedStrideTargets: current.confirmedStrideTargets.filter((id) => id !== targetId),
        identifiedFindings: current.identifiedFindings.filter((id) => id !== targetId),
        mitigationPoints: { ...current.mitigationPoints, [targetId]: 0 },
      })
    return true
  }

  function setMitigationPoints(targetId: StrideTargetId, points: number) {
    if (!strideTargets.some(({ id }) => id === targetId)
      || !Number.isInteger(points) || points < 0 || points > availableMitigationEffort
      || !game.confirmedStrideTargets.includes(targetId)
      || !game.identifiedFindings.includes(targetId)
      || !accuratelyAssessedTargets.has(targetId)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || !current.confirmedStrideTargets.includes(targetId)
      || !getAccuratelyAssessedTargets(current.strideAssessments).has(targetId)
      ? current
      : (() => {
        const spent = strideTargets.reduce((sum, { id }) => {
          return sum + (id === targetId ? points : current.mitigationPoints[id])
        }, 0)
        return spent > teamEffortBudget - current.hintPenaltyPoints
          ? current
          : { ...current, mitigationPoints: { ...current.mitigationPoints, [targetId]: points } }
      })())
  }

  function lockDefenses() {
    if (!canLockDefenses) return false
    setGame((current) => ({ ...current, stage: 'red' }))
    return true
  }

  function discoverAssets() {
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'red'
      ? current
      : { ...current, discoveredAssets: assets.map(({ id }) => id) })
  }

  function discoverVulnerabilities(assetId: AssetId) {
    const found = vulnerabilities.filter(({ assetId: id }) => id === assetId).map(({ id }) => id)
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'red'
      || !current.discoveredAssets.includes(assetId)
      ? current
      : { ...current, discoveredVulnerabilities: [...new Set([...current.discoveredVulnerabilities, ...found])] })
    return found
  }

  function selectAttack(vulnerabilityId: VulnerabilityId) {
    if (game.phase !== 'preparation' || game.stage !== 'red'
      || !game.discoveredVulnerabilities.includes(vulnerabilityId)
      || game.selectedAttacks.includes(vulnerabilityId)
      || game.selectedAttacks.length >= maxAttackSelections) return false
    setGame({ ...game, selectedAttacks: [...game.selectedAttacks, vulnerabilityId] })
    return true
  }

  function beginAttackPhase() {
    if (game.stage !== 'red' || game.phase !== 'preparation' || game.selectedAttacks.length === 0) return false
    setGame((current) => ({ ...current, phase: 'attack' }))
    return true
  }

  function resolveAttack(vulnerabilityId: VulnerabilityId, attackPoints: number) {
    const vulnerability = vulnerabilities.find(({ id }) => id === vulnerabilityId)
    const spentAttackEffort = game.attackResults.reduce((sum, result) => sum + result.attackPoints, 0)
    const pendingAttacks = game.selectedAttacks.length - game.attackResults.length
    const reservedEffort = Math.max(0, pendingAttacks - 1) * minimumAttackEffort
    const maxAttackPoints = teamEffortBudget - spentAttackEffort - reservedEffort
    const minAttackPoints = pendingAttacks === 1
      ? teamEffortBudget - spentAttackEffort
      : minimumAttackEffort
    if (!vulnerability || game.phase !== 'attack' || !game.selectedAttacks.includes(vulnerabilityId)
      || game.attackResults.some(({ vulnerabilityId: id }) => id === vulnerabilityId)
      || !Number.isInteger(attackPoints) || attackPoints < minAttackPoints || attackPoints > maxAttackPoints) return null

    const defensePoints = game.mitigationPoints[vulnerability.assetId] + game.mitigationPoints[vulnerability.boundaryId]
    const pointsAwarded = Math.abs(attackPoints - defensePoints)
    const result: AttackResult = {
      vulnerabilityId,
      status: attackPoints > defensePoints ? 'red' : attackPoints < defensePoints ? 'blue' : 'draw',
      attackPoints,
      defensePoints,
      pointsAwarded,
    }
    setGame((current) => {
      const attackResults = [...current.attackResults, result]
      return {
        ...current,
        attackResults,
        blueScore: result.status === 'blue' ? current.blueScore + pointsAwarded : current.blueScore,
        redScore: result.status === 'red' ? current.redScore + pointsAwarded : current.redScore,
        phase: attackResults.length === current.selectedAttacks.length ? 'complete' : current.phase,
      }
    })
    return result
  }

  function resetGame() {
    setGame(createInitialGame())
  }

  return (
    <GameContext.Provider value={{
      game,
      canLockDefenses,
      availableMitigationEffort,
      identifyAsset,
      identifyBoundary,
      assessStride,
      showStrideHint,
      confirmStride,
      redoStride,
      redoStrideTarget,
      setMitigationPoints,
      lockDefenses,
      discoverAssets,
      discoverVulnerabilities,
      selectAttack,
      beginAttackPhase,
      resolveAttack,
      resetGame,
    }}>
      {children}
    </GameContext.Provider>
  )
}