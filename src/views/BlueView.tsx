import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGame } from '../game/useGame'
import {
  assets,
  boundaryDrawingZones,
  componentNotes,
  getAccuratelyAssessedTargets,
  getDetectedFindings,
  getExpectedThreatCategories,
  getStrideHint,
  getStrideHintCost,
  getThreatMultiplier,
  isValidBoundaryLine,
  strideCategories,
  strideTargets,
  trustBoundaries,
  vulnerabilities,
  type AssetId,
  type BoundaryId,
  type BoundaryLine,
  type DiagramPoint,
  type StrideTargetId,
  type VulnerabilityId,
} from '../game/gameData'

type BlueStep = 'components' | 'boundaries' | 'stride' | 'effort'

const diagramAreas: Record<AssetId, { left: string; top: string; width: string; height: string }> = {
  checkout: { left: '26%', top: '40.8%', width: '17%', height: '18.4%' },
  'cold-chain': { left: '43%', top: '11.7%', width: '18%', height: '18.3%' },
  inventory: { left: '50%', top: '53.3%', width: '18%', height: '18.4%' },
  loyalty: { left: '76%', top: '53.3%', width: '18%', height: '18.4%' },
}

const steps: { id: BlueStep; label: string }[] = [
  { id: 'components', label: 'Components' },
  { id: 'boundaries', label: 'Boundaries' },
  { id: 'stride', label: 'Threats & findings' },
  { id: 'effort', label: 'Effort' },
]

const tutorialPreferenceKey = 'thremolia-tutorial-disabled'

const tutorialContent: Record<BlueStep, { title: string; whatToDo: string; goodToKnow: string }> = {
  components: {
    title: 'Map the components',
    whatToDo: 'Select a component brief, then click its matching area on the DFD.',
    goodToKnow: 'Every component must be placed before you can continue.',
  },
  boundaries: {
    title: 'Draw the trust boundaries',
    whatToDo: 'Select a boundary brief, then draw a line inside its assigned box.',
    goodToKnow: 'Both ends must be inside the box and the line must be at least 30 units long.',
  },
  stride: {
    title: 'Assess threats and findings',
    whatToDo: 'Select each component or boundary, review all six STRIDE categories, then confirm its findings.',
    goodToKnow: 'Clear is selected by default. An accurate assessment reveals findings and allows mitigation.',
  },
  effort: {
    title: 'Allocate mitigation effort',
    whatToDo: 'Select a verified target and assign effort points to defend it.',
    goodToKnow: 'Only accurately assessed targets can receive mitigation. Spend the available effort before locking defenses.',
  },
}

