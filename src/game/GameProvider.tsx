import { useState, type ReactNode } from 'react'
import { assets, blueEffortBudget, getAccuratelyAssessedTargets, getDetectedVulnerabilities, getMitigationTargets, getStrideHintCost, getThreatMultiplier, getUnattackedMitigationBonus, isValidBoundaryLine, maxAttackSelections, minimumAttackEffort, redEffortBudget, strideCategories, strideRedoEffortCost, strideTargets, trustBoundaries, vulnerabilities, type AssetId, type BoundaryId, type BoundaryLine, type StrideCategory, type StrideTargetId, type VulnerabilityId } from './gameData'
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
    redoPenaltyPoints: 0,
    identifiedVulnerabilities: [],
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
  const availableMitigationEffort = blueEffortBudget - game.hintPenaltyPoints - game.redoPenaltyPoints
  const mitigationTargets = getMitigationTargets(game.confirmedStrideTargets, game.strideAssessments)
  const mitigationEffortSpent = strideTargets.reduce((sum, { id }) => sum + game.mitigationPoints[id], 0)
  const surfacedVulnerabilities = getDetectedVulnerabilities(game.strideAssessments)
  const hasConfirmedVulnerabilities = surfacedVulnerabilities.every(({ vulnerabilityIds }) => {
    return vulnerabilityIds.every((id) => game.identifiedVulnerabilities.includes(id))
  })
  const canLockDefenses = strideTargets.every(({ id }) => game.confirmedStrideTargets.includes(id))
    && game.identifiedAssets.length === assets.length
    && game.identifiedBoundaries.length === trustBoundaries.length
    && strideTargets.every(({ id }) => Number.isInteger(game.mitigationPoints[id])
      && game.mitigationPoints[id] >= 0
      && (mitigationTargets.includes(id) || game.mitigationPoints[id] === 0))
    && hasConfirmedVulnerabilities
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
    if (!strideTargets.some(({ id }) => id === targetId)
      || game.phase !== 'preparation' || game.stage !== 'blue'
      || game.confirmedStrideTargets.includes(targetId)
      || game.revealedStrideHints.includes(targetId)) return
    setGame((current) => {
      const hintCost = getStrideHintCost(current.revealedStrideHints.length)
      return current.phase !== 'preparation' || current.stage !== 'blue'
        || current.confirmedStrideTargets.includes(targetId)
        || current.revealedStrideHints.includes(targetId)
        || current.hintPenaltyPoints + current.redoPenaltyPoints + hintCost > blueEffortBudget
        ? current
        : {
          ...current,
          hintPenaltyPoints: current.hintPenaltyPoints + hintCost,
          revealedStrideHints: [...current.revealedStrideHints, targetId],
        }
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
        const vulnerabilities = getDetectedVulnerabilities(current.strideAssessments)
          .filter(({ targetId: vulnerabilityTargetId }) => vulnerabilityTargetId === targetId)
          .flatMap(({ vulnerabilityIds }) => vulnerabilityIds)
        return {
          ...current,
          confirmedStrideTargets: [...current.confirmedStrideTargets, targetId],
          identifiedVulnerabilities: [...new Set([...current.identifiedVulnerabilities, ...vulnerabilities])],
        }
      })())
    return true
  }

  function redoStride() {
    const accurateTargets = getAccuratelyAssessedTargets(game.strideAssessments)
    const failedTargets = game.confirmedStrideTargets.filter((targetId) => !accurateTargets.has(targetId))
    if (failedTargets.length === 0 || game.phase !== 'preparation' || game.stage !== 'blue') return false
    const redoCost = failedTargets.length * strideRedoEffortCost
    if (game.hintPenaltyPoints + game.redoPenaltyPoints + redoCost > blueEffortBudget) return false
    setGame((current) => {
      const currentAccurateTargets = getAccuratelyAssessedTargets(current.strideAssessments)
      const currentFailedTargets = current.confirmedStrideTargets.filter((targetId) => !currentAccurateTargets.has(targetId))
      const currentRedoCost = currentFailedTargets.length * strideRedoEffortCost
      if (current.phase !== 'preparation' || current.stage !== 'blue'
        || currentFailedTargets.length === 0
        || current.hintPenaltyPoints + current.redoPenaltyPoints + currentRedoCost > blueEffortBudget) return current
      const failedTargetIds = new Set(currentFailedTargets)
      const remainingTargets = current.confirmedStrideTargets.filter((id) => !failedTargetIds.has(id))
      const currentMitigationTargets = getMitigationTargets(remainingTargets, current.strideAssessments)
      return {
        ...current,
        strideAssessments: {
          ...current.strideAssessments,
          ...Object.fromEntries(currentFailedTargets.flatMap((targetId) => strideCategories.map(({ id: category }) => [
            `${targetId}:${category}`,
            'clear',
          ]))),
        },
        confirmedStrideTargets: remainingTargets,
        identifiedVulnerabilities: [...new Set(getDetectedVulnerabilities(current.strideAssessments)
          .filter(({ targetId }) => remainingTargets.includes(targetId))
          .flatMap(({ vulnerabilityIds }) => vulnerabilityIds))],
        mitigationPoints: strideTargets.reduce((points, { id }) => {
          points[id] = currentMitigationTargets.includes(id) ? current.mitigationPoints[id] : 0
          return points
        }, emptyMitigations()),
        redoPenaltyPoints: current.redoPenaltyPoints + currentRedoCost,
      }
    })
    return true
  }

  function redoStrideTarget(targetId: StrideTargetId) {
    if (!strideTargets.some(({ id }) => id === targetId)
      || !game.confirmedStrideTargets.includes(targetId)
      || game.phase !== 'preparation'
      || game.stage !== 'blue'
      || game.hintPenaltyPoints + game.redoPenaltyPoints + strideRedoEffortCost > blueEffortBudget) return false
    setGame((current) => {
      if (current.phase !== 'preparation' || current.stage !== 'blue'
        || !current.confirmedStrideTargets.includes(targetId)
        || current.hintPenaltyPoints + current.redoPenaltyPoints + strideRedoEffortCost > blueEffortBudget) return current
      const remainingTargets = current.confirmedStrideTargets.filter((id) => id !== targetId)
      const identifiedVulnerabilities = [...new Set(getDetectedVulnerabilities(current.strideAssessments)
        .filter(({ targetId: vulnerabilityTargetId }) => remainingTargets.includes(vulnerabilityTargetId))
        .flatMap(({ vulnerabilityIds }) => vulnerabilityIds))]
      const currentMitigationTargets = getMitigationTargets(remainingTargets, current.strideAssessments)
      const mitigationPoints = strideTargets.reduce((points, { id }) => {
        points[id] = currentMitigationTargets.includes(id) ? current.mitigationPoints[id] : 0
        return points
      }, emptyMitigations())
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
        identifiedVulnerabilities,
        mitigationPoints,
        redoPenaltyPoints: current.redoPenaltyPoints + strideRedoEffortCost,
      }
    })
    return true
  }

  function setMitigationPoints(targetId: StrideTargetId, points: number) {
    if (!strideTargets.some(({ id }) => id === targetId)
      || !Number.isInteger(points) || points < 0 || points > availableMitigationEffort
      || !mitigationTargets.includes(targetId)) return
    setGame((current) => current.phase !== 'preparation' || current.stage !== 'blue'
      || !getMitigationTargets(current.confirmedStrideTargets, current.strideAssessments).includes(targetId)
      ? current
      : (() => {
        const spent = strideTargets.reduce((sum, { id }) => {
          return sum + (id === targetId ? points : current.mitigationPoints[id])
        }, 0)
        return spent > blueEffortBudget - current.hintPenaltyPoints - current.redoPenaltyPoints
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
    const vulnerability = vulnerabilities.find(({ id }) => id === vulnerabilityId)
    const selectedTargetIds = game.selectedAttacks.flatMap((selectedId) => {
      const selectedVulnerability = vulnerabilities.find(({ id }) => id === selectedId)
      return selectedVulnerability ? [selectedVulnerability.mitigationTargetId] : []
    })
    if (game.phase !== 'preparation' || game.stage !== 'red'
      || !vulnerability
      || !game.discoveredVulnerabilities.includes(vulnerabilityId)
      || game.selectedAttacks.includes(vulnerabilityId)
      || selectedTargetIds.includes(vulnerability.mitigationTargetId)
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

    const defensePoints = game.mitigationPoints[vulnerability.mitigationTargetId]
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
      const unattackedMitigationBonus = isRoundComplete
        ? getUnattackedMitigationBonus(attackResults.map(({ vulnerabilityId }) => vulnerabilityId), current.mitigationPoints)
        : 0
      return {
        ...current,
        attackResults,
        blueScore: current.blueScore
          + (result.status === 'blue' ? result.pointsAwarded : 0)
          + unattackedMitigationBonus,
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