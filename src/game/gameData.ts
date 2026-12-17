export const assets = [
  { id: 'checkout', name: 'Checkout & payment', address: '10.24.1.20', host: 'pos-gateway', service: 'Point-of-sale register and payment orchestration', location: 'L3' },
  { id: 'cold-chain', name: 'Cold-chain control', address: '10.24.3.15', host: 'cold-chain-svc', service: 'Refrigerator sensors and temperature alarms', location: 'L1' },
  { id: 'inventory', name: 'Stock & replenishment', address: '10.24.2.30', host: 'stock-svc', service: 'Stock counts, deliveries, and supplier orders', location: 'L4' },
  { id: 'loyalty', name: 'Loyalty & customer records', address: '10.24.2.50', host: 'loyalty-db', service: 'Customer profiles and purchase history', location: 'L2' },
] as const

export type AssetId = (typeof assets)[number]['id']

export const trustBoundaries = [
  { id: 'customer-checkout', name: 'Customer ↔ checkout', detail: 'Customer-facing self-checkout terminals connect to the store POS network.', description: 'Customer-facing self-checkout terminals connect to the store POS network. Consider whether customer requests are distinguished from staff actions and whether important actions can be traced later.' },
  { id: 'sensor-network', name: 'Sensor network ↔ cold-chain control', detail: 'Wireless refrigerator sensors report into the control service.', description: 'Wireless refrigerator sensors report into the control service. Consider how the service verifies sensor identity and whether an outage could delay temperature alerts.' },
  { id: 'store-cloud', name: 'Store ↔ head office', detail: 'Stock and loyalty data move between store systems and the head-office network.', description: 'Stock and loyalty data move between store systems and the head-office network. Consider whether incoming updates can be trusted and which services need access to customer data.' },
] as const

export type BoundaryId = (typeof trustBoundaries)[number]['id']
export type StrideTargetId = AssetId | BoundaryId
export type DiagramPoint = { x: number; y: number }
export type BoundaryLine = { start: DiagramPoint; end: DiagramPoint }

export const boundaryDrawingZones: Record<BoundaryId, { x: number; y: number; width: number; height: number }> = {
  'customer-checkout': { x: 180, y: 255, width: 75, height: 90 },
  'sensor-network': { x: 325, y: 85, width: 100, height: 90 },
  'store-cloud': { x: 680, y: 340, width: 80, height: 90 },
}

export function isValidBoundaryLine(boundaryId: BoundaryId, line: BoundaryLine) {
  if (!trustBoundaries.some(({ id }) => id === boundaryId)) return false
  const lineX = line.end.x - line.start.x
  const lineY = line.end.y - line.start.y
  const lineLength = Math.hypot(lineX, lineY)
  if (lineLength < 30 || [line.start.x, line.start.y, line.end.x, line.end.y].some((value) => !Number.isFinite(value) || value < 0)) return false
  if (line.start.x > 1000 || line.end.x > 1000 || line.start.y > 600 || line.end.y > 600) return false

  const { x, y, width, height } = boundaryDrawingZones[boundaryId]
  const isInsideZone = ({ x: pointX, y: pointY }: DiagramPoint) => {
    return pointX >= x && pointX <= x + width && pointY >= y && pointY <= y + height
  }
  return isInsideZone(line.start) && isInsideZone(line.end)
}

export const strideCategories = [
  { id: 'Spoofing', prompt: 'Can an identity or device be impersonated?' },
  { id: 'Tampering', prompt: 'Can data or commands be changed without approval?' },
  { id: 'Repudiation', prompt: 'Could an action happen without reliable evidence?' },
  { id: 'Information disclosure', prompt: 'Could sensitive information be exposed?' },
  { id: 'Denial of service', prompt: 'Could the service or process be made unavailable?' },
  { id: 'Elevation of privilege', prompt: 'Could someone gain more access than intended?' },
] as const

export type StrideCategory = (typeof strideCategories)[number]['id']

