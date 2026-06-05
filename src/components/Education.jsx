import React from 'react';
import { VerticalTimeline, VerticalTimelineElement } from 'react-vertical-timeline-component';
import 'react-vertical-timeline-component/style.min.css';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { EDUCATION } from '../constants';
import { GraduationCap } from 'lucide-react';
import '../styles/Education.css';

const EducationCard = ({ education }) => (
    <VerticalTimelineElement
        contentStyle={{ 
            background: 'rgba(255, 255, 255, 0.02)', 
            backdropFilter: 'blur(20px)', 
            color: '#fff', 
            border: '1px solid rgba(255, 255, 255, 0.08)',
            boxShadow: '0 4px 30px rgba(0, 0, 0, 0.5)'
        }}
        contentArrowStyle={{ borderRight: '7px solid rgba(255, 255, 255, 0.08)' }}
        date={education.date}
        iconStyle={{ 
            background: '#000', 
            border: '2px solid var(--accent-purple)',
            boxShadow: '0 0 15px var(--accent-purple)'
        }}
        icon={<GraduationCap style={{ color: 'var(--accent-purple)' }} />}
    >
        <div>
            <h3 className="timeline-title">{education.degree}</h3>
            <p className="timeline-subtitle">{education.school}</p>
        </div>

        <p className="timeline-description">
            {education.description}
        </p>

        <div className="timeline-tags">
            {education.details.map((detail, index) => (
                <span key={index} className="timeline-tag">
                    {detail}
                </span>
            ))}
        </div>
    </VerticalTimelineElement>
);

const Education = () => {
    return (
        <div className="education-section">
            <motion.div>
                <p className="sub-title">Academics</p>
                <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Education.</h2>
            </motion.div>
            <div className="timeline-container">
                <VerticalTimeline lineColor="rgba(188, 19, 254, 0.2)">
                    {EDUCATION.map((edu, index) => (
                        <EducationCard key={index} education={edu} />
                    ))}
                </VerticalTimeline>
            </div>
        </div>
    );
};

export default SectionWrapper(Education, "education");
