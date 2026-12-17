type GameHelpDialogProps = {
  onClose: () => void
}

export default function GameHelpDialog({ onClose }: GameHelpDialogProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <section role="dialog" aria-modal="true" aria-labelledby="game-help-title" className="flex max-h-[90vh] w-full max-w-3xl flex-col border-2 border-[#d6c18d] bg-[#202d28] text-[#f4efdf] shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#65766a] p-4 sm:p-6">
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#c7b78b]">THREMOLIA / QUICK REFERENCE</p>
            <h2 id="game-help-title" className="mt-1 text-xl font-bold text-[#f2e8ca] sm:text-2xl">How to play &amp; game rules</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close guide" className="shrink-0 border border-[#8c9a8b] px-3 py-1 text-lg text-[#d0d8ce] hover:bg-[#34483b]">×</button>
        </header>

        <div className="grid min-h-0 gap-4 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6">
          <section className="border border-[#58685f] bg-[#17231f] p-4">
            <h3 className="text-base font-bold text-[#a9c7e1]">Blue Team tutorial</h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-5 text-[#d0d8ce]">
              <li>Use each component brief to place the matching system on the data-flow diagram.</li>
              <li>Draw each trust boundary in its assigned area.</li>
              <li>Review the STRIDE questions for every component and boundary. Confirm each target to reveal its associated vulnerabilities when the assessment is correct.</li>
              <li>Allocate effort once to each correctly assessed component or boundary with vulnerabilities. Redoing one target costs 5 effort points; redo-all resets only confirmed targets with incorrect STRIDE assessments and costs 5 per target. Spend all remaining mitigation effort before handing over to Red.</li>
            </ol>
          </section>

          <section className="border border-[#58685f] bg-[#17231f] p-4">
            <h3 className="text-base font-bold text-[#e3a99a]">Red Team tutorial</h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-5 text-[#d0d8ce]">
              <li>Run <code className="text-[#f0dca8]">ping</code> to discover systems, then scan every component.</li>
              <li>Review the target briefings and select up to three distinct target-based attack options. Each target is one attack option, even if it has multiple associated vulnerability findings.</li>
              <li>Start the attack phase and divide 100 effort points across the selected simulations.</li>
              <li>Each attack is compared with the single mitigation allocation assigned to that vulnerability’s component or boundary.</li>
            </ol>
          </section>

          <section className="border border-[#58685f] bg-[#17231f] p-4 sm:col-span-2">
            <h3 className="text-base font-bold text-[#f0dca8]">Scoring, hints &amp; terms</h3>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-5 text-[#d0d8ce]">
              <li>The winning team scores the effort difference adjusted by a hidden severity multiplier. A tie awards no points. After all attacks, Blue also earns 0.5× the mitigation effort on targets Red did not attack.</li>
              <li>Each target’s STRIDE hint is available once. The first two hints are free on any targets; each subsequent hint costs 5 mitigation effort points.</li>
              <li>A component is a system or service in the diagram. A trust boundary marks where data crosses between systems or levels of trust.</li>
            </ul>
          </section>
        </div>

        <footer className="shrink-0 border-t border-[#65766a] p-4 text-right sm:px-6">
          <button type="button" onClick={onClose} className="border border-[#f0dca8] bg-[#d6c18d] px-4 py-2 text-sm font-bold text-[#1e2b23] hover:bg-[#f0dfad]">Close guide</button>
        </footer>
      </section>
    </div>
  )
}
