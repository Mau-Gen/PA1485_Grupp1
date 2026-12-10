export const assets = [
  { id: 'checkout', name: 'Checkout & payment', address: '10.24.1.20', host: 'pos-gateway', service: 'Point-of-sale register and payment orchestration', location: 'L3' },
  { id: 'cold-chain', name: 'Cold-chain control', address: '10.24.3.15', host: 'cold-chain-svc', service: 'Refrigerator sensors and temperature alarms', location: 'L1' },
  { id: 'inventory', name: 'Stock & replenishment', address: '10.24.2.30', host: 'stock-svc', service: 'Stock counts, deliveries, and supplier orders', location: 'L4' },
  { id: 'loyalty', name: 'Loyalty & customer records', address: '10.24.2.50', host: 'loyalty-db', service: 'Customer profiles and purchase history', location: 'L2' },
] as const

export type AssetId = (typeof assets)[number]['id']

export const trustBoundaries = [
  { id: 'customer-checkout', name: 'Customer ↔ checkout', detail: 'Customer-facing self-checkout terminals connect to the store POS network.', description: 'Customer-facing self-checkout terminals connect to the store POS network. Consider whether customer requests are distinguished from staff actions and whether important actions can be traced later.' },
  { id: 'payment-provider', name: 'Checkout ↔ payment provider', detail: 'Card authorization leaves the supermarket network for an external payment processor.', description: 'Card authorization leaves the supermarket network for an external payment processor. Consider how the outside processor is verified and how messages are protected in transit.' },
  { id: 'sensor-network', name: 'Sensor network ↔ cold-chain control', detail: 'Wireless refrigerator sensors report into the control service.', description: 'Wireless refrigerator sensors report into the control service. Consider how the service verifies sensor identity and whether an outage could delay temperature alerts.' },
  { id: 'store-cloud', name: 'Store ↔ head office', detail: 'Stock and loyalty data move between store systems and the head-office network.', description: 'Stock and loyalty data move between store systems and the head-office network. Consider whether incoming updates can be trusted and which services need access to customer data.' },
] as const

export type BoundaryId = (typeof trustBoundaries)[number]['id']
export type StrideTargetId = AssetId | BoundaryId
export type DiagramPoint = { x: number; y: number }
export type BoundaryLine = { start: DiagramPoint; end: DiagramPoint }

