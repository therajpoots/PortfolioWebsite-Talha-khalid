// Everything the site says lives here. Edit this file and both the page and the film follow.

export const person = {
  name: 'Rana Talha Khalid',
  nameUrdu: 'رانا طلحہ خالد',
  place: 'Lahore, Pakistan',
  cv: '/Rana-Talha-Khalid-CV.pdf',
  // Put together in the browser on request, so that mail harvesters do not find it in the page.
  mail: { user: 'talha.k.rajpoot', host: 'gmail.com' },
  links: {
    linkedin: 'https://www.linkedin.com/in/rana-talha-khalid-a0759923b',
    scholar: 'https://scholar.google.com/citations?user=5fxhlsQAAAAJ&hl=en',
    researchgate: 'https://www.researchgate.net/profile/Rana-Khalid-11',
    github: 'https://github.com/therajpoots',
  },
};

export const site = {
  url: 'https://talha-biomedical.netlify.app/',
  title: 'Rana Talha Khalid, biomedical engineer',
  description:
    'Biomedical engineer from Lahore. Wearable biosensors, cardiac devices, EEG decoding and the open-source tools Pulse and Biosim. Nine papers, told as a film you scroll.',
};

export const opening = {
  lead: 'Biomedical engineer from Lahore. I build sensors, devices and models that read the body’s signals.',
};

export const rhythms = [
  { id: 'sinus', label: 'Sinus' },
  { id: 'fast', label: 'Running' },
  { id: 'afib', label: 'AFib' },
  { id: 'pvc', label: 'Extra beats' },
];

// ---------------------------------------------------------------- the heart

export const heart = [
  {
    cue: 'wards',
    when: '2023',
    title: 'First I learned the machines.',
    text: [
      'Two months at Doctors Hospital in Lahore with cardiac monitors, ventilators and a 1.5 T MRI scanner. A year later, at Endokare, the image sensors inside endoscopes.',
    ],
    skills: ['Patient monitors', 'Ventilators', 'MRI', 'CCD and CMOS sensors'],
  },
  {
    cue: 'upec',
    when: '2024 to 2025',
    title: 'Then I built my own.',
    text: [
      'UPEC sits on the chest and records ECG, heart sounds and pulse at the same moment. A hybrid neural network reads them and flags arrhythmia and heart disease in real time, with an AUC above 97%.',
      'It was my final-year project, from the analogue front end to the classifier.',
    ],
    skills: ['Analogue front end', 'ESP32', 'PCB design', 'Wavelet denoising', 'CNN-Transformer'],
    link: {
      label: 'UPEC on GitHub',
      href: 'https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics',
    },
  },
  {
    cue: 'age',
    when: '2026',
    title: 'How old does a heart look?',
    text: [
      'An ECG carries your age. The model I built with five co-authors reads it from twelve leads with a mean error of 6.93 years on 2,151 recordings it had never seen, 16% lower than the network we started from. The gain carried over to 11,918 ECGs from three other cohorts.',
      'Code and protocols are public, the manuscript is in preparation.',
    ],
    skills: ['PyTorch', 'ResNet', 'Transfer learning', 'Integrated gradients'],
    link: {
      label: 'ECG age study on GitHub',
      href: 'https://github.com/therajpoots/A-ResNet-Based-Framework-for-ECG-Cardiac-Age-Estimation-with-Integrated-Gradients-Explainability',
    },
  },
];

export const artery = {
  title: 'Follow the blood.',
  text: 'From the aortic arch up the left carotid, about 25 centimetres to the brain, along the real course of the artery.',
};

// ---------------------------------------------------------------- the brain

