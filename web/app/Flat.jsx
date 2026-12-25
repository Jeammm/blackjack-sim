// Shown instead of the machine where the browser cannot draw in 3D.
export function Flat() {
  return (
    <main className="flat">
      <img src="favicon.svg" width="72" height="72" alt="" />
      <h1>Cardboard Blackjack Machine</h1>
      <p>This browser can’t show the machine in 3D. You can still play it: the flat version runs the same firmware.</p>
      <a className="start" href="plain.html">Play the flat version</a>
      <p className="hint">To see it in 3D, turn on hardware or graphics acceleration in the browser’s settings, or try another browser.</p>
      <p><a href="how.html">How the machine is made</a></p>
    </main>
  );
}
