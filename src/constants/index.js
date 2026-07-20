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
    role: "Biomedical Engineer • AI-Integrated Diagnostics",
    description: "Biomedical Engineer specializing in Smart Biomaterials, Wearable Biosensors, and AI-driven Diagnostics. Experienced in clinical device engineering, custom biosignal simulators, and deep-learning models for healthcare applications.",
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
    { id: "highlights", title: "Highlights" },
    { id: "education", title: "Education" },
    { id: "skills", title: "Skills" },
    { id: "experience", title: "Experience" },
    { id: "supervised", title: "Mentorship" },
    { id: "projects", title: "Projects" },
    { id: "publications", title: "Publications" },
    { id: "courses", title: "Courses" },
    { id: "achievements", title: "Achievements" },
    { id: "contact", title: "Contact" },
];

export const ABOUT = {
    text: "Rana Talha Khalid is a dedicated Biomedical Engineering graduate from Riphah International University, Lahore. He specializes in Smart Biomaterials, AI-driven Biosensors, and Wearable Technologies for clinical diagnostics and personalized health monitoring. With hands-on experience in COMSOL Multiphysics simulation, MATLAB, LabVIEW, and microcontroller prototyping, he bridges the gap between hardware instrumentation and advanced machine learning models (CNNs, LSTMs, Transformers). His work has been published in high-impact journals like Nano Energy and the Chemical Engineering Journal.",
    stats: [
        { value: "10+", label: "Projects" },
        { value: "9", label: "Publications" },
        { value: "1+", label: "Years Lab Experience" }
    ]
};

export const EDUCATION = [
    {
        school: "Riphah International University, Lahore, Pakistan",
        degree: "Bachelor of Science in Biomedical Engineering",
        date: "Oct 2021 – Jun 2025",
        status: "Completed",
        description: "Specialized in biomedical systems, materials processing, and engineering simulation. Developed strong analytical, programming, and research skills with a focus on innovation and technology integration in healthcare.",
        details: [
            "CGPA: 3.80 / 4.00",
            "Mukhawat Scholarship (50% tuition waiver)",
            "Tameer Scholarship (Top 1st–2nd in class)"
        ]
    }
];

export const PUBLICATIONS = [
    {
        title: "Emerging Trends in Conductive PVA Hydrogels for Wearable Personalised Health Monitoring",
        journal: "Progress in Materials Science",
        impact: "Impact Factor: 42.9 (Q1)",
        role: "Co-Author",
        doi: "10.1016/j.pmatsci.2026.101769",
        link: "https://www.sciencedirect.com/journal/progress-in-materials-science",
        year: "2026",
        featured: true
    },
    {
        title: "Advances in Polyvinylidene Fluoride (PVDF) for Self-Powered Wearable Physiological Monitoring and Energy Harvesting Applications",
        journal: "Nano Energy",
        impact: "Impact Factor: 17.1 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.nanoen.2025.111296",
        link: "https://doi.org/10.1016/j.nanoen.2025.111296",
        year: "2025"
    },
    {
        title: "Reshaping the Healthcare World by AI-Integrated Wearable Sensors Following COVID-19",
        journal: "Chemical Engineering Journal",
        impact: "Impact Factor: 12.5 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.cej.2025.159478",
        link: "https://doi.org/10.1016/j.cej.2025.159478",
        year: "2025"
    },
    {
        title: "Next-Generation Wearable ECG Systems: Soft Materials, AI Integration, and Personalized Healthcare Applications",
        journal: "Chemical Engineering Journal",
        impact: "Impact Factor: 12.5 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.cej.2025.170117",
        link: "https://doi.org/10.1016/j.cej.2025.170117",
        year: "2025"
    },
    {
        title: "MXene‐Based Piezoelectric and Triboelectric Energy Harvesters for Personalized Monitoring and Therapeutics",
        journal: "Small",
        impact: "Impact Factor: 11.8 (Q1)",
        role: "Co – First Author",
        doi: "10.1002/smll.74020",
        link: "https://doi.org/10.1002/smll.74020",
        year: "2026"
    },
    {
        title: "Hybrid Sensor Integration in Wearable Devices for Improved Cardiovascular Health Monitoring",
        journal: "Journal of Science: Advanced Materials and Devices",
        impact: "Impact Factor: 6.8 (Q1)",
        role: "4th Author",
        doi: "10.1016/j.jsamd.2025.100889",
        link: "https://doi.org/10.1016/j.jsamd.2025.100889",
        year: "2025"
    },
    {
        title: "Electrospun Nanofibers for Wearable Cardiovascular Health Monitoring",
        journal: "Journal of Science: Advanced Materials and Devices",
        impact: "Impact Factor: 6.8 (Q1)",
        role: "Co – First Author",
        doi: "10.1016/j.jsamd.2025.101030",
        link: "https://doi.org/10.1016/j.jsamd.2025.101030",
        year: "2025"
    },
    {
        title: "Advancements in Ultrasound Gel Pad Technologies: Enhancing Diagnostic Precision, Procedural Efficiency, and Therapeutic Applications",
        journal: "Gels",
        impact: "Impact Factor: 6.4 (Q1)",
        role: "3rd Author",
        doi: "10.3390/gels12050447",
        link: "https://doi.org/10.3390/gels12050447",
        year: "2025"
    },
    {
        title: "A Semi-Automated Framework for Standardized Vertebral Measurement with Enhanced Reproducibility in Lumbar Spine MRI Analysis",
        journal: "Materials Proceedings",
        impact: "Proceedings Paper",
        role: "Co – First Author",
        doi: "10.3390/materproc2025023005",
        link: "https://doi.org/10.3390/materproc2025023005",
        year: "2025"
    }
];