export const brain = [
  {
    cue: 'geoflow',
    when: '2026',
    title: 'One decoder, from 64 electrodes down to 3.',
    text: [
      'GeoFlowNet reads imagined movement from EEG. It learns each person’s resting signature, keeps working when the headset changes, and says how sure it is, with a formal coverage guarantee.',
      'On people it had never trained on it is right 93.4% of the time (± 3.2), 19.1 points above the baseline, across 27 people and three datasets.',
    ],
    skills: ['Riemannian geometry', 'Hypernetworks', 'Conformal prediction', 'EEG'],
  },
  {
    cue: 'rehab',
    when: '2025',
    title: 'Think of moving, and the hand moves.',
    text: [
      'A game for people relearning to use a hand after a stroke. A CNN-Transformer reads a single EEG channel, drives an animated hand and hands out medals for effort. Test accuracy on the 3D-ARM-Gaze dataset is 88.3%.',
    ],
    skills: ['TensorFlow', 'Signal cleaning', 'Real-time feedback'],
    link: {
      label: 'Stroke rehabilitation on GitHub',
      href: 'https://github.com/therajpoots/EEG-Driven-Motor-Imagery-Classification-for-Gamified-Stroke-Rehabilitation',
    },
  },
  {
    cue: 'medargue',
    when: '2025',
    title: 'A diagnosis should survive an argument.',
    text: [
      'MedArgue gives a patient case to a panel of AI agents whose job is to disagree. Fifteen steps later the clinician has a ranked differential with every citation checked against its DOI, and no raw patient data has left the machine.',
    ],
    skills: ['DeepSeek-V3 and R1', 'MCP server', 'FastAPI', 'Kotlin', 'De-identification'],
    image: {
      src: '/media/medargue.webp',
      width: 1280,
      height: 579,
      alt: 'MedArgue: the case on the left, the live debate in the middle, the ranked diagnoses on the right.',
    },
  },
];

// ---------------------------------------------------------------- the papers

export const papersIntro = {
  title: 'Nine papers, drawn to scale.',
  text: 'Each summit is one paper on what sits between skin and signal. Each contour line is one point of the journal’s impact factor.',
  note: 'Impact factors: JCR 2026 release.',
  skills: ['Conductive hydrogels', 'PVDF', 'MXene', 'Electrospun nanofibres', 'COMSOL'],
};

export const papersOutro = {
  text: 'Written with colleagues at City University of Hong Kong, ETH Zürich, Khalifa University and Mälardalen University.',
};

