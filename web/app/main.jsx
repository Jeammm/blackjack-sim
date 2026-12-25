import { Component } from 'react';
import { createRoot } from 'react-dom/client';
import './analytics.js';
import { App } from './App.jsx';
import { Flat } from './Flat.jsx';
import './app.css';

function canDraw3d() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow only a few at a time
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Fallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Flat /> : this.props.children;
  }
}

createRoot(document.getElementById('root')).render(canDraw3d() ? <Fallback><App /></Fallback> : <Flat />);