export const boundaryDrawingZones: Record<BoundaryId, { x: number; y: number; width: number; height: number }> = {
  'customer-checkout': { x: 180, y: 255, width: 75, height: 90 },
  'payment-provider': { x: 610, y: 135, width: 105, height: 100 },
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
    name: 'Unverified checkout commands',
    category: 'Tampering',
    severity: 'High',
    summary: 'The register accepts some price and refund commands without checking that they came from an authorized staff session.',
    attackName: 'Checkout command tampering',
    attackDescription: 'Simulate an unauthorized change to a checkout transaction.',
  },
  {
    id: 'POS-02',
    file: '02_checkout_audit.pdf',
    assetId: 'checkout',
    boundaryId: 'customer-checkout',
    name: 'Incomplete transaction audit trail',
    category: 'Repudiation',
    severity: 'Medium',
    summary: 'The register does not consistently record who approved a refund or price override, making disputed transactions difficult to investigate.',
    attackName: 'Refund repudiation',
    attackDescription: 'Simulate a disputed refund that cannot be attributed to an authorized staff account.',
  },
  {
    id: 'COLD-01',
    file: '03_cold_chain.pdf',
    assetId: 'cold-chain',
    boundaryId: 'sensor-network',
    name: 'Unauthenticated temperature sensors',
    category: 'Spoofing',
    severity: 'High',
    summary: 'The control service trusts sensor readings from the store network without verifying the sensor identity.',
    attackName: 'Sensor impersonation',
    attackDescription: 'Simulate a false refrigerator reading from an unverified sensor.',
  },
  {
    id: 'COLD-02',
    file: '04_cold_chain_availability.pdf',
    assetId: 'cold-chain',
    boundaryId: 'sensor-network',
    name: 'Single-path temperature alerts',
    category: 'Denial of service',
    severity: 'High',
    summary: 'Temperature alarms depend on one network path to the control service, so an outage can delay staff warnings.',
    attackName: 'Cold-chain alert disruption',
    attackDescription: 'Simulate a network interruption that prevents a refrigerator alert from reaching staff.',
  },
  {
    id: 'STOCK-01',
    file: '05_stock_orders.pdf',
    assetId: 'inventory',
    boundaryId: 'store-cloud',
    name: 'Unvalidated supplier updates',
    category: 'Tampering',
    severity: 'Medium',
    summary: 'Delivery and stock updates from supplier integrations are not consistently checked against expected quantities.',
    attackName: 'Stock record tampering',
    attackDescription: 'Simulate an altered delivery update reaching stock records.',
  },
  {
    id: 'STOCK-02',
    file: '06_supplier_identity.pdf',
    assetId: 'inventory',
    boundaryId: 'store-cloud',
    name: 'Unverified supplier identity',
    category: 'Spoofing',
    severity: 'High',
    summary: 'The supplier integration does not strongly verify the partner endpoint before accepting delivery messages.',
    attackName: 'Supplier endpoint impersonation',
    attackDescription: 'Simulate a counterfeit supplier endpoint sending an order update.',
  },
  {
    id: 'LOYAL-01',
    file: '07_loyalty_records.pdf',
    assetId: 'loyalty',
    boundaryId: 'store-cloud',
    name: 'Overexposed loyalty records',
    category: 'Information disclosure',
    severity: 'High',
    summary: 'Customer contact details and purchase history are readable by more store services than necessary.',
    attackName: 'Loyalty record exposure',
    attackDescription: 'Simulate unauthorized access to customer purchase history.',
  },
  {
    id: 'LOYAL-02',
    file: '08_loyalty_privileges.pdf',
    assetId: 'loyalty',
    boundaryId: 'store-cloud',
    name: 'Over-privileged loyalty integration',
    category: 'Elevation of privilege',
    severity: 'High',
    summary: 'A shared integration account can administer loyalty services as well as perform routine customer-record synchronization.',
    attackName: 'Loyalty service privilege escalation',
    attackDescription: 'Simulate a routine integration account being used to gain administrative control.',
  },
] as const

export type VulnerabilityId = (typeof vulnerabilities)[number]['id']
export type StrideFindingId = StrideTargetId
export type StrideFinding = {
  id: StrideFindingId
  targetId: StrideTargetId
  categories: StrideCategory[]
  vulnerabilityIds: VulnerabilityId[]
}

export const teamEffortBudget = 100
export const minimumAttackEffort = 1
export const maxAttackSelections = 3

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

export function getAccuratelyAssessedTargets(assessments: Partial<Record<string, 'threat' | 'clear'>>) {
  function isAccuratelyAssessed(targetId: StrideTargetId) {
    return strideCategories.every(({ id: category }) => {
      const expected = vulnerabilities.some(({ assetId, boundaryId, category: riskCategory }) => {
        return (assetId === targetId || boundaryId === targetId) && riskCategory === category
      })
      return assessments[`${targetId}:${category}`] === (expected ? 'threat' : 'clear')
    })
  }

  return new Set(strideTargets
    .filter(({ id }) => isAccuratelyAssessed(id))
    .map(({ id }) => id))
}

export function getDetectedFindings(assessments: Partial<Record<string, 'threat' | 'clear'>>): StrideFinding[] {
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

export function getMitigatableTargets(
  assessments: Partial<Record<string, 'threat' | 'clear'>>,
  identifiedFindings: StrideFindingId[],
) {
  const accuratelyAssessedTargets = getAccuratelyAssessedTargets(assessments)
  return new Set(strideTargets
    .filter(({ id }) => accuratelyAssessedTargets.has(id) && identifiedFindings.includes(id))
    .map(({ id }) => id))
}