// In order of publication. `factor` is the journal impact factor (JCR 2026), `cited` the Crossref
// count on 26 December 2026; the page asks Crossref for the current count when it opens.
export const papers = [
  {
    title: 'Reshaping the healthcare world by AI-integrated wearable sensors following COVID-19',
    authors: ['Khan B', 'Khalid RT', 'Wara KU', 'Masrur MH', 'Khan S', 'Khan WU', 'Amara U', 'Abdullah S'],
    journal: 'Chemical Engineering Journal',
    reference: '505, 159478',
    year: 2025,
    factor: 12.5,
    cited: 29,
    doi: '10.1016/j.cej.2025.159478',
  },
  {
    title: 'Hybrid sensor integration in wearable devices for improved cardiovascular health monitoring',
    authors: ['Khan B', 'Khan W', 'Masrur MH', 'Khalid RT', 'Awais M', 'Khan B', 'Khoo BL', 'Abdullah S'],
    journal: 'Journal of Science: Advanced Materials and Devices',
    reference: '10(2), 100889',
    year: 2025,
    factor: 6.9,
    cited: 24,
    doi: '10.1016/j.jsamd.2025.100889',
  },
  {
    title:
      'Advances in polyvinylidene fluoride (PVDF) for self-powered wearable physiological monitoring and energy harvesting applications',
    authors: ['Khan B', 'Khalid RT', 'Masrur MH', 'Awais M', 'Imdad N', 'Hilal ME', 'Khan WU', 'Riaz Z', 'Ahmed SB', 'Khan B', 'Amara U', 'Khoo BL'],
    journal: 'Nano Energy',
    reference: '143, 111296',
    year: 2025,
    factor: 16.7,
    cited: 50,
    doi: '10.1016/j.nanoen.2025.111296',
  },
  {
    title:
      'A semi-automated framework for standardized vertebral measurement with enhanced reproducibility in lumbar spine MRI analysis',
    authors: ['Masrur MH', 'Khalid RT', 'Wara KU', 'Alber A', 'Ahmad F', 'Bibi Z', 'Hussain J'],
    journal: 'Materials Proceedings',
    reference: '23(1), 5',
    year: 2025,
    factor: 0,
    cited: 1,
    doi: '10.3390/materproc2025023005',
  },
  {
    title: 'Electrospun nanofibers for wearable cardiovascular health monitoring',
    authors: ['Khan B', 'Khalid RT', 'Amara U', 'Imdad N', 'Masrur MH', 'Awais M', 'Laghari AQ', 'Khan B', 'Elgendi M', 'Khoo BL', 'Abdullah S'],
    journal: 'Journal of Science: Advanced Materials and Devices',
    reference: '10(4), 101030',
    year: 2025,
    factor: 6.9,
    cited: 12,
    doi: '10.1016/j.jsamd.2025.101030',
  },
  {
    title: 'Next-generation wearable ECG systems: soft materials, AI integration, and personalized healthcare applications',
    authors: ['Khan B', 'Khalid RT', 'Masrur MH', 'Awais M', 'Khan B', 'Khoo BL'],
    journal: 'Chemical Engineering Journal',
    reference: '525, 170117',
    year: 2025,
    factor: 12.5,
    cited: 30,
    doi: '10.1016/j.cej.2025.170117',
  },
  {
    title:
      'Advancements in ultrasound gel pad technologies: enhancing diagnostic precision, procedural efficiency, and therapeutic applications',
    authors: ['Wara KU', 'Masrur MH', 'Khalid RT', 'Malik H', 'Tariq K', 'Alber A', 'Song SE', 'Hussain J', 'Abdullah S'],
    journal: 'Gels',
    reference: '12(5), 447',
    year: 2026,
    factor: 6.4,
    cited: 0,
    doi: '10.3390/gels12050447',
  },
  {
    title: 'MXene-based piezoelectric and triboelectric energy harvesters for personalized monitoring and therapeutics',
    authors: ['Khan B', 'Khalid RT', 'Khan B', 'Masrur MH', 'Hilal ME', 'Elgendi M', 'Khoo BL'],
    journal: 'Small',
    reference: '22(40), e74020',
    year: 2026,
    factor: 11.8,
    cited: 6,
    doi: '10.1002/smll.74020',
  },
  {
    title: 'Emerging trends in conductive PVA hydrogels for wearable personalised health monitoring',
    authors: ['Khan B', 'Khalid T', 'Hilal ME', 'Hassan M', 'Khan B', 'Shokurov AV', 'Menon C', 'Elgendi M', 'Khoo BL'],
    journal: 'Progress in Materials Science',
    reference: '163, 101769',
    year: 2026,
    factor: 42.9,
    cited: 17,
    doi: '10.1016/j.pmatsci.2026.101769',
  },
];

// ---------------------------------------------------------------- open source

const pulseRepository = 'https://github.com/therajpoots/pulse-system-monitor';

export const pulse = {
  repository: pulseRepository,
  title: 'Then I took the pulse of a computer.',
  text: [
    'Pulse is a system monitor for Windows and Linux in one 12 MB file, written in Rust. It watches a machine the way a ward monitor watches a patient. What a PC does not report, it calls “not reported” instead of guessing.',
  ],
  skills: ['Rust', 'HLSL', 'OpenGL', 'GPU drivers', 'Windows and Linux internals'],
  version: '0.7.4',
  windows: `${pulseRepository}/releases/latest/download/Pulse.exe`,
  linux: 'curl -fsSL https://raw.githubusercontent.com/therajpoots/pulse-system-monitor/main/install.sh | sh',
  terms: 'Free, MIT licence, no account, no telemetry.',
  views: [
    {
      clip: 'pulse-map',
      width: 1120,
      height: 682,
      title: 'Where your data goes',
      text: 'A line from your PC to every place it talks to. Green comes in, blue goes out, and the lookup never leaves your machine.',
    },
    {
      clip: 'pulse-gpu',
      width: 1040,
      height: 798,
      title: 'The real GPU load',
      text: 'Task Manager often shows 0% while an AI model trains. Pulse asks the driver itself.',
    },
    {
      clip: 'pulse-games',
      width: 1120,
      height: 790,
      title: 'Every game session, kept',
      text: 'Average, 1% lows, stutters and temperatures, compared across weeks and drivers.',
    },
    {
      clip: 'pulse-diagnosis',
      width: 1040,
      height: 742,
      title: 'Diagnosis in plain words',
      text: '59 rules watch heat, memory, drives, network and battery, and say what to do about it.',
    },
    {
      clip: 'pulse-bench',
      width: 860,
      height: 446,
      title: 'Benchmarks to watch',
      text: '33 tests, from matrix maths to a path-traced studio and this mountain lake.',
    },
  ],
};

