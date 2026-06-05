import React from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { ACHIEVEMENTS } from '../constants';
import { Award, Target, Heart, Award as TrophyIcon } from 'lucide-react';
import '../styles/Achievements.css';

const AchievementCard = ({ achievement, index }) => {
    const isAwards = achievement.type === "Awards";
    const isLeadership = achievement.type === "Leadership";
    
    // Choose icon and gradient border based on category
    let Icon = TrophyIcon;
    let cardClass = "awards-card";
    if (isLeadership) {
        Icon = Target;
        cardClass = "leadership-card";
    } else if (!isAwards) {
        Icon = Heart;
        cardClass = "volunteer-card";
    }

    return (
        <motion.div 
            whileHover={{ y: -5 }}
            className={`achievement-card ${cardClass}`}
        >
            <div className="achievement-header">
                <div className="achievement-badge">
                    <Icon className="achievement-badge-icon" />
                </div>
                <h3 className="achievement-type">{achievement.type}</h3>
            </div>

            {isLeadership && (
                <div className="leadership-info">
                    <h4 className="leadership-role">{achievement.role}</h4>
                    <p className="leadership-org">{achievement.organization} <span className="leadership-dur">({achievement.duration})</span></p>
                </div>
            )}

            <ul className="achievement-list">
                {(achievement.list || achievement.details).map((item, idx) => (
                    <li key={idx} className="achievement-item">
                        <span className="achievement-bullet"></span>
                        <span className="achievement-text">{item}</span>
                    </li>
                ))}
            </ul>
        </motion.div>
    );
};

const Achievements = () => {
    return (
        <div className="achievements-section">
            <motion.div>
                <p className="sub-title">Honors & Impact</p>
                <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Achievements.</h2>
            </motion.div>

            <div className="achievements-grid">
                {ACHIEVEMENTS.map((achievement, index) => (
                    <AchievementCard key={index} achievement={achievement} index={index} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Achievements, "achievements");
