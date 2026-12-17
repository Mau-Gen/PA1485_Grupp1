export default function RulesView() {
  return (
    <div className="flex flex-col items-center h-full bg-slate-950 text-white p-8 overflow-y-auto">
      <div className="max-w-3xl w-full bg-slate-900 p-8 rounded-lg border border-slate-800">
        <h1 className="text-3xl font-bold mb-6 text-yellow-500">Game Rules</h1>
        
        <div className="space-y-6 text-slate-300">
          <section>
            <h2 className="text-xl font-bold text-white mb-2">Concept</h2>
            <p>ThreMoLIA is a two-team threat-modeling exercise. Teams earn points by winning effort comparisons. Blue Team maps the system and uses STRIDE to identify vulnerabilities. It then assigns mitigation effort separately to each correctly assessed component or trust boundary with vulnerabilities. Red Team attacks selected vulnerabilities in a local simulation.</p>
          </section>
          
          <section>
            <h2 className="text-xl font-bold text-blue-400 mb-2">Blue Team (Defence)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Read the Northstar Market company brief and place its checkout, cold-chain, stock, and loyalty components in the DFD.</li>
              <li>Draw the trust boundaries at the customer, sensor network, and head-office connections.</li>
              <li>Assess all six STRIDE categories for every component and trust boundary. Clear is selected by default; confirm each target separately. A correct assessment reveals that target’s associated vulnerabilities. You may redo the STRIDE table if needed.</li>
              <li>Blue starts with 200 mitigation effort points. The first two hints are free and can be used on any unconfirmed component or trust boundary; each subsequent hint costs 5 points. Redoing one target costs 5 effort points; redo-all resets only confirmed targets with incorrect STRIDE assessments and costs 5 per target. Allocate mitigation once to each correctly assessed component or boundary with vulnerabilities. There can be up to seven separate target allocations.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-red-500 mb-2">Red Team (Attack)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Discovers supermarket systems and scans every component before starting the attack phase.</li>
              <li>Selects up to three distinct target-based attack options and spends exactly 100 effort points across them. Each target can be attacked once per round. Each attack costs at least 1 point, reserving 1 for every later attack; the final attack spends the remainder.</li>
              <li>The team with more points on that comparison wins, with the effort difference adjusted by a hidden severity multiplier. Equal values award no points. After all attacks, Blue also earns a 0.5× bonus on mitigation effort assigned to targets Red did not attack. Each attack uses only the mitigation allocation assigned to its component or boundary.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}