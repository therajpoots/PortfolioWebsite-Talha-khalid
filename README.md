# 🧬 Rana Talha Khalid Portfolio Website

## 📘 Overview
This is the personal portfolio website of **Rana Talha Khalid**, a Biomedical Engineer specializing in Wearable Biosensors, Smart Biomaterials, and AI-Driven Diagnostics. It showcases academic achievements, research publications in high-impact journals (Nano Energy, CEJ), and engineering projects.

---

## 🌟 Features

- **Buttery Momentum Scrolling:** Custom physical-based scrolling engine modeled after premium Apple and Samsung web styles.
- **Native CSS Sticky Horizontal Section:** Interactive showcases (Highlights) transition from vertical to horizontal scroll automatically and fluidly using browser-native sticky positioning.
- **GPU Accelerated Rendering:** Canvas animations and fixed layouts utilize composite layers (`transform: translateZ(0)`) to ensure steady 60fps rendering without blocking main thread scroll.
- **Responsive Layout:** Tailored layouts for desktop, tablet, and mobile screens, with snappier layout offsets on mobile viewports.
- **Clean Section Entrances:** Subtle and snappy fade-and-rise animations that trigger as soon as sections enter the screen.

---

## 🛠️ Technologies Used

- **React & Vite:** Core application framework.
- **Lenis:** Smooth momentum scroll engine.
- **Framer Motion:** Custom scroll-progress tracking (`useScroll`) and entrance transitions.
- **Canvas 2D:** Low-overhead GPU-composited neural connection background field.
- **Lucide React:** Modern clean icon system.

---

## 🏎️ Scroll & Animation Architecture

The website uses a hybrid scroll architecture that combines physics-based JavaScript momentum with browser-native CSS layouts. This eliminates scroll jank, layout thrashing, and transitions between scroll axes.

### Architecture Flow

```mermaid
flowchart TD
    Input([User Scroll Input]) --> Lenis[Lenis Scroll Easing Engine]
    Lenis --> RAF[requestAnimationFrame Loop]
    RAF --> Compute[Compute Weighted Momentum]
    Compute --> Update[Update Scroll Position]

    subgraph Axis Transition
        Update --> ScrollY[scrollYProgress]
        ScrollY --> ScrollTrigger[Framer Motion: useScroll]
        ScrollTrigger --> Sticky[CSS Sticky Section Locked in Viewport]
        Sticky --> Track[Translate Horizontal Track 0% to -75%]
    end

    subgraph GPU Compositing
        Track --> GPU[Promote Track & Background to GPU Layers]
        GPU --> Render[Hardware Accelerated 60fps Display]
    end
```

### Performance Optimization Notes
1. **No-Lag Transitions:** The horizontal sections use CSS `position: sticky` instead of JavaScript window-freezing (`position: fixed` toggle), allowing the browser to transition between scroll axes natively without DOM layout rebuilds.
2. **Layout Clipping Compatibility:** Root elements (`html`, `body`, `.app-container`) use `overflow-x: clip` rather than `overflow-x: hidden` to enable sticky position elements while maintaining horizontal bounds.
3. **GPU Layer Promotion:** Fixed background canvasses and transform layers include `will-change: transform` and `transform: translateZ(0)` to prevent CPU rasterization cycles during scroll updates.
