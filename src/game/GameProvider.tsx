import { useState, type ReactNode } from 'react'
import { assets, blueEffortBudget, getDetectedFindings, getStrideHintCost, getThreatMultiplier, getUndetectedMitigationAwards, isValidBoundaryLine, maxAttackSelections, minimumAttackEffort, redEffortBudget, strideCategories, strideTargets, trustBoundaries, vulnerabilities, type AssetId, type BoundaryId, type BoundaryLine, type StrideCategory, type StrideTargetId, type VulnerabilityId } from './gameData'
import { GameContext, type AttackResult, type GameState } from './gameContext'

function emptyMitigations(): Record<VulnerabilityId, number> {
  return Object.fromEntries(vulnerabilities.map(({ id }) => [id, 0])) as Record<VulnerabilityId, number>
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
  const availableMitigationEffort = blueEffortBudget - game.hintPenaltyPoints
  const mitigationEffortSpent = vulnerabilities.reduce((sum, { id }) => sum + game.mitigationPoints[id], 0)
  const surfacedFindings = getDetectedFindings(game.strideAssessments)
  const hasConfirmedFindings = surfacedFindings.every(({ vulnerabilityIds }) => {
    return vulnerabilityIds.every((id) => game.identifiedFindings.includes(id))
  })
  const canLockDefenses = strideTargets.every(({ id }) => game.confirmedStrideTargets.includes(id))
    && game.identifiedAssets.length === assets.length
    && game.identifiedBoundaries.length === trustBoundaries.length
    && vulnerabilities.every(({ id }) => Number.isInteger(game.mitigationPoints[id])
      && game.mitigationPoints[id] >= 0
      && (game.identifiedFindings.includes(id) || game.mitigationPoints[id] === 0))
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
      || game.confirmedStrideTargets.includes(targetId)
      || game.revealedStrideHints.includes(targetId)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || current.confirmedStrideTargets.includes(targetId)
      || current.revealedStrideHints.includes(targetId)
      || current.hintPenaltyPoints + hintCost > blueEffortBudget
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
    const findings = getDetectedFindings(game.strideAssessments)
      .filter(({ targetId: findingTargetId }) => findingTargetId === targetId)
      .flatMap(({ vulnerabilityIds }) => vulnerabilityIds)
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
    setGame((current) => {
      if (current.phase !== 'preparation' || current.stage !== 'blue'
        || !current.confirmedStrideTargets.includes(targetId)) return current
      const findingIds = getDetectedFindings(current.strideAssessments)
        .filter(({ targetId: findingTargetId }) => findingTargetId === targetId)
        .flatMap(({ vulnerabilityIds }) => vulnerabilityIds)
      return {
        ...current,
        strideAssessments: {
          ...current.strideAssessments,
          ...Object.fromEntries(strideCategories.map(({ id: category }) => [
            `${targetId}:${category}`,
            'clear',
          ])),
        },
        confirmedStrideTargets: current.confirmedStrideTargets.filter((id) => id !== targetId),
        identifiedFindings: current.identifiedFindings.filter((id) => !findingIds.includes(id)),
        mitigationPoints: Object.fromEntries(
          Object.entries(current.mitigationPoints).filter(([id]) => !findingIds.includes(id as VulnerabilityId)),
        ),
      }
    })
    return true
  }

  function setMitigationPoints(vulnerabilityId: VulnerabilityId, points: number) {
    if (!vulnerabilities.some(({ id }) => id === vulnerabilityId)
      || !Number.isInteger(points) || points < 0 || points > availableMitigationEffort
      || !game.identifiedFindings.includes(vulnerabilityId)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || !current.identifiedFindings.includes(vulnerabilityId)
      ? current
      : (() => {
        const spent = vulnerabilities.reduce((sum, { id }) => {
          return sum + (id === vulnerabilityId ? points : current.mitigationPoints[id])
        }, 0)
        return spent > blueEffortBudget - current.hintPenaltyPoints
          ? current
          : { ...current, mitigationPoints: { ...current.mitigationPoints, [vulnerabilityId]: points } }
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
    if (game.stage !== 'red' || game.phase !== 'preparation'
      || game.selectedAttacks.length === 0
      || vulnerabilities.some(({ id }) => !game.discoveredVulnerabilities.includes(id))) return false
    setGame((current) => ({ ...current, phase: 'attack' }))
    return true
  }

  function resolveAttack(vulnerabilityId: VulnerabilityId, attackPoints: number) {
    const vulnerability = vulnerabilities.find(({ id }) => id === vulnerabilityId)
    const spentAttackEffort = game.attackResults.reduce((sum, result) => sum + result.attackPoints, 0)
    const pendingAttacks = game.selectedAttacks.length - game.attackResults.length
    const reservedEffort = Math.max(0, pendingAttacks - 1) * minimumAttackEffort
    const maxAttackPoints = redEffortBudget - spentAttackEffort - reservedEffort
    const minAttackPoints = pendingAttacks === 1
      ? redEffortBudget - spentAttackEffort
      : minimumAttackEffort
    if (!vulnerability || game.phase !== 'attack' || !game.selectedAttacks.includes(vulnerabilityId)
      || game.attackResults.some(({ vulnerabilityId: id }) => id === vulnerabilityId)
      || !Number.isInteger(attackPoints) || attackPoints < minAttackPoints || attackPoints > maxAttackPoints) return null

    const defensePoints = game.mitigationPoints[vulnerabilityId]
    const multiplier = getThreatMultiplier(vulnerability.severity)
    const result: AttackResult = {
      vulnerabilityId,
      status: attackPoints > defensePoints ? 'red' : attackPoints < defensePoints ? 'blue' : 'draw',
      attackPoints,
      defensePoints,
      multiplier,
      pointsAwarded: attackPoints === defensePoints ? 0 : Math.abs(attackPoints - defensePoints) * multiplier,
    }
    setGame((current) => {
      const attackResults = [...current.attackResults, result]
      const isRoundComplete = attackResults.length === current.selectedAttacks.length
      const attackedAssets = new Set(current.selectedAttacks.flatMap((id) => {
        const selectedVulnerability = vulnerabilities.find(({ id: vulnerabilityId }) => vulnerabilityId === id)
        return selectedVulnerability ? [selectedVulnerability.assetId] : []
      }))
      const undetectedMitigationBonus = isRoundComplete
        ? getUndetectedMitigationAwards(current.identifiedFindings, current.mitigationPoints, attackedAssets)
          .reduce((sum, award) => sum + award.pointsAwarded, 0)
        : 0
      return {
        ...current,
        attackResults,
        blueScore: current.blueScore
          + (result.status === 'blue' ? result.pointsAwarded : 0)
          + undetectedMitigationBonus,
        redScore: result.status === 'red' ? current.redScore + result.pointsAwarded : current.redScore,
        phase: isRoundComplete ? 'complete' : current.phase,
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