export const SUPERVISED_PROJECTS = [
    {
        title: "HealthFi: An End-to-End AI Architecture for Multi-Channel ICU Signal Processing, Real-Time Anomaly Detection, and Automated Clinical Documentation",
        description: "End-to-end AI framework for ICU environments, enabling multi-channel biosignal processing, real-time anomaly detection, and automated clinical documentation.",
        tags: ["ICU Monitoring", "Anomaly Detection", "Clinical NLP", "Real-Time AI"]
    },
    {
        title: "Model Context Protocol-Server Framework for Transparent Breast Cancer Diagnostics and Automated Reporting",
        description: "MCP-server based diagnostic pipeline for breast cancer detection with transparent, explainable AI outputs and automated radiology report generation.",
        tags: ["MCP Architecture", "Cancer Diagnostics", "Explainable AI", "Automation"]
    },
    {
        title: "Adaptive Rehabilitation System for ACL Injury Patients",
        description: "Smart rehabilitation system with adaptive exercise protocols for ACL injury recovery, using real-time sensor feedback and personalized progression algorithms.",
        tags: ["Rehabilitation", "Wearable Sensors", "Adaptive Algorithms", "Biomechanics"]
    },
    {
        title: "VeriDX: An MCP-Enabled Graph Retrieval-Augmented Generation Framework for Differential Diagnosis of Protein-Related Diseases",
        description: "Graph-based RAG framework using MCP protocols for differential diagnosis of protein-related diseases with retrieval-augmented reasoning.",
        tags: ["Graph RAG", "MCP", "Differential Diagnosis", "Proteomics"]
    },
    {
        title: "IoT-Enabled Indoor Air Quality Monitoring and Active Mitigation System with Edge AI and Quantum-Enhanced Multi-Zone Optimization",
        description: "IoT air quality monitoring platform combining edge AI inference with quantum-enhanced optimization for multi-zone environmental management.",
        tags: ["IoT", "Air Quality", "Edge AI", "Quantum Optimization"]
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
        company: "Riphah International University, Lahore, Pakistan",
        date: "Oct 2025 – Present",
        status: "Current",
        description: "Design and deliver BME lab sessions; mentor capstone projects in instrumentation, circuit design, and digital signal processing. Establish laboratory SOPs and safety protocols; supervise student research activities and provide structured academic evaluations."
    },
    {
        role: "Undergrad Research Assistant",
        company: "Biosensors Lab, Riphah International University",
        date: "May 2024 – June 2025",
        description: "Worked on Modeling and Simulation of Hydrogel-based Heart Rate sensors using COMSOL Multiphysics. Developed a hybrid AI model (Transformer + CNN) using TensorFlow for ECG classification, achieving 92% accuracy."
    },
    {
        role: "Biomedical Engineering Trainee",
        company: "ENDOKARE, Pakistan",
        date: "Aug – Sep 2024",
        description: "Characterised CCD/CMOS sensors in endoscopic imaging systems; prepared regulatory and client-facing technical documentation."
    },
    {
        role: "Biomedical Engineering Trainee",
        company: "Doctors Hospital & Medical Centre, Lahore, Pakistan",
        date: "Aug – Sep 2023",
        description: "Analysed cardiac monitors, ventilators, and 1.5 T MRI systems; assisted Punjab Healthcare Commission compliance audit team."
    }
];

