import { createContext } from 'react'
import type { AssetId, BoundaryId, BoundaryLine, StrideCategory, StrideTargetId, VulnerabilityId } from './gameData'

export type GamePhase = 'preparation' | 'attack' | 'complete'
export type GameStage = 'blue' | 'red'

export type AttackResult = {
  vulnerabilityId: VulnerabilityId
  status: 'blue' | 'red' | 'draw'
  attackPoints: number
  defensePoints: number
  pointsAwarded: number
}

export type GameState = {
  phase: GamePhase
  stage: GameStage
  identifiedAssets: AssetId[]
  identifiedBoundaries: BoundaryId[]
  boundaryLines: Partial<Record<BoundaryId, BoundaryLine>>
  strideAssessments: Record<string, 'threat' | 'clear'>
  strideLocked: boolean
  identifiedVulnerabilities: VulnerabilityId[]
  mitigationPoints: Record<StrideTargetId, number>
  blueScore: number
  redScore: number
  discoveredAssets: AssetId[]
  discoveredVulnerabilities: VulnerabilityId[]
  selectedAttacks: VulnerabilityId[]
  attackResults: AttackResult[]
}

export type GameContextValue = {
  game: GameState
  canConfirmStride: boolean
  canLockDefenses: boolean
  identifyAsset: (assetId: AssetId) => void
  identifyBoundary: (boundaryId: BoundaryId, line: BoundaryLine) => void
  assessStride: (targetId: StrideTargetId, category: StrideCategory, assessment: 'threat' | 'clear') => void
  confirmStride: () => boolean
  redoStride: () => boolean
  confirmVulnerability: (vulnerabilityId: VulnerabilityId) => void
  setMitigationPoints: (targetId: StrideTargetId, points: number) => void
  lockDefenses: () => boolean
  discoverAssets: () => void
  discoverVulnerabilities: (assetId: AssetId) => VulnerabilityId[]
  selectAttack: (vulnerabilityId: VulnerabilityId) => boolean
  beginAttackPhase: () => boolean
  resolveAttack: (vulnerabilityId: VulnerabilityId, attackPoints: number) => AttackResult | null
  resetGame: () => void
}

export const GameContext = createContext<GameContextValue | null>(null)