export default function BlueView() {
  const navigate = useNavigate()
  const {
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
  } = useGame()
  const [step, setStep] = useState<BlueStep>('components')
  const [activeNote, setActiveNote] = useState<AssetId | null>(null)
  const [activeBoundary, setActiveBoundary] = useState<BoundaryId | null>(null)
  const [drawingStart, setDrawingStart] = useState<DiagramPoint | null>(null)
  const [drawingPreview, setDrawingPreview] = useState<BoundaryLine | null>(null)
  const [activeTarget, setActiveTarget] = useState<StrideTargetId>(strideTargets[0].id)
  const [activeTargetFindingIndex, setActiveTargetFindingIndex] = useState(0)
  const [activeMitigationFinding, setActiveMitigationFinding] = useState<VulnerabilityId>(vulnerabilities[0].id)
  const [infoPageOpen, setInfoPageOpen] = useState(false)
  const [tutorialDisabled, setTutorialDisabled] = useState(() => {
    return localStorage.getItem(tutorialPreferenceKey) === 'true'
  })
  const [tutorialStep, setTutorialStep] = useState<BlueStep | null>(null)
  const [feedback, setFeedback] = useState('SELECT A COMPONENT BRIEF, THEN CLICK ITS DFD AREA')

  const detectedFindings = getDetectedFindings(game.strideAssessments)
  const accuratelyAssessedTargets = getAccuratelyAssessedTargets(game.strideAssessments)
  const mitigationEffortSpent = vulnerabilities.reduce((sum, { id }) => sum + game.mitigationPoints[id], 0)
  const confirmedTargetCount = game.confirmedStrideTargets.length
  const activeTargetDetails = strideTargets.find(({ id }) => id === activeTarget) ?? strideTargets[0]
  const activeTargetIndex = strideTargets.findIndex(({ id }) => id === activeTarget)
  const activeTargetDescription = activeTargetDetails.kind === 'COMPONENT'
    ? componentNotes.find(({ assetId }) => assetId === activeTargetDetails.id as AssetId)?.description
    : trustBoundaries.find(({ id }) => id === activeTargetDetails.id as BoundaryId)?.description
  const threatenedCategories = strideCategories.filter(({ id }) => {
    return game.strideAssessments[`${activeTarget}:${id}`] === 'threat'
  })
  const activeTargetLocated = activeTargetDetails.kind === 'COMPONENT'
    ? game.identifiedAssets.includes(activeTargetDetails.id as AssetId)
    : game.identifiedBoundaries.includes(activeTargetDetails.id as BoundaryId)
  const activeTargetReviewed = strideCategories.filter(({ id }) => {
    return Boolean(game.strideAssessments[`${activeTargetDetails.id}:${id}`])
  }).length
  const activeTargetExpectedThreats = getExpectedThreatCategories(activeTarget)
  const activeTargetThreatCount = activeTargetExpectedThreats.length
  const activeTargetHintCost = getStrideHintCost(activeTarget)
  const activeTargetConfirmed = game.confirmedStrideTargets.includes(activeTarget)
  const activeTargetFinding = detectedFindings.find(({ targetId }) => targetId === activeTarget)
  const activeTargetVulnerabilities = activeTargetFinding
    ? vulnerabilities.filter(({ id }) => activeTargetFinding.vulnerabilityIds.includes(id))
    : []
  const activeTargetVulnerability = activeTargetVulnerabilities[activeTargetFindingIndex]
  const activeTargetVulnerabilityAsset = activeTargetVulnerability
    ? assets.find(({ id }) => id === activeTargetVulnerability.assetId)
    : undefined
  const allDetectedFindingsConfirmed = detectedFindings.every(({ vulnerabilityIds }) => {
    return vulnerabilityIds.every((id) => game.identifiedFindings.includes(id))
  })
  const mitigationFindings = vulnerabilities.filter(({ id }) => game.identifiedFindings.includes(id))
  const activeMitigationVulnerability = vulnerabilities.find(({ id }) => id === activeMitigationFinding) ?? vulnerabilities[0]
  const activeMitigationIndex = mitigationFindings.findIndex(({ id }) => id === activeMitigationVulnerability.id)
  const activeMitigationEffort = game.mitigationPoints[activeMitigationVulnerability.id]
  const activeTutorial = tutorialStep ? tutorialContent[tutorialStep] : null

  function showTutorial(stepId: BlueStep) {
    if (!tutorialDisabled) setTutorialStep(stepId)
  }

  function disableTutorial() {
    localStorage.setItem(tutorialPreferenceKey, 'true')
    setTutorialDisabled(true)
    setTutorialStep(null)
  }

  function handleIdentifyAsset(assetId: AssetId) {
    const asset = assets.find(({ id }) => id === assetId)
    if (!asset) return
    if (game.identifiedAssets.includes(assetId)) {
      setFeedback(`${asset.name.toUpperCase()} ALREADY ON THE DFD`)
    } else if (activeNote !== assetId) {
      setFeedback('SELECT THE MATCHING COMPONENT BRIEF FIRST')
    } else {
      identifyAsset(assetId)
      setActiveNote(null)
      setFeedback(`${asset.name.toUpperCase()} ADDED TO THE DFD`)
    }
  }

  function getDiagramPoint(event: ReactPointerEvent<SVGSVGElement>): DiagramPoint {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1000, ((event.clientX - bounds.left) / bounds.width) * 1000)),
      y: Math.max(0, Math.min(600, ((event.clientY - bounds.top) / bounds.height) * 600)),
    }
  }

  function handleBoundaryPointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (!activeBoundary || game.identifiedBoundaries.includes(activeBoundary)) {
      setFeedback('SELECT AN UNDRAWN TRUST BOUNDARY BRIEF FIRST')
      return
    }
    event.preventDefault()
    const point = getDiagramPoint(event)
    setDrawingStart(point)
    setDrawingPreview({ start: point, end: point })
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handleBoundaryPointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    if (!drawingStart) return
    setDrawingPreview({ start: drawingStart, end: getDiagramPoint(event) })
  }

  function handleBoundaryPointerUp(event: ReactPointerEvent<SVGSVGElement>) {
    if (!drawingStart || !activeBoundary) return
    const line = { start: drawingStart, end: getDiagramPoint(event) }
    const boundary = trustBoundaries.find(({ id }) => id === activeBoundary)
    setDrawingStart(null)
    setDrawingPreview(null)
    if (!isValidBoundaryLine(activeBoundary, line)) {
      setFeedback('WRONG BOX FOR THIS BOUNDARY, OR LINE TOO SHORT · TRY AGAIN')
      return
    }
    identifyBoundary(activeBoundary, line)
    setActiveBoundary(null)
    if (boundary) setFeedback(`${boundary.name.toUpperCase()} BOUNDARY DRAWN`)
  }

  function advanceToBoundaries() {
    if (game.identifiedAssets.length === assets.length) {
      setStep('boundaries')
      showTutorial('boundaries')
      setFeedback('SELECT A TRUST BOUNDARY BRIEF, THEN DRAW INSIDE A BOX')
    }
  }

  function advanceToThreatModel() {
    if (game.identifiedBoundaries.length === trustBoundaries.length) {
      setStep('stride')
      showTutorial('stride')
      setInfoPageOpen(true)
      setFeedback('SELECT ONE COMPONENT OR BOUNDARY TO ASSESS')
    }
  }

  function confirmTargetFindings() {
    if (confirmStride(activeTarget)) {
      const result = accuratelyAssessedTargets.has(activeTarget) ? 'ASSESSMENT CORRECT' : 'ASSESSMENT INCORRECT'
      setFeedback(`${activeTargetDetails.name.toUpperCase()} · ${result}`)
    }
  }

  function handleRedoStride() {
    if (redoStride()) {
      setStep('stride')
      setActiveTarget(strideTargets[0].id)
      setActiveTargetFindingIndex(0)
      setInfoPageOpen(true)
      setFeedback('ASSESS EACH COMPONENT AND BOUNDARY AGAIN')
    }
  }

  function advanceToEffort() {
    setStep('effort')
    showTutorial('effort')
  }

  function handleRedoSelectedStride() {
    if (redoStrideTarget(activeTarget)) {
      setFeedback(`${activeTargetDetails.name.toUpperCase()} THREAT MODEL RESET`)
    }
  }

  function handleLockDefenses() {
    if (lockDefenses()) navigate('/red')
  }

  function selectTarget(targetId: StrideTargetId) {
    setActiveTarget(targetId)
    setActiveTargetFindingIndex(0)
    if (step === 'stride') setInfoPageOpen(true)
    const target = strideTargets.find(({ id }) => id === targetId)
    if (target) {
      setFeedback(`${target.name.toUpperCase()} SELECTED`)
      const relatedFinding = vulnerabilities.find(({ id, assetId, boundaryId }) => {
        return (assetId === targetId || boundaryId === targetId) && game.identifiedFindings.includes(id)
      })
      if (step === 'effort' && relatedFinding) setActiveMitigationFinding(relatedFinding.id)
    }
  }

  function moveTargetFinding(direction: -1 | 1) {
    const nextIndex = activeTargetFindingIndex + direction
    if (nextIndex < 0 || nextIndex >= activeTargetVulnerabilities.length) return
    setActiveTargetFindingIndex(nextIndex)
  }

  function selectMitigationFinding(vulnerabilityId: VulnerabilityId) {
    setActiveMitigationFinding(vulnerabilityId)
  }

  function moveInfoPage(direction: -1 | 1) {
    const nextTarget = strideTargets[activeTargetIndex + direction]
    if (!nextTarget) return
    setActiveTarget(nextTarget.id)
    setFeedback(`${nextTarget.name.toUpperCase()} SELECTED`)
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#18251f] text-[#f4efdf]">
      {activeTutorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101713]/75 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="tutorial-title" className="w-full max-w-md border-2 border-[#d6c18d] bg-[#202d28] p-4 text-[#f4efdf] shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">TUTORIAL · {tutorialStep?.toUpperCase()}</p>
                <h2 id="tutorial-title" className="mt-1 text-lg font-bold text-[#f2e8ca]">{activeTutorial.title}</h2>
              </div>
              <button type="button" onClick={() => setTutorialStep(null)} aria-label="Close tutorial" className="shrink-0 border border-[#8c9a8b] px-2 py-1 text-xs text-[#d0d8ce] hover:bg-[#34483b]">×</button>
            </div>
            <div className="mt-3 border-t border-[#5f7065] pt-3">
              <p className="font-mono text-[9px] tracking-[0.1em] text-[#c7b78b]">WHAT TO DO</p>
              <p className="mt-1 text-sm leading-5 text-[#d0d8ce]">{activeTutorial.whatToDo}</p>
            </div>
            <div className="mt-3 border-t border-[#5f7065] pt-3">
              <p className="font-mono text-[9px] tracking-[0.1em] text-[#c7b78b]">GOOD TO KNOW</p>
              <p className="mt-1 text-sm leading-5 text-[#f0dca8]">{activeTutorial.goodToKnow}</p>
            </div>
            <div className="mt-4 flex flex-wrap justify-between gap-2">
              <button type="button" onClick={disableTutorial} className="border border-[#e3a99a] px-3 py-2 text-[10px] font-bold text-[#ffe0d7] hover:bg-[#633d35]">DISABLE FUTURE TUTORIALS</button>
              <button type="button" onClick={() => setTutorialStep(null)} className="border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[10px] font-bold text-[#1e2b23] hover:bg-[#f0dfad]">CONTINUE</button>
            </div>
          </section>
        </div>
      )}
      <header className="flex shrink-0 items-center justify-between border-b-4 border-[#826342] bg-[#202c25] px-3 py-2 sm:px-6">
        <div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#b9a879]">THREMOLIA / SUPERMARKET SECURITY REVIEW / ROOM 04</p>
          <h1 className="mt-1 text-lg font-bold text-[#f2e8ca] sm:text-xl">Blue Team · DFD workshop</h1>
        </div>
        <div className="flex items-center gap-3 font-mono sm:gap-5">
          <div className="text-right">
            <p className="text-[10px] text-[#b9a879]">COMPONENTS</p>
            <p className="text-lg font-bold text-[#f2e8ca]">{game.identifiedAssets.length}<span className="text-[#9ca79a]"> / {assets.length}</span></p>
          </div>
          <div className="border-l border-[#697468] pl-3 text-right sm:pl-5">
            <p className="text-[10px] text-[#b9a879]">EFFORT USED</p>
            <p className="text-lg font-bold text-[#f2e8ca]">{mitigationEffortSpent}<span className="text-[#9ca79a]"> / {availableMitigationEffort}</span></p>
            <p className="text-[8px] text-[#b9a879]">HINT COST: {game.hintPenaltyPoints}</p>
          </div>
        </div>
      </header>

      <main className="blue-play-main grid min-h-0 flex-1 grid-rows-[minmax(190px,0.82fr)_minmax(0,1.18fr)] gap-2 overflow-hidden bg-[radial-gradient(ellipse_at_top,#465247_0%,#25352d_54%,#17231e_100%)] p-2 sm:gap-3 sm:p-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(390px,0.9fr)] lg:grid-rows-1">
        <section className="blue-dfd flex min-h-0 min-w-0 flex-col rounded-[2rem_2rem_0.75rem_0.75rem] border-2 border-[#87968c] bg-[linear-gradient(110deg,#465d5d,#314a4c_35%,#465d5d_72%,#283e42)] p-2 shadow-[0_8px_20px_rgba(0,0,0,0.3)] sm:rounded-[3.5rem_3.5rem_1rem_1rem] sm:p-3">
          <div className="mb-1 flex shrink-0 items-center justify-between px-2 font-mono text-[9px] tracking-[0.1em] text-[#e0d2a9] sm:text-[10px]">
            <span>SUPERMARKET DATA FLOW DIAGRAM / WORKING COPY</span>
            <span>REV 01</span>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center border-4 border-[#ddd4bd] bg-[#eee9d9] shadow-[0_4px_8px_rgba(0,0,0,0.25)]">
            <div className="relative aspect-[5/3] max-h-full w-full text-[#29332e]">
              <svg viewBox="0 0 1000 600" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <pattern id="blue-dfd-grid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#b8b7a8" strokeWidth="1" opacity="0.3" />
                  </pattern>
                  <marker id="blue-dfd-arrow" markerWidth="9" markerHeight="9" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 z" fill="#586b60" />
                  </marker>
                </defs>
                <rect width="1000" height="600" fill="url(#blue-dfd-grid)" />
                <text x="38" y="45" fill="#7a7b6d" fontSize="12" fontFamily="monospace">CUSTOMERS / EXTERNAL SERVICES</text>
                <text x="330" y="45" fill="#7a7b6d" fontSize="12" fontFamily="monospace">NORTHSTAR MARKET SYSTEMS</text>
                <circle cx="125" cy="300" r="55" fill="#f5f1e5" stroke="#586b60" strokeWidth="3" />
                <text x="125" y="305" textAnchor="middle" fill="#37473f" fontSize="14" fontFamily="monospace">CUSTOMER</text>
                <rect x="260" y="245" width="170" height="110" rx="9" fill="#f8f4e8" stroke="#586b60" strokeWidth="3" />
                <text x="345" y="290" textAnchor="middle" fill="#37473f" fontSize="10" fontFamily="monospace">{game.identifiedAssets.includes('checkout') ? assets[0].name.toUpperCase() : 'UNIDENTIFIED COMPONENT'}</text>
                <text x="345" y="316" textAnchor="middle" fill="#657166" fontSize="11" fontFamily="monospace">{game.identifiedAssets.includes('checkout') ? assets[0].address : 'CLICK AREA TO IDENTIFY'}</text>
                <rect x="430" y="70" width="180" height="110" rx="9" fill="#f8f4e8" stroke="#586b60" strokeWidth="3" />
                <text x="520" y="115" textAnchor="middle" fill="#37473f" fontSize="10" fontFamily="monospace">{game.identifiedAssets.includes('cold-chain') ? assets[1].name.toUpperCase() : 'UNIDENTIFIED COMPONENT'}</text>
                <text x="520" y="141" textAnchor="middle" fill="#657166" fontSize="11" fontFamily="monospace">{game.identifiedAssets.includes('cold-chain') ? assets[1].address : 'CLICK AREA TO IDENTIFY'}</text>
                <rect x="500" y="320" width="180" height="110" rx="9" fill="#f8f4e8" stroke="#586b60" strokeWidth="3" />
                <text x="590" y="365" textAnchor="middle" fill="#37473f" fontSize="10" fontFamily="monospace">{game.identifiedAssets.includes('inventory') ? assets[2].name.toUpperCase() : 'UNIDENTIFIED COMPONENT'}</text>
                <text x="590" y="391" textAnchor="middle" fill="#657166" fontSize="11" fontFamily="monospace">{game.identifiedAssets.includes('inventory') ? assets[2].address : 'CLICK AREA TO IDENTIFY'}</text>
                <path d="M760 320 H940 V430 H760 Z" fill="#f8f4e8" stroke="#586b60" strokeWidth="3" />
                <path d="M760 337 H940 M760 413 H940" stroke="#586b60" strokeWidth="2" />
                <text x="850" y="375" textAnchor="middle" fill="#37473f" fontSize="9" fontFamily="monospace">{game.identifiedAssets.includes('loyalty') ? assets[3].name.toUpperCase() : 'UNIDENTIFIED COMPONENT'}</text>
                <text x="850" y="397" textAnchor="middle" fill="#657166" fontSize="10" fontFamily="monospace">{game.identifiedAssets.includes('loyalty') ? assets[3].address : 'CLICK AREA TO IDENTIFY'}</text>
                <rect x="770" y="85" width="160" height="75" rx="9" fill="#f5f1e5" stroke="#8b8067" strokeWidth="2" />
                <text x="850" y="117" textAnchor="middle" fill="#5b594c" fontSize="12" fontFamily="monospace">PAYMENT PROVIDER</text>
                <text x="850" y="138" textAnchor="middle" fill="#777466" fontSize="10" fontFamily="monospace">EXTERNAL ENTITY</text>
                {step === 'boundaries' && trustBoundaries.map(({ id }) => {
                  const { x, y, width, height } = boundaryDrawingZones[id]
                  return (
                    <g key={id} pointerEvents="none">
                      <rect
                        x={x}
                        y={y}
                        width={width}
                        height={height}
                        rx="5"
                        fill="#d3d5d2"
                        fillOpacity="0.82"
                        stroke="#747b76"
                        strokeWidth="2"
                        strokeDasharray="7 5"
                      />
                      <text
                        x={x + width / 2}
                        y={y + height / 2 + 4}
                        textAnchor="middle"
                        fill="#3c423e"
                        fontSize="11"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        DRAW ZONE
                      </text>
                    </g>
                  )
                })}
                <path d="M180 300 H260" fill="none" stroke="#586b60" strokeWidth="3" markerEnd="url(#blue-dfd-arrow)" />
                <path d="M430 300 H465 V375 H500" fill="none" stroke="#586b60" strokeWidth="3" markerEnd="url(#blue-dfd-arrow)" />
                <path d="M680 375 H760" fill="none" stroke="#586b60" strokeWidth="3" markerEnd="url(#blue-dfd-arrow)" />
                <path d="M345 245 V215 H520 V180" fill="none" stroke="#7d8174" strokeWidth="2" strokeDasharray="7 6" markerEnd="url(#blue-dfd-arrow)" />
                <path d="M430 260 L770 145" fill="none" stroke="#586b60" strokeWidth="2" markerEnd="url(#blue-dfd-arrow)" />
                <path d="M320 125 H430" fill="none" stroke="#586b60" strokeWidth="2" markerEnd="url(#blue-dfd-arrow)" />
                <text x="220" y="235" textAnchor="middle" textLength="145" lengthAdjust="spacingAndGlyphs" fill="#59695e" fontSize="13" fontFamily="monospace">Scanned items · totals</text>
                <text x="520" y="60" textAnchor="middle" textLength="180" lengthAdjust="spacingAndGlyphs" fill="#59695e" fontSize="13" fontFamily="monospace">Temperature readings · alerts</text>
                <text x="590" y="452" textAnchor="middle" textLength="170" lengthAdjust="spacingAndGlyphs" fill="#59695e" fontSize="13" fontFamily="monospace">Sales · reorder quantities</text>
                <text x="850" y="452" textAnchor="middle" textLength="200" lengthAdjust="spacingAndGlyphs" fill="#59695e" fontSize="13" fontFamily="monospace">Member benefits · purchase history</text>
                {trustBoundaries.map(({ id }) => {
                  const line = game.boundaryLines[id]
                  if (!line) return null
                  const path = `M${line.start.x} ${line.start.y} L${line.end.x} ${line.end.y}`
                  const isSelected = activeTarget === id
                  const canSelect = step === 'stride' || step === 'effort'
                  return (
                    <g key={id}>
                      <path
                        d={path}
                        fill="none"
                        stroke={isSelected ? '#e4be55' : '#aa674e'}
                        strokeWidth={isSelected ? '7' : '5'}
                        strokeDasharray="3 7"
                        strokeLinecap="round"
                      />
                      {canSelect && (
                        <path
                          d={path}
                          fill="none"
                          stroke="transparent"
                          strokeWidth="24"
                          strokeLinecap="round"
                          pointerEvents="stroke"
                          onClick={() => selectTarget(id)}
                          style={{ cursor: 'pointer' }}
                        />
                      )}
                    </g>
                  )
                })}
              </svg>

              {assets.map((asset) => {
                const isIdentified = game.identifiedAssets.includes(asset.id)
                const area = diagramAreas[asset.id]
                const isSelectable = step === 'stride' || step === 'effort'
                const isActive = isSelectable && activeTarget === asset.id
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      if (step === 'components') handleIdentifyAsset(asset.id)
                      else if (isSelectable) selectTarget(asset.id)
                    }}
                    disabled={step === 'components' ? isIdentified : !isSelectable || !isIdentified}
                    style={area}
                    aria-label={isIdentified ? `Select ${asset.name} on DFD` : `DFD component area ${asset.location}`}
                    aria-pressed={isSelectable ? isActive : undefined}
                    className={`absolute z-10 rounded-[9px] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#18251f] disabled:cursor-default ${isActive ? 'bg-[#e4be55]/20 ring-2 ring-inset ring-[#e4be55]' : 'enabled:hover:bg-[#e4be55]/15'}`}
                  >
                  </button>
                )
              })}

              {step === 'boundaries' && (
                <svg
                  viewBox="0 0 1000 600"
                  role="img"
                  aria-label={activeBoundary ? `Draw the ${trustBoundaries.find(({ id }) => id === activeBoundary)?.name} boundary inside its assigned box` : 'Select a trust boundary brief before drawing inside a box'}
                  className="absolute inset-0 z-30 h-full w-full touch-none cursor-crosshair"
                  onPointerDown={handleBoundaryPointerDown}
                  onPointerMove={handleBoundaryPointerMove}
                  onPointerUp={handleBoundaryPointerUp}
                  onPointerCancel={() => {
                    setDrawingStart(null)
                    setDrawingPreview(null)
                  }}
                >
                  <rect width="1000" height="600" fill="transparent" pointerEvents="all" />
                  {drawingPreview && (
                    <line
                      x1={drawingPreview.start.x}
                      y1={drawingPreview.start.y}
                      x2={drawingPreview.end.x}
                      y2={drawingPreview.end.y}
                      stroke="#e4be55"
                      strokeWidth="6"
                      strokeDasharray="8 8"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                </svg>
              )}

              {step === 'stride' && infoPageOpen && (
                <section className="absolute left-1/2 top-1/2 z-40 max-h-[90%] w-[calc(100%-1rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto border-2 border-[#d6c18d] bg-[#202d28]/95 p-2 text-[#f4efdf] shadow-[0_8px_24px_rgba(0,0,0,0.55)] sm:p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">{activeTargetDetails.kind} · {activeTargetIndex + 1} / {strideTargets.length}</p>
                      <h2 className="mt-1 text-base font-bold text-[#f2e8ca]">{activeTargetDetails.name}</h2>
                    </div>
                    <button type="button" onClick={() => setInfoPageOpen(false)} aria-label="Close DFD information" className="shrink-0 border border-[#8c9a8b] px-2 py-1 text-xs text-[#d0d8ce] hover:bg-[#34483b]">×</button>
                  </div>
                  <div className="mt-2 border-t border-[#5f7065] pt-2">
                    <p className="font-mono text-[9px] tracking-[0.1em] text-[#c7b78b]">DESCRIPTION FROM HEAD OFFICE</p>
                    <p className="mt-1 text-xs leading-6 text-[#d0d8ce] sm:text-sm">{activeTargetDescription}</p>
                  </div>
                  <div className="mt-2 border-t border-[#5f7065] pt-2">
                    <p className="font-mono text-[9px] tracking-[0.1em] text-[#c7b78b]">STRIDE THREATS MARKED</p>
                    {threatenedCategories.length ? (
                      <ul className="mt-1 space-y-1">
                        {threatenedCategories.map(({ id, prompt }) => (
                          <li key={id} className="text-xs leading-5 text-[#f0dca8] sm:text-sm"><span className="font-bold">{id}</span> · {prompt}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-[#aebaae]">No threat categories marked yet.</p>
                    )}
                  </div>
                  <div className="mt-2 flex justify-between gap-2 border-t border-[#5f7065] pt-2">
                    <button type="button" onClick={() => moveInfoPage(-1)} disabled={activeTargetIndex === 0} className="border border-[#8c9a8b] px-2 py-1 font-mono text-[9px] text-[#d0d8ce] enabled:hover:bg-[#34483b] disabled:opacity-40">PREVIOUS</button>
                    <button type="button" onClick={() => moveInfoPage(1)} disabled={activeTargetIndex === strideTargets.length - 1} className="border border-[#8c9a8b] px-2 py-1 font-mono text-[9px] text-[#d0d8ce] enabled:hover:bg-[#34483b] disabled:opacity-40">NEXT TARGET</button>
                  </div>
                </section>
              )}
            </div>
          </div>
          <div className="mt-1 flex shrink-0 items-center justify-between gap-2 px-2 font-mono text-[9px] text-[#f0dcb4] sm:text-[10px]">
            <span className="truncate">{feedback}</span>
            <span className="shrink-0">{step.toUpperCase()}</span>
          </div>
        </section>

        <section className="blue-workflow flex min-h-0 min-w-0 flex-col border border-[#87968c] bg-[#202d28]/95 p-2 sm:p-3">
          <nav aria-label="Blue team sequence" className="grid shrink-0 grid-cols-4 border-b border-[#5f7065] pb-2">
            {steps.map((item, index) => {
              const isCurrent = item.id === step
              const isComplete = steps.findIndex(({ id }) => id === step) > index
              return (
                <div key={item.id} className={`min-w-0 truncate border-b-2 px-1 pb-1 text-center font-mono text-[9px] sm:text-[10px] ${isCurrent ? 'border-[#e4be55] text-[#fff1b8]' : isComplete ? 'border-[#80aa83] text-[#a9d19f]' : 'border-transparent text-[#9eaa9f]'}`}>
                  <span className="mr-1">{isComplete ? '✓' : `0${index + 1}`}</span>{item.label}
                </div>
              )
            })}
          </nav>

          <div className="mt-2 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
            {step === 'components' && (
              <>
                <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">STEP 1 / 4 · DFD COMPONENTS</p>
                    <h2 className="text-base font-bold text-[#f0e8d3]">Select a brief, then place its component</h2>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#c7b78b]">{game.identifiedAssets.length}/{assets.length}</span>
                </div>
                <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto">
                  {componentNotes.map((note) => {
                    const isIdentified = game.identifiedAssets.includes(note.assetId)
                    const isActive = activeNote === note.assetId
                    const asset = assets.find(({ id }) => id === note.assetId)
                    return (
                      <button
                        key={note.assetId}
                        type="button"
                        onClick={() => {
                          setActiveNote(isActive ? null : note.assetId)
                          setFeedback(isActive ? 'SELECT A COMPONENT BRIEF, THEN CLICK ITS DFD AREA' : 'COMPONENT BRIEF SELECTED · CLICK ITS DFD AREA')
                        }}
                        disabled={isIdentified}
                        aria-pressed={isActive}
                        className={`min-h-0 border p-2 text-left ${isIdentified ? 'border-[#95aa89] bg-[#d9e0c8] text-[#303329]' : isActive ? 'border-[#e4be55] bg-[#fff1b8] text-[#303329] ring-2 ring-[#e4be55]/40' : 'border-[#58685f] bg-[#17231f] hover:border-[#c9bd8d]'}`}
                      >
                        <span className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold text-[#b9a879]">
                          <span>{note.subject}</span><span>{isIdentified ? 'PLACED' : 'BRIEF'}</span>
                        </span>
                        <span className={`blue-brief-description mt-1 block text-xs leading-5 sm:text-sm ${isIdentified || isActive ? '' : 'text-[#d0d8ce]'}`}>{note.note}</span>
                        {isIdentified && <span className="mt-1 block truncate font-mono text-[9px] font-bold uppercase text-[#3d6947]">{asset?.name} placed</span>}
                      </button>
                    )
                  })}
                </div>
                <button type="button" onClick={advanceToBoundaries} disabled={game.identifiedAssets.length !== assets.length} className="mt-2 shrink-0 border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[11px] font-bold text-[#1e2b23] enabled:hover:bg-[#f0dfad] disabled:opacity-40">
                  CONTINUE TO TRUST BOUNDARIES
                </button>
              </>
            )}

            {step === 'boundaries' && (
              <>
                <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">STEP 2 / 4 · TRUST BOUNDARIES</p>
                    <h2 className="text-base font-bold text-[#f0e8d3]">Select a brief, then draw inside its assigned box</h2>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#c7b78b]">{game.identifiedBoundaries.length}/{trustBoundaries.length}</span>
                </div>
                <p className="mb-2 shrink-0 text-[10px] leading-5 text-[#b6c0b3]">Draw a line at least 30 units long with both ends inside one box. Each boundary is only accepted in its assigned draw zone.</p>
                <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto">
                  {trustBoundaries.map((boundary) => {
                    const isDrawn = game.identifiedBoundaries.includes(boundary.id)
                    const isActive = activeBoundary === boundary.id
                    return (
                      <button
                        key={boundary.id}
                        type="button"
                        onClick={() => {
                          setActiveBoundary(isActive ? null : boundary.id)
                          setFeedback(isActive ? 'SELECT A TRUST BOUNDARY BRIEF, THEN DRAW INSIDE A BOX' : 'BOUNDARY SELECTED · DRAW INSIDE ITS ASSIGNED BOX')
                        }}
                        disabled={isDrawn}
                        aria-pressed={isActive}
                        className={`min-h-0 border p-2 text-left ${isDrawn ? 'border-[#95aa89] bg-[#d9e0c8] text-[#303329]' : isActive ? 'border-[#e4be55] bg-[#fff1b8] text-[#303329] ring-2 ring-[#e4be55]/40' : 'border-[#58685f] bg-[#17231f] hover:border-[#c9bd8d]'}`}
                      >
                        <span className={`block truncate font-mono text-[10px] font-bold ${isDrawn || isActive ? 'text-[#766745]' : 'text-[#b9a879]'}`}>{boundary.name}</span>
                        <span className={`blue-brief-description mt-1 block text-xs leading-5 sm:text-sm ${isDrawn || isActive ? '' : 'text-[#d0d8ce]'}`}>{boundary.detail}</span>
                        {isDrawn && <span className="mt-1 block font-mono text-[9px] font-bold uppercase text-[#3d6947]">Boundary drawn</span>}
                      </button>
                    )
                  })}
                </div>
                <button type="button" onClick={advanceToThreatModel} disabled={game.identifiedBoundaries.length !== trustBoundaries.length} className="mt-2 shrink-0 border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[11px] font-bold text-[#1e2b23] enabled:hover:bg-[#f0dfad] disabled:opacity-40">
                  CONTINUE TO THREAT MODELLING
                </button>
              </>
            )}

            {step === 'stride' && (
              <>
                <div className="mb-1 flex shrink-0 items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">STEP 3 / 4 · STRIDE THREAT MODEL</p>
                    <h2 className="text-base font-bold text-[#f0e8d3]">Assess and confirm each target separately</h2>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#c7b78b]">{confirmedTargetCount}/{strideTargets.length} TARGETS CONFIRMED</span>
                </div>
                <p className="mb-2 shrink-0 text-xs leading-5 text-[#b6c0b3] sm:text-sm">Clear is selected by default. Review each target’s STRIDE categories and confirm its findings separately.</p>
                <div className="blue-target-choices grid shrink-0 grid-cols-2 gap-2 xl:grid-cols-4">
                  {strideTargets.map((target) => {
                    const isActive = activeTarget === target.id
                    const isConfirmed = game.confirmedStrideTargets.includes(target.id)
                    const targetStatusClass = isConfirmed
                      ? accuratelyAssessedTargets.has(target.id)
                        ? 'border-[#66866b] bg-[#253b2d] text-[#c5e0bb]'
                        : 'border-[#b78070] bg-[#4a2925] text-[#ffe0d7]'
                      : isActive
                        ? 'border-[#e4be55] bg-[#fff1b8] text-[#303329]'
                        : 'border-[#58685f] bg-[#17231f] text-[#d0d8ce] hover:border-[#c9bd8d]'
                    const hintUsed = game.revealedStrideHints.includes(target.id)
                    return (
                      <button key={target.id} type="button" onClick={() => selectTarget(target.id)} aria-pressed={isActive} className={`min-w-0 border p-2 text-left ${targetStatusClass}`}>
                        <span className="block truncate font-mono text-[8px] text-[#b9a879]">{target.kind}</span>
                        <span className="block truncate text-[10px] font-semibold">{isConfirmed ? '✓ ' : ''}{target.name}</span>
                        <span className="block truncate font-mono text-[9px]">{isConfirmed ? accuratelyAssessedTargets.has(target.id) ? 'ASSESSMENT CORRECT' : 'ASSESSMENT INCORRECT' : `ASSOCIATED THREATS: ${getExpectedThreatCategories(target.id).length}`}</span>
                        <span className={`block truncate font-mono text-[8px] ${hintUsed ? 'font-bold text-[#f0dca8]' : ''}`}>{hintUsed ? 'HINT USED' : 'HINT NOT USED'}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="mt-1 flex shrink-0 items-center justify-between gap-2 border-b border-[#5f7065] pb-1">
                  <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-[#f1ead8]">{activeTargetDetails.name}</h3>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-[9px] text-[#b9a879]">{activeTargetReviewed}/{strideCategories.length} REVIEWED · {activeTargetThreatCount} EXPECTED</span>
                    {!activeTargetConfirmed && activeTargetLocated && (
                      <button type="button" onClick={() => showStrideHint(activeTarget)} disabled={game.revealedStrideHints.includes(activeTarget) || activeTargetHintCost > availableMitigationEffort} className="shrink-0 border border-[#c7b78b] px-2 py-1 font-mono text-[9px] text-[#e4d7b4] enabled:hover:bg-[#34483b] disabled:opacity-40">
                        {game.revealedStrideHints.includes(activeTarget) ? 'HINT USED' : `HINT${activeTargetHintCost === 0 ? ' · FREE' : ` · ${activeTargetHintCost} PTS`}`}
                      </button>
                    )}
                  </div>
                </div>
                {game.revealedStrideHints.includes(activeTarget) && (
                  <p className="mt-1 shrink-0 border border-[#8d805e] bg-[#2b3428] px-2 py-1 text-xs leading-5 text-[#f0dca8]">
                    HINT · {getStrideHint(activeTarget)}
                  </p>
                )}
                {!activeTargetLocated ? (
                  <p className="py-3 text-xs text-[#b6c0b3]">Place this target on the DFD before assessing it.</p>
                ) : activeTargetConfirmed ? (
                  activeTargetFinding ? (
                    <article className="blue-finding-card mt-2 flex min-h-0 flex-1 flex-col justify-between overflow-y-auto border border-[#66866b] bg-[#17231f] p-3">
                      {activeTargetVulnerability && (
                        <>
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-mono text-[9px] text-[#b9a879]">{activeTargetVulnerability.id} · {activeTargetDetails.name}</p>
                                <h3 className="mt-1 text-xs font-bold leading-5 text-[#f1ead8] sm:text-sm">{activeTargetVulnerability.name}</h3>
                              </div>
                              <span className="shrink-0 border border-[#b78070] px-1.5 py-1 font-mono text-[9px] text-[#f0b7a7]">{activeTargetVulnerability.severity.toUpperCase()} · ×{getThreatMultiplier(activeTargetVulnerability.severity)}</span>
                            </div>
                            <p className="mt-2 text-[10px] font-bold text-[#d9c98f]">{activeTargetVulnerability.category} · {activeTargetVulnerabilityAsset?.name}</p>
                            <p className="blue-finding-context mt-1 text-xs leading-5 text-[#c4cec4] sm:text-sm">{activeTargetVulnerability.summary}</p>
                            <p className="mt-2 text-[10px] leading-4 text-[#a9d19f]">ASSESSMENT CORRECT · FINDING {activeTargetFindingIndex + 1} OF {activeTargetVulnerabilities.length}</p>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#526559] pt-2">
                            <button type="button" onClick={() => moveTargetFinding(-1)} disabled={activeTargetFindingIndex === 0} className="border border-[#697468] px-2 py-1 font-mono text-[9px] enabled:hover:bg-[#34483b] disabled:opacity-40">PREVIOUS FINDING</button>
                            <span className="font-mono text-[9px] text-[#b9a879]">{activeTargetFindingIndex + 1}/{activeTargetVulnerabilities.length}</span>
                            <button type="button" onClick={() => moveTargetFinding(1)} disabled={activeTargetFindingIndex >= activeTargetVulnerabilities.length - 1} className="border border-[#697468] px-2 py-1 font-mono text-[9px] enabled:hover:bg-[#34483b] disabled:opacity-40">NEXT FINDING</button>
                          </div>
                        </>
                      )}
                    </article>
                  ) : activeTargetVulnerabilities.length > 0 ? (
                    <p className="mt-2 min-h-0 flex-1 py-3 text-sm leading-5 text-[#b6c0b3]">No findings surfaced for this target. Recheck its STRIDE answers; only an accurate assessment reveals findings and allows mitigation.</p>
                  ) : (
                    <p className="mt-2 min-h-0 flex-1 py-3 text-sm leading-5 text-[#b6c0b3]">No findings are modeled for this target. Its STRIDE assessment is confirmed without additional findings.</p>
                  )
                ) : (
                  <>
                    <div className="blue-stride-categories mt-1 grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto xl:grid-cols-2">
                      {strideCategories.map((category) => {
                        const assessment = game.strideAssessments[`${activeTargetDetails.id}:${category.id}`]
                        return (
                          <article key={category.id} className="blue-stride-card flex min-w-0 items-center justify-between gap-2 border border-[#58685f] bg-[#17231f] p-2">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-bold text-[#e7e1d2]">{category.id}</span>
                              <span className="blue-stride-prompt block text-[11px] leading-5 text-[#aebaae] sm:text-xs">{category.prompt}</span>
                            </span>
                            <span className="flex shrink-0 gap-1">
                              <button type="button" onClick={() => assessStride(activeTargetDetails.id, category.id, 'threat')} aria-label={`${category.id}: Threat`} aria-pressed={assessment === 'threat'} className={`shrink-0 whitespace-nowrap border px-2 py-1.5 font-mono text-[9px] ${assessment === 'threat' ? 'border-[#e3a99a] bg-[#633d35] text-[#ffe0d7]' : 'border-[#58685f] text-[#c4cec4] hover:border-[#e3a99a]'}`}>THREAT</button>
                              <button type="button" onClick={() => assessStride(activeTargetDetails.id, category.id, 'clear')} aria-label={`${category.id}: No threat`} aria-pressed={assessment === 'clear'} className={`shrink-0 whitespace-nowrap border px-2 py-1.5 font-mono text-[9px] ${assessment === 'clear' ? 'border-[#a9c997] bg-[#34483b] text-[#e0f0d8]' : 'border-[#58685f] text-[#c4cec4] hover:border-[#a9c997]'}`}>CLEAR</button>
                            </span>
                          </article>
                        )
                      })}
                    </div>
                    <button type="button" onClick={confirmTargetFindings} disabled={activeTargetReviewed !== strideCategories.length} className="mt-2 w-full shrink-0 border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[11px] font-bold leading-4 text-[#1e2b23] enabled:hover:bg-[#f0dfad] disabled:opacity-40">
                      CONFIRM {activeTargetDetails.name.toUpperCase()} FINDINGS
                    </button>
                  </>
                )}
                {confirmedTargetCount > 0 && (
                  <div className="mt-2 flex shrink-0 flex-wrap gap-2">
                    <button type="button" onClick={handleRedoStride} className="border border-[#e3a99a] bg-[#633d35] px-2 py-1.5 text-[10px] font-bold text-[#ffe0d7] hover:bg-[#75493f]">REDO ALL THREATS &amp; FINDINGS</button>
                    <button type="button" onClick={handleRedoSelectedStride} disabled={!activeTargetConfirmed} className="border border-[#e3a99a] bg-[#633d35] px-2 py-1.5 text-[10px] font-bold text-[#ffe0d7] enabled:hover:bg-[#75493f] disabled:opacity-40">REDO SELECTED THREAT &amp; FINDINGS</button>
                  </div>
                )}
                <button type="button" onClick={advanceToEffort} disabled={confirmedTargetCount !== strideTargets.length || !allDetectedFindingsConfirmed || accuratelyAssessedTargets.size === 0} className="mt-2 w-full shrink-0 border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[11px] font-bold leading-4 text-[#1e2b23] enabled:hover:bg-[#f0dfad] disabled:opacity-40">
                  CONTINUE TO EFFORT ALLOCATION
                </button>
              </>
            )}

            {step === 'effort' && (
              <>
                <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[9px] tracking-[0.14em] text-[#c7b78b]">STEP 4 / 4 · MITIGATION EFFORT</p>
                    <h2 className="text-base font-bold text-[#f0e8d3]">Review one finding and assign effort</h2>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[10px] font-bold text-[#f0dca8]">{mitigationEffortSpent}/{availableMitigationEffort} USED</p>
                    <p className="font-mono text-[8px] text-[#b9a879]">FINDING {activeMitigationIndex < 0 ? 0 : activeMitigationIndex + 1}/{mitigationFindings.length}</p>
                  </div>
                </div>
                <div className="blue-target-choices grid shrink-0 grid-cols-2 gap-2 xl:grid-cols-4">
                  {mitigationFindings.map((finding) => {
                    const findingAsset = assets.find(({ id }) => id === finding.assetId)
                    return (
                      <button key={finding.id} type="button" onClick={() => selectMitigationFinding(finding.id)} aria-pressed={activeMitigationVulnerability.id === finding.id} className={`min-w-0 border px-1.5 py-1.5 text-left ${activeMitigationVulnerability.id === finding.id ? 'border-[#e4be55] bg-[#fff1b8] text-[#303329]' : 'border-[#58685f] bg-[#17231f] text-[#d0d8ce] hover:border-[#c9bd8d]'}`}>
                        <span className="block truncate font-mono text-[8px] text-[#b9a879]">{finding.id} · {finding.severity.toUpperCase()}</span>
                        <span className="block truncate text-[10px] font-semibold">{finding.name}</span>
                        <span className="block truncate font-mono text-[8px]">{findingAsset?.name} · {game.mitigationPoints[finding.id]} PTS</span>
                      </button>
                    )
                  })}
                </div>
                <div className="mt-3 flex min-h-0 flex-1 items-center justify-between gap-3 border border-[#58685f] bg-[#17231f] p-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[9px] text-[#b9a879]">{activeMitigationVulnerability.id} · {activeMitigationVulnerability.category} · {activeMitigationVulnerability.severity.toUpperCase()} THREAT</p>
                    <h3 className="mt-1 truncate text-sm font-bold text-[#f1ead8]">{activeMitigationVulnerability.name}</h3>
                    <div className="mt-1 max-h-32 overflow-y-auto text-xs leading-5 text-[#b6c0b3] sm:text-sm">
                      <p>{activeMitigationVulnerability.summary}</p>
                      <p className="mt-2"><span className="font-bold text-[#d9c98f]">Mitigation context:</span> {activeMitigationVulnerability.mitigationContext}</p>
                    </div>
                    <p className="mt-1 font-mono text-[9px] text-[#d9c98f]">Attack score multiplier: ×{getThreatMultiplier(activeMitigationVulnerability.severity)}</p>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 font-mono text-xs text-[#f0dca8]">
                    <span className="sr-only">{activeMitigationVulnerability.name} mitigation effort points</span>
                    <input
                      type="number"
                      min="0"
                      max={availableMitigationEffort - mitigationEffortSpent + activeMitigationEffort}
                      step="1"
                      value={activeMitigationEffort}
                      onChange={(event) => setMitigationPoints(activeMitigationVulnerability.id, Number(event.currentTarget.value))}
                      aria-label={`${activeMitigationVulnerability.name} mitigation effort points`}
                      disabled={!game.identifiedFindings.includes(activeMitigationVulnerability.id)}
                      className="w-20 border border-[#697468] bg-[#25352d] px-2 py-2 text-right text-[#f2e8ca] disabled:cursor-not-allowed disabled:opacity-40"
                    />
                    PTS
                  </label>
                </div>
                <button type="button" onClick={handleLockDefenses} disabled={!canLockDefenses} className="mt-2 shrink-0 border border-[#f0dca8] bg-[#d6c18d] px-3 py-2 text-[11px] font-bold text-[#1e2b23] enabled:hover:bg-[#f0dfad] disabled:opacity-40">
                  PASS MITIGATION ALLOCATIONS TO RED TEAM
                </button>
                <p className="mt-1 shrink-0 text-[9px] leading-4 text-[#b6c0b3]">Allocate exactly {availableMitigationEffort} points across the confirmed findings after hint costs. Red attacks compare effort against the specific finding; the handoff unlocks at {availableMitigationEffort}/{availableMitigationEffort}.</p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
