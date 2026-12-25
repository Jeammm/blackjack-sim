import { useEffect, useRef, useState } from 'react';

const TEAM = ['ภัทรวรรณ ศิริประเสริฐสุข', 'กิตติชัย ตั้งปรัชญาวุธ', 'รัชชานนท์ ทวีพงศธร', 'วัลลภ วิวิธวรรัตน์', 'อธิชา แพรไพรจิตรกุล'];
const VIDEO = 'K43_0yFJ1xQ';
const REPO = 'https://github.com/Jeammm/bid-leaw-ruay-suay-leaw-kunn';

function Dialog({ title, onClose, children }) {
  const dialog = useRef();
  useEffect(() => {
    dialog.current.showModal();
    dialog.current.querySelector('.start')?.focus();
  }, []);
  return (
    <dialog ref={dialog} aria-label={title} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={() => dialog.current.close()}>Close</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function HowToPlay({ onClose }) {
  return (
    <Dialog title="How to play" onClose={onClose}>
      <p className="lead">Get closer to 21 than the dealer without going over.</p>
      <ol className="steps">
        <li><b>Insert coins.</b> Each one is worth 100 credits.</li>
        <li><b>Press Ready.</b> The round starts when both players are ready.</li>
        <li><b>Turn the knob to bet,</b> then press the same button to place it.</li>
        <li><b>Hit</b> for another card, or <b>Stand</b> to keep your hand. Five cards is the most you can hold.</li>
        <li><b>Win and your bet is doubled.</b> A draw gives it back.</li>
      </ol>
      <p>J, Q and K count as 10. An ace counts as 1, or as 11 when that helps you beat the dealer.</p>
      <p>You can press the buttons on the machine or the ones in the panel below it. Drag to look around, scroll or pinch to zoom, and drag with the right button or two fingers to move.</p>
      <p className="keys"><kbd>C</kbd> coin <kbd>H</kbd> ready, bet, hit <kbd>S</kbd> stand, cash out <kbd>↑</kbd><kbd>↓</kbd> knob <kbd>T</kbd> take coins</p>
      <form method="dialog"><button className="start">Start playing</button></form>
    </Dialog>
  );
}

export function About({ onClose }) {
  const [playing, setPlaying] = useState(false);
  return (
    <Dialog title="The blackjack machine" onClose={onClose}>
      <p>
        Five ESP32 boards in a cardboard box, built for a class at Kasetsart University. This page runs the original
        firmware of all five boards, compiled to WebAssembly. The cards, screens and coins behave as they did on the real one.
      </p>
      {playing ? (
        <iframe title="Video of the real machine" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
          src={`https://www.youtube-nocookie.com/embed/${VIDEO}?autoplay=1`} />
      ) : (
        <button type="button" className="start" onClick={() => setPlaying(true)}>Play the video of the real machine</button>
      )}
      <h3>Built by</h3>
      <ul lang="th">{TEAM.map((name) => <li key={name}>{name}</li>)}</ul>
      <p>
        <a href="how.html" target="_blank" rel="noreferrer">How it’s made</a>
        {' · '}<a href={REPO} target="_blank" rel="noreferrer">Firmware and build notes</a>
        {' · '}<a href={`https://www.youtube.com/watch?v=${VIDEO}`} target="_blank" rel="noreferrer">Watch on YouTube</a>
      </p>
      <p className="credits">
        Room photo and desk texture: Poly Haven (CC0).{' '}
        <a href={`${import.meta.env.BASE_URL}THIRD_PARTY_NOTICES.txt`} target="_blank" rel="noreferrer">Licences</a>
      </p>
    </Dialog>
  );
}