export const biosim = {
  title: 'Break it before a patient does.',
  text: [
    'An algorithm that has only seen clean recordings fails on real people. Biosim, my Python library, makes realistic body signals and then adds what ruins them: electrode drift, motion, mains hum, lost packets.',
    'Here the front line is clean and every line behind it is noisier. The heartbeats on this page come from Biosim too.',
  ],
  skills: ['Python', 'Signal processing', 'Packaging on PyPI', 'EDF and WFDB formats'],
  install: 'pip install biosignal-simulator',
  links: [
    { label: 'Biosim on PyPI', href: 'https://pypi.org/project/biosignal-simulator/' },
    { label: 'Source on GitHub', href: 'https://github.com/therajpoots/Biosim' },
  ],
  signals: [
    { id: 'ecg', label: 'ECG' },
    { id: 'ppg', label: 'Pulse wave' },
    { id: 'eeg', label: 'EEG' },
    { id: 'emg', label: 'Muscle' },
    { id: 'resp', label: 'Breath' },
  ],
};

// ---------------------------------------------------------------- teaching

export const teaching = {
  when: 'Since October 2025',
  title: 'Now I teach it.',
  text: [
    'I am a lab engineer at Riphah International University in Lahore, where I studied. I run the biomedical labs and supervise student projects, five so far.',
  ],
  portrait: {
    src: '/media/portrait.webp',
    small: '/media/portrait-small.webp',
    width: 824,
    height: 1024,
    alt: 'Rana Talha Khalid on a balcony above a mountain valley.',
  },
  projects: [
    {
      title: 'HealthFi',
      text: 'ICU signals in real time: anomaly detection and automatic clinical notes',
      field: 'Critical care',
      href: 'https://github.com/therajpoots/ICU-patient-Sim',
    },
    { title: 'VeriDX', text: 'Graph retrieval for the differential diagnosis of protein-related diseases', field: 'Diagnostics' },
    { title: 'Transparent breast cancer diagnostics', text: 'An MCP server that explains its result and writes the report', field: 'Oncology' },
    { title: 'After an ACL injury', text: 'Rehabilitation that adapts to sensor feedback', field: 'Rehabilitation' },
    { title: 'Indoor air', text: 'Edge AI that measures air quality and acts on it, zone by zone', field: 'Environmental health' },
  ],
};

// ---------------------------------------------------------------- the credits

