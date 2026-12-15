export default function RulesView() {
  return (
    <div className="flex flex-col items-center h-full bg-slate-950 text-white p-8 overflow-y-auto">
      <div className="max-w-3xl w-full bg-slate-900 p-8 rounded-lg border border-slate-800">
        <h1 className="text-3xl font-bold mb-6 text-yellow-500">Game Rules</h1>
        
        <div className="space-y-6 text-slate-300">
          <section>
            <h2 className="text-xl font-bold text-white mb-2">Concept</h2>
            <p>ThreMoLIA is a two-team threat-modeling exercise. Teams earn points by winning effort comparisons. Blue Team maps and assesses the system, then assigns mitigation effort to its components and trust boundaries. Red Team attacks selected findings in a local simulation.</p>
          </section>
          
          <section>
            <h2 className="text-xl font-bold text-blue-400 mb-2">Blue Team (Defence)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Read the Northstar Market company brief and place its checkout, cold-chain, stock, and loyalty components in the DFD.</li>
              <li>Draw the trust boundaries at the customer, payment provider, sensor network, and head-office connections.</li>
              <li>Assess all six STRIDE categories for every component and trust boundary. Clear is selected by default; confirm each target separately to reveal its findings. You may redo the STRIDE table once if risks are missed.</li>
              <li>Blue starts with 200 mitigation effort points. Hints are free for the first two components (checkout and cold-chain); each hint for another component or a trust boundary costs 5 points. Review each correctly identified threat and assign mitigation effort to that finding’s attack option. A finding shown under both a component and boundary is allocated once.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-red-500 mb-2">Red Team (Attack)</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Discovers supermarket systems and scans every component before starting the attack phase.</li>
              <li>Selects up to three attack simulations and spends exactly 100 effort points across them. Each attack costs at least 1 point, reserving 1 for every later attack; the final attack spends the remainder.</li>
              <li>The team with more points on that comparison wins the effort difference multiplied by threat severity: Low ×1.5, Medium ×2, or High ×3. Equal values award no points. Blue also earns 0.75 points per mitigation effort point on an identified finding whose component Red did not attack.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}