export const vulnerabilities = [
  {
    id: 'POS-01',
    file: '01_checkout.pdf',
    assetId: 'checkout',
    boundaryId: 'customer-checkout',
    mitigationTargetId: 'customer-checkout',
    name: 'Unverified checkout commands',
    category: 'Tampering',
    severity: 'High',
    summary: 'The register accepts some price and refund commands without checking that they came from an authorized staff session.',
    mitigationContext: 'Consider how staff actions that change a sale could require clear authorization and an appropriate approval step.',
    attackName: 'Checkout command tampering',
    attackDescription: 'Simulate an unauthorized change to a checkout transaction.',
  },
  {
    id: 'POS-02',
    file: '02_checkout_audit.pdf',
    assetId: 'checkout',
    boundaryId: 'customer-checkout',
    mitigationTargetId: 'checkout',
    name: 'Incomplete transaction audit trail',
    category: 'Repudiation',
    severity: 'Low',
    summary: 'The register does not consistently record who approved a refund or price override, making disputed transactions difficult to investigate.',
    mitigationContext: 'Consider what records would help a reviewer reconstruct a sensitive transaction and who approved it.',
    attackName: 'Refund repudiation',
    attackDescription: 'Simulate a disputed refund that cannot be attributed to an authorized staff account.',
  },
  {
    id: 'COLD-01',
    file: '03_cold_chain.pdf',
    assetId: 'cold-chain',
    boundaryId: 'sensor-network',
    mitigationTargetId: 'cold-chain',
    name: 'Unauthenticated temperature sensors',
    category: 'Spoofing',
    severity: 'High',
    summary: 'The control service trusts sensor readings from the store network without verifying the sensor identity.',
    mitigationContext: 'Consider how the service can establish that a reading came from an expected piece of equipment.',
    attackName: 'Sensor impersonation',
    attackDescription: 'Simulate a false refrigerator reading from an unverified sensor.',
  },
  {
    id: 'COLD-02',
    file: '04_cold_chain_availability.pdf',
    assetId: 'cold-chain',
    boundaryId: 'sensor-network',
    mitigationTargetId: 'sensor-network',
    name: 'Single-path temperature alerts',
    category: 'Denial of service',
    severity: 'High',
    summary: 'Temperature alarms depend on one network path to the control service, so an outage can delay staff warnings.',
    mitigationContext: 'Consider how staff could continue receiving important alerts if the usual route becomes unavailable.',
    attackName: 'Cold-chain alert disruption',
    attackDescription: 'Simulate a network interruption that prevents a refrigerator alert from reaching staff.',
  },
  {
    id: 'STOCK-01',
    file: '05_stock_orders.pdf',
    assetId: 'inventory',
    boundaryId: 'store-cloud',
    mitigationTargetId: 'inventory',
    name: 'Unvalidated supplier updates',
    category: 'Tampering',
    severity: 'Medium',
    summary: 'Delivery and stock updates from supplier integrations are not consistently checked against expected quantities.',
    mitigationContext: 'Consider how incoming delivery changes could be checked against trusted order and quantity records.',
    attackName: 'Stock record tampering',
    attackDescription: 'Simulate an altered delivery update reaching stock records.',
  },
  {
    id: 'STOCK-02',
    file: '06_supplier_identity.pdf',
    assetId: 'inventory',
    boundaryId: 'store-cloud',
    mitigationTargetId: 'store-cloud',
    name: 'Unverified supplier identity',
    category: 'Spoofing',
    severity: 'High',
    summary: 'The supplier integration does not strongly verify the partner endpoint before accepting delivery messages.',
    mitigationContext: 'Consider how the store can verify the identity of a partner before accepting its messages.',
    attackName: 'Supplier endpoint impersonation',
    attackDescription: 'Simulate a counterfeit supplier endpoint sending an order update.',
  },
  {
    id: 'LOYAL-01',
    file: '07_loyalty_records.pdf',
    assetId: 'loyalty',
    boundaryId: 'store-cloud',
    mitigationTargetId: 'loyalty',
    name: 'Overexposed loyalty records',
    category: 'Information disclosure',
    severity: 'High',
    summary: 'Customer contact details and purchase history are readable by more store services than necessary.',
    mitigationContext: 'Consider which internal services genuinely need access to member records and how access can be limited.',
    attackName: 'Loyalty record exposure',
    attackDescription: 'Simulate unauthorized access to customer purchase history.',
  },
  {
    id: 'LOYAL-02',
    file: '08_loyalty_privileges.pdf',
    assetId: 'loyalty',
    boundaryId: 'store-cloud',
    mitigationTargetId: 'loyalty',
    name: 'Over-privileged loyalty integration',
    category: 'Elevation of privilege',
    severity: 'High',
    summary: 'A shared integration account can administer loyalty services as well as perform routine customer-record synchronization.',
    mitigationContext: 'Consider separating routine synchronization from administrative work and limiting each account to necessary tasks.',
    attackName: 'Loyalty service privilege escalation',
    attackDescription: 'Simulate a routine integration account being used to gain administrative control.',
  },
] as const

