import React, { Suspense, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Highlights from './components/Highlights';
import Education from './components/Education';
import Skills from './components/Skills';
import Experience from './components/Experience';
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
    // Smooth scroll behavior for anchor links
    useEffect(() => {
        // Initialize Google Analytics
        if (GOOGLE_ANALYTICS_ID && GOOGLE_ANALYTICS_ID !== "G-XXXXXXXXXX") {
            ReactGA.initialize(GOOGLE_ANALYTICS_ID);
            ReactGA.send({ hitType: "pageview", page: window.location.pathname });
        }

        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth'
                    });
                }
            });
        });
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
