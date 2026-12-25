// Optional: ESP-NOW messages as points of light flying between the boards.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { useAnimate } from '../loop.js';
import { BOX, PANEL, PLAYERS } from '../layout.js';

const FLIGHT_S = 0.7;
const MAX = 24;
const place = {
  dealer: new THREE.Vector3(PANEL.oled[0], BOX.h + 9, PANEL.z - 2),
  player1: new THREE.Vector3(...PLAYERS[1].controller.position).add(new THREE.Vector3(0, 4.5, 0)),
  player2: new THREE.Vector3(...PLAYERS[2].controller.position).add(new THREE.Vector3(0, 4.5, 0)),
  creditor1: new THREE.Vector3(-BOX.w / 2 - 1, 11, 1),
  creditor2: new THREE.Vector3(BOX.w / 2 + 1, 11, 1),
};
const COLORS = { dealer: '#ffd166', player: '#5ec8ff', creditor: '#7dffa0' };

export function Messages() {
  const { table, showMessages } = useGame();
  const flights = useRef([]);
  const on = useRef(showMessages);
  on.current = showMessages;
  const root = useRef();
  const parts = useMemo(() => Array.from({ length: MAX }, () => ({
    dot: new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthTest: false })),
    line: new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, depthTest: false })),
  })), []);
  useEffect(() => {
    for (const { dot, line } of parts) {
      dot.visible = line.visible = false;
      dot.renderOrder = line.renderOrder = 10;
      root.current.add(dot, line);
    }
  }, [parts]);
  useEffect(() => {
    return table.machine.on('message', ({ from, to }) => {
      if (!on.current || flights.current.length >= MAX) return;
      const part = parts.find((p) => !p.dot.visible);
      if (!part) return;
      const a = place[from], b = place[to];
      const middle = a.clone().lerp(b, 0.5);
      if (from.startsWith('creditor') || to.startsWith('creditor')) middle.x += Math.sign(middle.x) * 9;
      else middle.y += 8;
      const curve = new THREE.QuadraticBezierCurve3(a, middle, b);
      part.line.geometry.setFromPoints(curve.getPoints(40));
      const color = COLORS[from.replace(/\d/, '')];
      part.dot.material.color.set(color);
      part.line.material.color.set(color);
      part.dot.visible = part.line.visible = true;
      flights.current.push({ part, curve, t: 0 });
    });
  }, [table, parts]);
  useAnimate((dt) => {
    const busy = flights.current.length > 0;
    flights.current = flights.current.filter((flight) => {
      flight.t += dt / FLIGHT_S;
      const { dot, line } = flight.part;
      const live = flight.t < 1.5 && on.current;
      flight.curve.getPoint(Math.min(1, flight.t), dot.position);
      dot.material.opacity = flight.t < 1 ? 1 : 1 - (flight.t - 1) * 2;
      line.material.opacity = 0.5 * (flight.t < 1 ? 1 : 1 - (flight.t - 1) * 2);
      dot.visible = line.visible = live;
      return live;
    });
    return busy;
  });
  return <group ref={root} />;
}
