import React, { Suspense, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Experience from './components/Experience';
import Projects from './components/Projects';
import Publications from './components/Publications';
import Contact from './components/Contact';
import Background3D from './components/Background3D';
import FinalYearProject from './components/FinalYearProject'; // Import FYP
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
                document.querySelector(this.getAttribute('href')).scrollIntoView({
                    behavior: 'smooth'
                });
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
                <Experience />
                <FinalYearProject />
                <Projects />
                <Publications />
                <div className="relative z-0">
                    <Contact />
                </div>
            </div>
        </div>
    );
};

export default App;
