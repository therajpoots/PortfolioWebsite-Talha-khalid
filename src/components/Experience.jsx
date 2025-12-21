import React from 'react';
import { VerticalTimeline, VerticalTimelineElement } from 'react-vertical-timeline-component';
import 'react-vertical-timeline-component/style.min.css';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { EXPERIENCE, EDUCATION } from '../constants';
import { Briefcase, GraduationCap } from 'lucide-react';
import '../styles/Experience.css';

const ExperienceCard = ({ experience }) => (
    <VerticalTimelineElement
        contentStyle={{ background: '#1d1836', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }}
        contentArrowStyle={{ borderRight: '7px solid  #232631' }}
        date={experience.date}
        iconStyle={{ background: '#383E56' }}
        icon={<Briefcase className="text-white" />}
    >
        <div>
            <h3 className="timeline-title">{experience.role}</h3>
            <p className="timeline-subtitle">
                {experience.company}
            </p>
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

const EducationCard = ({ education }) => (
    <VerticalTimelineElement
        contentStyle={{ background: '#1d1836', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' }}
        contentArrowStyle={{ borderRight: '7px solid  #232631' }}
        date={education.date}
        iconStyle={{ background: '#232631' }}
        icon={<GraduationCap className="text-white" />}
    >
        <div>
            <h3 className="timeline-title">{education.degree}</h3>
            <p className="timeline-subtitle">
                {education.school}
            </p>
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

const Experience = () => {
    return (
        <div className="experience-wrapper">
            {/* Experience Section */}
            <div id="experience">
                <motion.div>
                    <p className="sub-title">My Journey</p>
                    <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Work Experience.</h2>
                </motion.div>

                <div className="timeline-container">
                    <VerticalTimeline>
                        {EXPERIENCE.map((exp, index) => (
                            <ExperienceCard key={index} experience={exp} />
                        ))}
                    </VerticalTimeline>
                </div>
            </div>

            {/* Education Section */}
            <div id="education">
                <motion.div>
                    <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Education.</h2>
                </motion.div>
                <div className="timeline-container">
                    <VerticalTimeline>
                        {EDUCATION.map((edu, index) => (
                            <EducationCard key={index} education={edu} />
                        ))}
                    </VerticalTimeline>
                </div>
            </div>
        </div>
    );
};

export default SectionWrapper(Experience, "experience");
