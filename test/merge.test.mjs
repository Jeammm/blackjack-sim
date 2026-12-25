import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { merge, MOVING } from '../web/app/merge.js';

const box = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());

test('parts attached to a moving part turn with it, and still parts are merged', () => {
  const root = new THREE.Group(), servo = new THREE.Group(), arm = new THREE.Group();
  const body = box(), blade = box();
  arm.userData = MOVING;
  blade.position.z = 2;
  root.add(servo.add(body, arm.add(blade)));
  const undo = merge(root);
  assert.equal(body.visible, false);
  assert.equal(blade.visible, true);

  arm.rotation.y = Math.PI / 2;
  root.updateMatrixWorld();
  const at = new THREE.Vector3().setFromMatrixPosition(blade.matrixWorld);
  assert.ok(at.distanceTo(new THREE.Vector3(2, 0, 0)) < 1e-6, `the blade is at ${at.toArray()}`);
  undo();
  assert.equal(body.visible, true);
});