export const PROJECTS = [
    {
        title: "Conformal Fusion for Robust Cross-Hardware EEG Motor Imagery Decoding",
        date: "2026",
        description: "GeoFlowNet — a multi-source information fusion architecture integrating heterogeneous EEG signals through spherical spline interpolation to a unified montage, encoding subject-specific resting-state covariance as a Fréchet-mean physiological fingerprint on the Riemannian manifold, and dynamically generating HyperSPDNet weights via a Subject-Conditioned Riemannian Hypernetwork. Wrapped by a geodesic conformal predictor with formal coverage guarantees. Achieves 93.4% ± 3.2% leave-one-subject-out accuracy across 27 subjects and three datasets (3- to 64-channel).",
        image: "/eeg-proj.png",
        link: "https://github.com/therajpoots",
        tags: ["Information Fusion", "BCI", "Riemannian Geometry", "Hypernetworks", "Conformal Prediction", "Uncertainty Quantification"]
    },
    {
        title: "Biosignal Simulator",
        date: "2025",
        description: "Open-source Python library for generating realistic synthetic biosignals (ECG, EEG, EMG, PPG). Supports configurable noise models, artefact injection, and multi-channel export for algorithm development and benchmarking.",
        image: "/biosim.jpg",
        link: "https://github.com/therajpoots/Biosim",
        featured: true,
        tags: ["Python", "Biosignal Processing", "Algorithm Design", "Open Source"]
    },
    {
        title: "UPEC: Multi-Modal Portable Cardiac Diagnostics Device",
        date: "2024 – 2025",
        description: "Handheld system capturing ECG, PCG, and PPG signals simultaneously. A hybrid LSTM-CNN classifier (AUC > 97%) delivers real-time cardiopulmonary disease detection and arrhythmia alerts.",
        image: "/ucpe.jpg",
        link: "https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics",
        tags: ["Hardware", "LSTM-CNN", "ECG/PPG/PCG", "Clinical AI"]
    },
    {
        title: "MedArgue: Adversarial Clinical Decision-Support System",
        date: "2025",
        description: "15-node adversarial multi-agent debate pipeline (DeepSeek-V3/R1) for differential diagnosis. Includes an Android Kotlin companion app, a 5-category MCP tool server, and local-first PHI boundary.",
        image: "/medargue.png",
        link: "https://github.com/therajpoots",
        tags: ["Multi-Agent AI", "DeepSeek", "Kotlin", "MCP Server"]
    },
    {
        title: "ECG Cardiac Age Estimation",
        date: "2025",
        description: "ResNet-based deep-learning framework estimating biological cardiac age from 12-lead ECG. Features an Integrated Gradients and Grad-CAM visualization pipeline for demographic explainability.",
        image: "/cardiac-age.png",
        link: "https://github.com/therajpoots",
        tags: ["Deep Learning", "ResNet", "Explainable AI", "Grad-CAM"]
    },
    {
        title: "EEG-Driven Motor Imagery Classification",
        date: "2025",
        description: "Gamified Stroke Rehabilitation system using CNN-Transformer–based EEG classification (88% accuracy). Powers a neurorehabilitation platform with real-time biofeedback.",
        image: "/eeg.jpg",
        link: "https://github.com/therajpoots/EEG-Driven-Motor-Imagery-Classification-for-Gamified-Stroke-Rehabilitation",
        tags: ["EEG", "Transformers", "Neurorehab", "Python"]
    },
    {
        title: "PVA Hydrogel-Based Heart Rate Model",
        date: "2024",
        description: "Modeled and simulated hydrogel-based heart rate sensor using COMSOL Multiphysics to explore bio-mechanical response and performance characteristics.",
        image: "/pva.jpg",
        tags: ["COMSOL", "Biosensors", "Hydrogels", "Biophysics"]
    },
    {
        title: "CardioRespiAnalyzer",
        date: "2023",
        description: "Designed a MATLAB app for cardiovascular and respiratory sound analysis using advanced filtering, spectral analysis, and real-time visualization tools.",
        image: "/cb.jpg",
        tags: ["MATLAB", "Signal Processing", "App Dev"]
    },
    {
        title: "Gesture-Controlled Robotic Arm",
        date: "2023",
        description: "Built a robotic arm using MPU6050 sensor and Arduino to control motion based on hand gestures, enhancing intuitive robotics design.",
        image: "/robot.jpg",
        tags: ["Arduino", "Hardware", "PID Control", "Sensors"]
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
