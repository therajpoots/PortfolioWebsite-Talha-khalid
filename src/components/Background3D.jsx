import React, { useEffect, useRef } from 'react';
import '../styles/Background3D.css';

/**
 * NeuralBackground — replaces the heavy Spline 3D brain (~4MB).
 * Pure Canvas 2D: GPU-composited, zero dependencies, <5KB.
 * Renders a living neural-network particle field with:
 *   - Mouse-reactive repulsion
 *   - Pulsing cyan/purple nodes
 *   - Gradient connection lines
 *   - Slow drift with boundary wrap
 */
const NeuralBackground = () => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let animId;
        let mouse = { x: -9999, y: -9999 };

        const setSize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        setSize();
        window.addEventListener('resize', setSize);

        const onMouseMove = (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        };
        window.addEventListener('mousemove', onMouseMove);

        // ── Particle setup ────────────────────────────────────────────
        const PARTICLE_COUNT = Math.min(70, Math.floor(window.innerWidth / 22));
        const MAX_DIST = 160;
        const REPEL_DIST = 100;
        const REPEL_STRENGTH = 0.6;

        const COLORS_NODE = ['#00f2ff', '#bc13fe', '#ffffff'];

        class Particle {
            constructor() { this.reset(true); }
            reset(initial = false) {
                this.x = Math.random() * canvas.width;
                this.y = initial ? Math.random() * canvas.height : (Math.random() > 0.5 ? -5 : canvas.height + 5);
                this.vx = (Math.random() - 0.5) * 0.35;
                this.vy = (Math.random() - 0.5) * 0.35;
                this.radius = Math.random() * 1.8 + 0.8;
                this.color = COLORS_NODE[Math.floor(Math.random() * COLORS_NODE.length)];
                this.pulse = Math.random() * Math.PI * 2; // phase offset
                this.pulseSpeed = 0.02 + Math.random() * 0.02;
                this.baseAlpha = 0.4 + Math.random() * 0.4;
            }
            update() {
                // Mouse repulsion
                const dx = this.x - mouse.x;
                const dy = this.y - mouse.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < REPEL_DIST && dist > 0) {
                    const force = (REPEL_DIST - dist) / REPEL_DIST;
                    this.vx += (dx / dist) * force * REPEL_STRENGTH;
                    this.vy += (dy / dist) * force * REPEL_STRENGTH;
                }

                // Dampen velocity
                this.vx *= 0.98;
                this.vy *= 0.98;

                // Clamp max speed
                const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
                if (speed > 1.2) {
                    this.vx = (this.vx / speed) * 1.2;
                    this.vy = (this.vy / speed) * 1.2;
                }

                this.x += this.vx;
                this.y += this.vy;
                this.pulse += this.pulseSpeed;

                // Wrap boundaries with margin
                const m = 20;
                if (this.x < -m) this.x = canvas.width + m;
                if (this.x > canvas.width + m) this.x = -m;
                if (this.y < -m) this.y = canvas.height + m;
                if (this.y > canvas.height + m) this.y = -m;
            }
            draw() {
                const alpha = this.baseAlpha * (0.7 + 0.3 * Math.sin(this.pulse));
                const r = this.radius * (1 + 0.15 * Math.sin(this.pulse));

                // Outer glow
                const grd = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 5);
                grd.addColorStop(0, this.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba'));
                grd.addColorStop(1, 'transparent');

                ctx.beginPath();
                ctx.arc(this.x, this.y, r * 5, 0, Math.PI * 2);
                ctx.fillStyle = grd;
                ctx.fill();

                // Core dot
                ctx.beginPath();
                ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
                ctx.fillStyle = this.color;
                ctx.globalAlpha = alpha;
                ctx.fill();
                ctx.globalAlpha = 1;
            }
        }

        const particles = Array.from({ length: PARTICLE_COUNT }, () => new Particle());

        // ── Connection lines ──────────────────────────────────────────
        const drawConnections = () => {
            for (let i = 0; i < particles.length; i++) {
                for (let j = i + 1; j < particles.length; j++) {
                    const a = particles[i], b = particles[j];
                    const dx = a.x - b.x, dy = a.y - b.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < MAX_DIST) {
                        const alpha = (1 - dist / MAX_DIST) * 0.18;
                        const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
                        grad.addColorStop(0, `rgba(0, 242, 255, ${alpha})`);
                        grad.addColorStop(1, `rgba(188, 19, 254, ${alpha})`);
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.strokeStyle = grad;
                        ctx.lineWidth = 0.6;
                        ctx.stroke();
                    }
                }
            }
        };

        // ── Background gradient ───────────────────────────────────────
        let frameCount = 0;
        const drawBg = () => {
            // Only recompute gradient every 60 frames (it's expensive)
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Subtle radial glow at center-right (where brain used to be)
            if (frameCount % 3 === 0) {
                const grd = ctx.createRadialGradient(
                    canvas.width * 0.72, canvas.height * 0.5, 0,
                    canvas.width * 0.72, canvas.height * 0.5, canvas.width * 0.4
                );
                grd.addColorStop(0, 'rgba(0, 60, 80, 0.18)');
                grd.addColorStop(0.5, 'rgba(60, 0, 80, 0.08)');
                grd.addColorStop(1, 'transparent');
                ctx.fillStyle = grd;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
        };

        // ── Main loop ─────────────────────────────────────────────────
        const animate = () => {
            frameCount++;
            drawBg();
            drawConnections();
            particles.forEach(p => { p.update(); p.draw(); });
            animId = requestAnimationFrame(animate);
        };
        animate();

        return () => {
            cancelAnimationFrame(animId);
            window.removeEventListener('resize', setSize);
            window.removeEventListener('mousemove', onMouseMove);
        };
    }, []);

    return (
        <div className="canvas-wrapper">
            <div className="spline-overlay" />
            <canvas ref={canvasRef} className="neural-canvas" />
        </div>
    );
};

export default NeuralBackground;
