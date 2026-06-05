import React from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { SKILLS } from '../constants';
import '../styles/Skills.css';

const SkillCard = ({ skill, index }) => {
    const Icon = skill.icon;
    const isEven = index % 2 === 0;
    
    return (
        <motion.div 
            whileHover={{ y: -5, scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 300 }}
            className={`skill-card ${isEven ? 'cyan-glow' : 'purple-glow'}`}
        >
            <div className="skill-icon-wrapper">
                {Icon && <Icon className="skill-icon" />}
            </div>
            <h3 className="skill-category">{skill.category}</h3>
            <ul className="skill-items">
                {skill.items.map((item, idx) => (
                    <li key={idx} className="skill-item">
                        {item}
                    </li>
                ))}
            </ul>
        </motion.div>
    );
};

const Skills = () => {
    return (
        <div className="skills-section">
            <motion.div>
                <p className="sub-title">What I Bring to the Table</p>
                <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Technical Skills.</h2>
            </motion.div>

            <div className="skills-grid">
                {SKILLS.map((skill, index) => (
                    <SkillCard key={index} skill={skill} index={index} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Skills, "skills");
