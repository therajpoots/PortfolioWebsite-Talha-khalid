import React from 'react';
import { motion } from 'framer-motion';
import SectionWrapper from './SectionWrapper';
import { COURSES } from '../constants';
import { Award, ShieldCheck } from 'lucide-react';
import '../styles/Courses.css';

const CourseCard = ({ course, index }) => {
    return (
        <motion.div 
            whileHover={{ y: -5 }}
            className="course-card"
        >
            <div className="course-header">
                <div className="course-badge">
                    <Award className="course-badge-icon" />
                </div>
                <span className="course-year">{course.year}</span>
            </div>
            
            <h3 className="course-title">{course.title}</h3>
            <p className="course-provider">{course.provider}</p>

            {course.details && course.details.length > 0 && (
                <ul className="course-details">
                    {course.details.map((detail, idx) => (
                        <li key={idx} className="course-detail-item">
                            <ShieldCheck className="check-icon" size={14} />
                            <span>{detail}</span>
                        </li>
                    ))}
                </ul>
            )}
        </motion.div>
    );
};

const Courses = () => {
    return (
        <div className="courses-section">
            <motion.div>
                <p className="sub-title">Continuous Learning</p>
                <h2 className="section-title" style={{ marginBottom: '2.5rem' }}>Certifications.</h2>
            </motion.div>

            <div className="courses-grid">
                {COURSES.map((course, index) => (
                    <CourseCard key={index} course={course} index={index} />
                ))}
            </div>
        </div>
    );
};

export default SectionWrapper(Courses, "courses");
