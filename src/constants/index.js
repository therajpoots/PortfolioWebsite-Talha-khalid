import {
    Building2,
    GraduationCap,
    Code,
    Brain,
    Microscope,
    Award,
    Globe,
    Linkedin,
    Github,
    Mail
} from 'lucide-react';

export const PERSONAL_INFO = {
    name: "Rana Talha Khalid",
    role: "Biomedical Engineer",
    description: "Aspiring Biomedical Researcher specializing in Smart Biomaterials, AI-driven Biosensors, Wearable Technologies, End to End AI based applications based on biosignals like ECG, EEG, PCG, Medical image analysis using Advanced AI algorithms and personalized healthcare solutions.",
    email: "talha.k.rajpoot@gmail.com",
    location: "Lahore, Pakistan",
    social: {
        linkedin: "https://www.linkedin.com/in/rana-talha-khalid-a0759923b",
        github: "https://github.com/therajpoots",
        researchgate: "https://www.researchgate.net/profile/Rana-Khalid-11",
        googleScholar: "https://scholar.google.com.pk/citations?user=5fxhlsQAAAAJ&hl=en&authuser=2"
    }
};

export const GOOGLE_ANALYTICS_ID = import.meta.env.VITE_GOOGLE_ANALYTICS_ID;


export const NAV_LINKS = [
    { id: "about", title: "About" },
    { id: "education", title: "Education" },
    { id: "publications", title: "Publications" },
    { id: "skills", title: "Skills" },
    { id: "experience", title: "Experience" },
    { id: "projects", title: "Projects" },
    { id: "courses", title: "Courses" },
    { id: "achievements", title: "Achievements" },
    { id: "contact", title: "Contact" },
];

export const ABOUT = {
    text: "Rana Talha Khalid is a passionate Biomedical Engineering graduate from Riphah International University, Lahore, Pakistan, dedicated to advancing Smart Biomaterials, AI-driven Biosensors, and Wearable Technologies for early disease detection and personalized healthcare management. Proficient in COMSOL Multiphysics (material and biosensor simulation), MATLAB, LabVIEW, and SolidWorks for modeling and design. Experienced in circuit simulation using Proteus, Multisim, and EasyEDA, and in microcontroller programming with Arduino, Raspberry Pi, and PIC. Skilled in AI model development using TensorFlow, PyTorch, and Python, focusing on biosignal processing, deep learning (CNN, LSTM, Transformers), and device optimization. Adept at Flutter and Dart for mobile health app development.",
    stats: [
        { value: "5+", label: "Projects" },
        { value: "6", label: "Publications" }, // Removed asterisk, treat as verified
        { value: "1+", label: "Lab Experience" }
    ]
};

export const EDUCATION = [
    {
        school: "Riphah International University, Lahore, Pakistan",
        degree: "Bachelor of Science in Biomedical Engineering",
        date: "Oct 2021 – Jun 2025",
        status: "Completed",
        description: "Specialized in biomedical systems, materials processing, and engineering simulation. Developed strong analytical, programming, and research skills with a focus on innovation and technology integration in healthcare.",
        details: ["CGPA: 3.77 / 4.00", "IELTS: 7 Bands Overall"]
    }
];