export const credits = [
  {
    title: 'Experience',
    rows: [
      { left: 'Lab Engineer', right: 'Riphah International University, Lahore', note: 'Oct 2025 to present' },
      { left: 'Undergraduate Research Assistant', right: 'Biosensors Lab, Riphah International University', note: 'May 2024 to Jun 2025. Hydrogel heart-rate sensor in COMSOL, Transformer-CNN for ECG classification with 92% accuracy' },
      { left: 'Biomedical Engineering Trainee', right: 'Endokare, Pakistan', note: 'Aug to Sep 2024' },
      { left: 'Biomedical Engineering Trainee', right: 'Doctors Hospital & Medical Centre, Lahore', note: 'Aug to Sep 2023. Also supported the Punjab Healthcare Commission compliance audit' },
    ],
  },
  {
    title: 'Education',
    rows: [
      { left: 'B.Sc. Biomedical Engineering', right: 'Riphah International University, Lahore', note: '2021 to 2025. CGPA 3.80 of 4.00' },
    ],
  },
  {
    title: 'Skills',
    rows: [
      { left: 'Machine learning', right: 'PyTorch, TensorFlow, CNN, LSTM, Transformer, ResNet, integrated gradients, Grad-CAM' },
      { left: 'Biosignals', right: 'ECG, EEG and EMG feature extraction, wavelet denoising, digital signal processing' },
      { left: 'Simulation', right: 'COMSOL Multiphysics, MATLAB and Simulink, LabVIEW, Multisim, Proteus, SolidWorks' },
      { left: 'Hardware', right: 'PCB design, ESP32, Arduino, Raspberry Pi, PIC18' },
      { left: 'Software', right: 'Python, C++, C#, MATLAB, Flutter and Dart, Kotlin' },
      { left: 'Languages', right: 'English (professional), Urdu (native)' },
    ],
  },
  {
    title: 'Also built',
    rows: [
      { left: 'CardioRespiAnalyzer', right: 'MATLAB app that filters and analyses heart and lung sounds', note: '2023' },
      { left: 'Robotic arm', right: 'Follows a hand through an MPU6050 motion sensor, with PID control', note: '2023' },
      { left: 'PVA hydrogel heart-rate sensor', right: 'Modelled in COMSOL at five beam lengths from 300 to 350 µm', note: '2024' },
    ],
  },
  {
    title: 'Recognition',
    rows: [
      { left: 'First runner-up', right: 'ETECTE’23, poster on AI-enhanced wearable sensors' },
      { left: 'Tameer Scholarship', right: 'Top of the class, first or second' },
      { left: 'Mukhawat Scholarship', right: '50% tuition waiver' },
      { left: 'Pioneer and mentorship awards', right: 'Riphah Society of Engineering and Sciences' },
      { left: 'Debate', right: 'Inter-university champion, twice' },
    ],
  },
  {
    title: 'Leadership and service',
    rows: [
      { left: 'Co-founder and technical lead', right: 'Riphah Society of Engineering and Sciences', note: 'Since 2023. 8+ workshops, 3 industry events' },
      { left: 'Blood donation', right: '34 drives, with Al-Khidmat Foundation for thalassaemia patients' },
      { left: 'Crisis Text Line', right: 'Volunteer crisis counsellor' },
    ],
  },
  {
    title: 'Certificates',
    rows: [
      { left: 'Machine Learning Specialization', right: 'DeepLearning.AI and Stanford', note: '2025' },
      { left: 'Cancer Biology Specialization', right: 'Johns Hopkins University', note: '2025' },
      { left: 'Healthcare Systems Engineering', right: 'Johns Hopkins University', note: '2023' },
      { left: 'Writing a Scientific Paper', right: 'École Polytechnique', note: '2023' },
      { left: 'Healthcare Data Literacy', right: 'UC San Diego', note: '2023' },
      { left: 'MATLAB and App Building', right: 'MathWorks', note: '2023' },
    ],
  },
];

export const contact = {
  title: 'Write to me.',
  text: 'About research, a device, or a question on one of the papers.',
};

export const colophon = [
  'Heart, arteries and brain are built from BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.',
  'Coastlines: Natural Earth. Heart signals: Biosim. Typefaces: Anybody and Mona Sans.',
];

export const chapters = [
  { id: 'top', label: 'Opening', nav: false },
  { id: 'heart', label: 'Heart', nav: true },
  { id: 'brain', label: 'Brain', nav: true },
  { id: 'papers', label: 'Papers', nav: true },
  { id: 'pulse', label: 'Pulse', nav: true },
  { id: 'biosim', label: 'Biosim', nav: false },
  { id: 'teaching', label: 'Teaching', nav: false },
  { id: 'credits', label: 'Credits', nav: true },
  { id: 'contact', label: 'Contact', nav: true },
];
