import React from 'react';
import { VerticalTimeline, VerticalTimelineElement } from 'react-vertical-timeline-component';
import 'react-vertical-timeline-component/style.min.css';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { EXPERIENCE } from '../constants';
import { Briefcase } from 'lucide-react';
import '../styles/Experience.css';

const ExperienceCard = ({ experience }) => (
    <VerticalTimelineElement
        contentStyle={{ 
            background: 'rgba(255, 255, 255, 0.02)', 
            backdropFilter: 'blur(20px)', 
            color: '#fff', 
            border: '1px solid rgba(255, 255, 255, 0.08)',
            boxShadow: '0 4px 30px rgba(0, 0, 0, 0.5)'
        }}
        contentArrowStyle={{ borderRight: '7px solid rgba(255, 255, 255, 0.08)' }}
        date={experience.date}
        iconStyle={{ 
            background: '#000', 
            border: '2px solid var(--accent-cyan)',
            boxShadow: '0 0 15px var(--accent-cyan)'
        }}
        icon={<Briefcase style={{ color: 'var(--accent-cyan)' }} />}
    >
        <div>
            <h3 className="timeline-title">{experience.role}</h3>
            <p className="timeline-subtitle">{experience.company}</p>
        </div>

        <p className="timeline-description">
            {experience.description}
        </p>

        {experience.status && (
            <span className="timeline-status">
                {experience.status}
            </span>
        )}
    </VerticalTimelineElement>
);

const Experience = () => {
    return (
        <div className="experience-section">
            <motion.div>
                <p className="sub-title">My Journey</p>
                <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Work Experience.</h2>
            </motion.div>

            <div className="timeline-container">
                <VerticalTimeline lineColor="rgba(0, 242, 255, 0.2)">
                    {EXPERIENCE.map((exp, index) => (
                        <ExperienceCard key={index} experience={exp} />
                    ))}
                </VerticalTimeline>
            </div>
        </div>
    );
};

export default SectionWrapper(Experience, "experience");