export const PUBLICATIONS = [
    {
        title: "Advances in Polyvinylidene Fluoride (PVDF) for Self-Powered Wearable Physiological Monitoring and Energy Harvesting Applications",
        journal: "Nano Energy",
        impact: "Impact Factor: 17.1 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.nanoen.2025.111296",
        link: "https://doi.org/10.1016/j.nanoen.2025.111296"
    },
    {
        title: "Reshaping the Healthcare World by AI-Integrated Wearable Sensors Following COVID-19",
        journal: "Chemical Engineering Journal",
        impact: "Impact Factor: 13.2 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.cej.2025.159478",
        link: "https://doi.org/10.1016/j.cej.2025.159478"
    },
    {
        title: "Electrospun Nanofibers for Wearable Cardiovascular Health Monitoring",
        journal: "Journal of Science: Advanced Materials and Devices",
        impact: "Impact Factor: 6.7 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.jsamd.2025.101030",
        link: "https://doi.org/10.1016/j.jsamd.2025.101030"
    },
    {
        title: "Next-generation wearable ECG systems: Soft materials, AI integration, and personalized healthcare applications",
        journal: "Chemical Engineering Journal",
        impact: "Impact Factor: 13.2 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.cej.2025.170117",
        link: "https://doi.org/10.1016/j.cej.2025.170117"
    },
    {
        title: "Hybrid Sensor Integration in Wearable Devices for Improved Cardiovascular Health Monitoring",
        journal: "Journal of Science: Advanced Materials and Devices",
        impact: "Impact Factor: 6.7 (Q1)",
        role: "4th Author",
        doi: "10.1016/j.jsamd.2025.100889",
        link: "https://doi.org/10.1016/j.jsamd.2025.100889"
    },
    {
        title: "A Semi-Automated Framework for Standardized Vertebral Measurement with Enhanced Reproducibility in Lumbar Spine MRI Analysis",
        journal: "Material Proceedings",
        impact: "Proceedings Paper",
        role: "Co – First Author",
        doi: "10.3390/materproc2025023005",
        link: "https://doi.org/10.3390/materproc2025023005"
    }
];

export const SKILLS = [
    {
        category: "Material Processing",
        icon: Microscope,
        items: ["COMSOL Multiphysics", "Thermal analysis", "Material degradation analysis"]
    },
    {
        category: "3D Model Design",
        icon: Box, // Using generic Box if Cube not available, or define custom map
        items: ["SolidWorks", "SketchUp"]
    },
    {
        category: "Math & Simulation",
        icon: Activity,
        items: ["COMSOL Multiphysics", "Python & MATLAB", "AutoCAD", "Circuit Design"]
    },
    {
        category: "Microcontrollers",
        icon: Cpu,
        items: ["Arduino", "Raspberry Pi", "PIC 18"]
    },
    {
        category: "Development",
        icon: Code,
        items: ["Flutter & Dart", "C++, C#", "Python (TensorFlow, PyTorch)"]
    },
    {
        category: "AI & ML",
        icon: Brain,
        items: ["Deep Neural Networks", "Biosignal processing", "Custom AI models"]
    }
];

// Note: Lucide icons can be mapped in the component, here we keep data clean
export const EXPERIENCE = [
    {
        role: "Lab Engineer",
        company: "Riphah International University Lahore, Pakistan",
        date: "Oct 2025 – Present",
        status: "Current",
        description: "Conduct lab sessions and experiments, guiding students through hands-on activities to reinforce engineering concepts and ensure safe, effective use of laboratory equipment. Perform administrative tasks, and supervise student projects."
    },
    {
        role: "Undergrad Research Assistant",
        company: "Biosensors Lab, Riphah International University",
        date: "May 2024 – June 2025",
        description: "Worked on Modeling and Simulation of Hydrogel-based Heart Rate sensors using COMSOL Multiphysics. Developed a hybrid AI model (Transformer + CNN) using TensorFlow for ECG classification, achieving 92% accuracy."
    },
    {
        role: "Biomedical Trainee",
        company: "ENDOKARE, Pakistan",
        date: "August 2024 – September 2024",
        description: "Worked on endoscopic systems focusing on CCD and CMOS sensors for real-time imaging. Assisted in preparing technical documentation and client-facing presentations."
    },
    {
        role: "Biomedical Trainee",
        company: "Doctors Hospital and Medical Centre, Lahore",
        date: "August 2023 – September 2023",
        description: "Analyzed operational principles of cardiac monitors, ventilators, and MRI systems. Assisted in regulatory compliance and audit during the Punjab Healthcare Commission visit."
    }
];

