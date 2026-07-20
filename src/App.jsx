import React, { Suspense, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Highlights from './components/Highlights';
import Education from './components/Education';
import Skills from './components/Skills';
import Experience from './components/Experience';
import SupervisedProjects from './components/SupervisedProjects';
import Projects from './components/Projects';
import Publications from './components/Publications';
import Courses from './components/Courses';
import Achievements from './components/Achievements';
import Contact from './components/Contact';
import Background3D from './components/Background3D';
import './styles/Global.css';

import ReactGA from "react-ga4";
import { GOOGLE_ANALYTICS_ID } from './constants';

const App = () => {
    useEffect(() => {
        // Initialize Google Analytics
        if (GOOGLE_ANALYTICS_ID && GOOGLE_ANALYTICS_ID !== "G-XXXXXXXXXX") {
            ReactGA.initialize(GOOGLE_ANALYTICS_ID);
            ReactGA.send({ hitType: "pageview", page: window.location.pathname });
        }

        // Use Lenis scrollTo for anchor links — gives the same buttery momentum
        // to navbar clicks as to wheel/touch scrolling.
        const handleAnchorClick = function (e) {
            e.preventDefault();
            const href = this.getAttribute('href');
            const target = document.querySelector(href);
            if (target && window.__lenis) {
                window.__lenis.scrollTo(target, { offset: -80, duration: 1.4 });
            } else if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
            }
        };

        const anchors = document.querySelectorAll('a[href^="#"]');
        anchors.forEach(a => a.addEventListener('click', handleAnchorClick));
        return () => anchors.forEach(a => a.removeEventListener('click', handleAnchorClick));
    }, []);

    return (
        <div className="app-container">
            <Background3D />
            <Navbar />
            <div className="relative z-0">
                <Hero />
                <About />
                <Highlights />
                <Education />
                <Skills />
                <Experience />
                <SupervisedProjects />
                <Projects />
                <Publications />
                <Courses />
                <Achievements />
                <div className="relative z-0">
                    <Contact />
                </div>
            </div>
        </div>
    );
};

export default App;
