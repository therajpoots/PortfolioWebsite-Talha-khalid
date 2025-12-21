import React from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { ABOUT, SKILLS } from '../constants';
import '../styles/About.css';

const About = () => {
    return (
        <div className="about-container">
            <motion.div>
                <p className="sub-title">Introduction</p>
                <h2 className="section-title">Overview.</h2>
            </motion.div>

            <motion.p
                className="about-text"
            >
                {ABOUT.text}
            </motion.p>

            {/* Stats */}
            <div className="stats-container">
                {ABOUT.stats.map((stat, index) => (
                    <div key={index} className="stat-item">
                        <span className="stat-number">{stat.value}</span>
                        <span className="stat-label">{stat.label}</span>
                    </div>
                ))}
            </div>

            {/* Skills Grid */}
            <div className="skills-grid">
                {SKILLS.map((skill, index) => (
                    <motion.div
                        key={skill.category}
                        className="skill-card"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: index * 0.1 }}
                    >
                        <div className="skill-icon-wrapper">
                            <skill.icon size={24} />
                        </div>
                        <h3 className="skill-title">{skill.category}</h3>
                        <ul className="skill-list">
                            {skill.items.map((item, idx) => (
                                <li key={idx} className="skill-list-item">
                                    <span className="dot" />
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(About, "about");