export const PROJECTS = [
    {
        title: "UPEC: A Multi-Modal AI-Powered Device",
        date: "2024 – 2025",
        description: "Multi-Modal AI-Powered Device for Portable ECG, PCG, and PPG Cardiac Diagnostics. Developed a compact handheld device classifying diseases using a Hybrid LSTM-CNN network (AUC >97%).",
        image: "/ucpe.jpg",
        link: "https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics"
    },
    {
        title: "EEG-Driven Motor Imagery Classification",
        date: "2025",
        description: "Gamified Stroke Rehabilitation system using CNN-Transformer–based EEG classification (88% accuracy). Powers a neurorehabilitation platform with real-time biofeedback.",
        image: "/eeg.jpg",
        link: "https://github.com/therajpoots/EEG-Driven-Motor-Imagery-Classification-for-Gamified-Stroke-Rehabilitation"
    },
    {
        title: "PVA Hydrogel-Based Heart Rate Model",
        date: "2024",
        description: "Modeled and simulated hydrogel-based heart rate sensor using COMSOL Multiphysics to explore bio-mechanical response and performance characteristics.",
        image: "/pva.jpg"
    },
    {
        title: "CardioRespiAnalyzer",
        date: "2023",
        description: "Designed a MATLAB app for cardiovascular and respiratory sound analysis using advanced filtering, spectral analysis, and real-time visualization tools.",
        image: "/cb.jpg"
    },
    {
        title: "Gesture-Controlled Robotic Arm",
        date: "2023",
        description: "Built a robotic arm using MPU6050 sensor and Arduino to control motion based on hand gestures, enhancing intuitive robotics design.",
        image: "/robot.jpg"
    },
    {
        title: "Hepatic Cancer Therapy Model",
        date: "2024",
        description: "Modeled and simulated multimodal hepatic cancer therapy in COMSOL, integrating thermal and drug transport models for treatment optimization.",
        image: "/cancer.jpg"
    }
];

export const COURSES = [
    {
        title: "Machine Learning Specialization",
        provider: "DeepLearning.AI & Stanford University",
        year: "2025",
        details: ["Supervised Machine Learning", "Advanced Learning Algorithms", "Unsupervised Learning, Recommenders, RL"]
    },
    {
        title: "Cancer Biology Specialization",
        provider: "Johns Hopkins University",
        year: "2025",
        details: ["Intro to Biology of Cancer", "Understanding Cancer Metastasis", "Understanding Prostate Cancer"]
    },
    {
        title: "Healthcare Data Literacy",
        provider: "University of California",
        year: "2023"
    },
    {
        title: "Foundations of Healthcare Systems Engineering",
        provider: "Johns Hopkins University",
        year: "2023"
    },
    {
        title: "How to Write and Publish a Scientific Paper",
        provider: "École Polytechnique",
        year: "2023"
    },
    {
        title: "MATLAB Onramp & App Building Onramp",
        provider: "MathWorks",
        year: "2023"
    }
];

export const ACHIEVEMENTS = [
    {
        type: "Awards",
        list: [
            "1st Runner-Up position at ETECTE'23 for poster on AI-Enhanced Wearable Sensors",
            "Mukhawat Scholarship — 50% Tuition Fee Coverage (CGPA > 3.50)",
            "Tameer Scholarship — 100% to 75% Tuition Fee Coverage (Top positions)",
            "Forward-Thinking Pioneer Award (RSES)",
            "Mentorship Excellence Award (RSES)"
        ]
    },
    {
        type: "Leadership",
        role: "Technical Team Lead / Founding Member",
        organization: "Riphah Society of Engineering and Sciences (RSES)",
        duration: "Mar 2023 – Present",
        details: [
            "Co-founded the society to facilitate technical sessions.",
            "Organized 3 industry engagement activities and 8+ workshops."
        ]
    },
    {
        type: "Volunteering",
        list: [
            "Volunteered at 34 blood donation drives",
            "Won 2 debate competitions",
            "Active member of Al-Khidmat Foundation",
            "Member of Crisis Text Line (Crisis Counseling)"
        ]
    }
];

// Placeholder for icons not imported directly
import { Box, Activity, Cpu } from 'lucide-react';