export type VulnerabilityId = (typeof vulnerabilities)[number]['id']
export type ThreatSeverity = 'Low' | 'Medium' | 'High'

export function getThreatMultiplier(severity: ThreatSeverity) {
  switch (severity) {
    case 'Low': return 1
    case 'Medium': return 1.5
    case 'High': return 2
  }
}

export function getUnattackedMitigationBonus(
  attackedVulnerabilityIds: readonly VulnerabilityId[],
  mitigationPoints: Readonly<Record<StrideTargetId, number>>,
) {
  const attackedTargets = new Set<StrideTargetId>(vulnerabilities
    .filter(({ id }) => attackedVulnerabilityIds.includes(id))
    .map(({ mitigationTargetId }) => mitigationTargetId))
  const unattackedEffort = strideTargets.reduce((sum, { id }) => {
    return sum + (attackedTargets.has(id) ? 0 : mitigationPoints[id])
  }, 0)
  return unattackedEffort * unattackedMitigationMultiplier
}

export type StrideVulnerabilities = {
  id: StrideTargetId
  targetId: StrideTargetId
  categories: StrideCategory[]
  vulnerabilityIds: VulnerabilityId[]
}

export const minimumAttackEffort = 1
export const maxAttackSelections = 3
export const blueEffortBudget = 200
export const redEffortBudget = 100
export const unattackedMitigationMultiplier = 0.5

export const componentNotes: { assetId: AssetId; subject: string; note: string; description: string }[] = [
  { assetId: 'checkout', subject: 'STORE OPERATIONS', note: 'At staffed and self-service lanes, the register scans items, applies discounts, takes payment, and issues refunds. Card authorization is handled by an outside payment provider.', description: 'At staffed and self-service lanes, the register scans items, applies discounts, takes payment, and issues refunds. Card authorization is handled by an outside payment provider. Consider who can change prices or issue refunds and whether approvals can be traced.' },
  { assetId: 'cold-chain', subject: 'FOOD SAFETY', note: 'Refrigerator and freezer sensors report temperatures to a control service. Staff receive an alert when a case leaves its safe range.', description: 'Refrigerator and freezer sensors report temperatures to a control service. Staff receive an alert when a case leaves its safe range. Consider whether false readings could be trusted or an outage could prevent staff from getting an alert.' },
  { assetId: 'inventory', subject: 'SUPPLY & STOCK', note: 'Staff record deliveries and stock counts. Supplier systems send delivery updates, and the store service prepares replenishment orders for head office.', description: 'Staff record deliveries and stock counts. Supplier systems send delivery updates, and the store service prepares replenishment orders for head office. Consider whether suppliers are verified and whether updates could be changed before acceptance.' },
  { assetId: 'loyalty', subject: 'CUSTOMER PROGRAM', note: 'The loyalty program stores member contact details and purchase history, applies member discounts at checkout, and syncs records with head office.', description: 'The loyalty program stores member contact details and purchase history, applies member discounts at checkout, and syncs records with head office. Consider who can read member records and whether the sync account has more access than it needs.' },
]

