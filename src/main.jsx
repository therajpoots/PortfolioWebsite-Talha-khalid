import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import Lenis from 'lenis'

// ── Lenis smooth scroll ────────────────────────────────────────────────────
// This is what gives Apple/Samsung-style buttery momentum scrolling.
const lenis = new Lenis({
    duration: 1.35,           // How long the scroll animation takes (seconds)
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // Expo-out ease
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,        // Smooth mouse wheel
    touchMultiplier: 1.5,     // Slightly faster touch/mobile for responsiveness
    infinite: false,
});

// Tick Lenis on every animation frame
function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

// Expose to window for anchor-link smooth scrolling
window.__lenis = lenis;

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
)