export const strideTargets: { id: StrideTargetId; name: string; kind: 'COMPONENT' | 'BOUNDARY' }[] = [
  ...assets.map(({ id, name }) => ({ id, name, kind: 'COMPONENT' as const })),
  ...trustBoundaries.map(({ id, name }) => ({ id, name, kind: 'BOUNDARY' as const })),
]

const strideHints: Record<StrideTargetId, string> = {
  checkout: 'Think about who can change a sale or approve a refund, and what evidence remains afterward.',
  'cold-chain': 'Consider whether the service can verify incoming readings and what happens if staff stop receiving alerts.',
  inventory: 'Look at supplier updates: how can the store verify their origin and check the quantities they contain?',
  loyalty: 'Consider which services need member data and whether shared integrations have more access than their routine work requires.',
  'customer-checkout': 'Check who can send instructions across this connection and how important actions are recorded.',
  'sensor-network': 'Consider how the control service recognizes a sensor and whether alerts have another route to staff.',
  'store-cloud': 'Look at incoming partner data: how can it be checked, and which systems really need access to customer records?',
}

export function getStrideHint(targetId: StrideTargetId) {
  return strideHints[targetId]
}

export const strideHintEffortCost = 5
export const strideRedoEffortCost = 5

export function getStrideHintCost(revealedHintCount: number) {
  return revealedHintCount < 2 ? 0 : strideHintEffortCost
}

export function getExpectedThreatCategories(targetId: StrideTargetId): StrideCategory[] {
  return [...new Set(vulnerabilities
    .filter(({ assetId, boundaryId }) => assetId === targetId || boundaryId === targetId)
    .map(({ category }) => category))]
}

export function getExpectedVulnerabilityCount(targetId: StrideTargetId) {
  return vulnerabilities.filter(({ assetId, boundaryId }) => assetId === targetId || boundaryId === targetId).length
}

export function getAccuratelyAssessedTargets(assessments: Partial<Record<string, 'threat' | 'clear'>>) {
  function isAccuratelyAssessed(targetId: StrideTargetId) {
    const expectedCategories = new Set(getExpectedThreatCategories(targetId))
    return strideCategories.every(({ id: category }) => {
      return assessments[`${targetId}:${category}`] === (expectedCategories.has(category) ? 'threat' : 'clear')
    })
  }

  return new Set(strideTargets
    .filter(({ id }) => isAccuratelyAssessed(id))
    .map(({ id }) => id))
}

export function getDetectedVulnerabilities(assessments: Partial<Record<string, 'threat' | 'clear'>>): StrideVulnerabilities[] {
  const accuratelyAssessedTargets = getAccuratelyAssessedTargets(assessments)
  return strideTargets.flatMap(({ id: targetId }) => {
    if (!accuratelyAssessedTargets.has(targetId)) return []

    const targetVulnerabilities = vulnerabilities.filter(({ assetId, boundaryId }) => {
      return assetId === targetId || boundaryId === targetId
    })
    if (targetVulnerabilities.length === 0) return []

    return [{
      id: targetId,
      targetId,
      categories: [...new Set(targetVulnerabilities.map(({ category }) => category))],
      vulnerabilityIds: targetVulnerabilities.map(({ id }) => id),
    }]
  })
}

export function getMitigationTargets(
  confirmedTargets: readonly StrideTargetId[],
  assessments: Partial<Record<string, 'threat' | 'clear'>>,
) {
  const confirmedTargetIds = new Set(confirmedTargets)
  return getDetectedVulnerabilities(assessments)
    .filter(({ targetId, vulnerabilityIds }) => confirmedTargetIds.has(targetId) && vulnerabilityIds.length > 0)
    .map(({ targetId }) => targetId)
}
