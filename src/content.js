// Everything the site says lives here. Edit this file and both the page and the film follow.

import { NAME } from './film/code.js';
import journals from './journals.json' with { type: 'json' };
import published from './papers.json' with { type: 'json' };
import scholar from './scholar.json' with { type: 'json' };

export const person = {
  name: 'Rana Talha Khalid',
  nameUrdu: 'رانا طلحہ خالد',
  place: 'Lahore, Pakistan',
  cv: '/Rana-Talha-Khalid-CV.pdf',
  // Mail address and phone number are sealed in src/contact.json, see tools/build_contact.py.
  links: {
    linkedin: 'https://www.linkedin.com/in/rana-talha-khalid-a0759923b',
    scholar: 'https://scholar.google.com/citations?user=5fxhlsQAAAAJ&hl=en',
    github: 'https://github.com/therajpoots',
    linktree: 'https://linktr.ee/talha.khaliid',
  },
};

export const site = {
  url: 'https://talha-biomedical.netlify.app/',
  title: 'Rana Talha Khalid, biomedical engineer',
  description:
    'Biomedical engineer from Lahore. Wearable biosensors, cardiac devices, EEG decoding and the open-source tools Pulse, Biosim and Bolo, told as a film you scroll.',
};

export const opening = {
  lead: 'Biomedical engineer from Lahore. I build sensors, devices and models that turn messy real-world signals into clear, useful answers.',
};

// ---------------------------------------------------------------- the narrator

// Between the chapters somebody speaks: one sentence that leads from what was to what comes.
// The name in front is the cue it leads to. How the words appear stands in src/narrator.js.
export const narrator = {
  wards: 'Everything alive sends a signal. In 2021 I began to learn how to listen.',
  upec: 'The machines stay in the hospital. Hearts do not.',
  degree: 'Four years of study fit into that small box.',
  age: 'The caps came down. The questions got harder.',
  decoder: 'Up here, everything talks at once.',
  rehab: 'And if a thought can be heard, what could it move?',
  medargue: 'One machine can be wrong. So I let several argue.',
  papers: 'What I learn, I write down.',
  pulse: 'Then a different kind of patient came in.',
  biosim: 'And how do you test a listener? With noise.',
  fiduwave: 'Making the signal is one thing. Knowing whether to trust it is another.',
  bolo: 'Then I built one that listens to me.',
  workshop: 'Some things you only learn with your hands.',
  teaching: 'And then I went back, to the other side of the bench.',
  contact: 'That was my signal. Now send me yours.',
};

export const rhythms = [
  { id: 'sinus', label: 'Sinus' },
  { id: 'fast', label: 'Running' },
  { id: 'afib', label: 'AFib' },
  { id: 'pvc', label: 'Extra beats' },
];

// For work that is still on its way through a journal: say what it is about and nothing else.
// No results, no figures, no title, no journal name, no link to its code, until the paper is out.
const unpublished = 'Unpublished manuscript. The results come here with the paper.';

// ---------------------------------------------------------------- the heart

// The title of a project is its real name, `what` says what it is, and the text begins with the story.
export const heart = [
  {
    cue: 'wards',
    when: '2023 and 2024',
    title: 'Clinical training',
    what: 'Doctors Hospital in Lahore, then Endokare',
    text: [
      'First I met the machines that already listen. Two months with cardiac monitors, ventilators and a 1.5 T MRI scanner at the hospital, and a year later the image sensors inside endoscopes at Endokare.',
    ],
    skills: ['Patient monitors', 'Ventilators', 'MRI', 'CCD and CMOS sensors', 'Technical documentation'],
  },
  {
    cue: 'upec',
    when: '2024 to 2025',
    title: 'UPEC',
    what: 'Multi-modal portable cardiac diagnostics device',
    text: [
      'So I built one that goes along. UPEC records ECG, heart sounds and pulse at the same moment. A hybrid neural network reads them and flags arrhythmia and heart disease in real time, with an AUC above 97%.',
      'It was my final-year project, from the analogue front end to the classifier.',
    ],
    skills: ['Analogue front end', 'ESP32', 'PCB design', 'Wavelet denoising', 'CNN-Transformer', 'Final-year project lead'],
    link: {
      label: 'UPEC on GitHub',
      href: 'https://github.com/therajpoots/UPEC-A-Multi-Modal-AI-Powered-Device-for-Portable-ECG-PCG-and-PPG-Cardiac-Diagnostics',
    },
  },
  {
    cue: 'degree',
    when: 'Education, 2021 to 2025',
    title: 'B.Sc. Biomedical Engineering',
    what: 'Riphah International University, Lahore',
    text: [
      'CGPA 3.80 of 4.00, and two scholarships on the way: Tameer, for the first or second of the class, and Mukhawat, which paid half of the tuition.',
      'Between lectures I co-founded the Riphah Society of Engineering and Sciences, won two inter-university debates, and came first runner-up at ETECTE’23 with a poster on AI-enhanced wearable sensors.',
    ],
    skills: ['Biomedical instrumentation', 'Signal processing', 'Circuit design', 'Technical leadership', 'Public speaking'],
  },
  {
    cue: 'age',
    when: '2026',
    title: 'ECG cardiac age estimation',
    what: 'How old does a heart look?',
    text: [
      'An ECG carries your age. I train networks that read it from twelve leads, and I look inside them to see which part of the heartbeat gave it away.',
    ],
    note: unpublished,
    skills: ['PyTorch', 'ResNet', 'Transfer learning', 'Integrated gradients', 'Explainable AI'],
  },
];

export const artery = {
  title: 'Follow the blood.',
  text: [
    'From the aortic arch up the left carotid, about 25 centimetres to the brain, along the real course of the artery.',
    'I follow it off the screen as well: 34 blood drives with Al-Khidmat Foundation, for thalassaemia patients and surgical emergencies.',
  ],
};

// ---------------------------------------------------------------- the brain

export const brain = [
  {
    cue: 'decoder',
    when: '2026',
    title: 'EEG motor imagery decoding',
    what: 'Across people and across headsets',
    text: [
      'Imagine closing your left hand, and a rhythm over the right side of your brain goes quiet. Every brain says “left” in its own way, and every headset hears it differently.',
      'I work on decoders that cope with both, and that admit when they are not sure.',
    ],
    note: unpublished,
    skills: ['Riemannian geometry', 'Conformal prediction', 'MNE-Python', 'EEG processing', 'Brain-computer interfaces'],
  },
  {
    cue: 'rehab',
    when: '2025',
    title: 'EEG-driven stroke rehabilitation',
    what: 'Motor imagery classification in a game',
    text: [
      'Think of moving, and the hand moves: a game for people relearning to use a hand after a stroke. A CNN-Transformer reads a single EEG channel and drives an animated hand. Test accuracy on the 3D-ARM-Gaze dataset is 88.3%.',
    ],
    skills: ['TensorFlow', 'CNN-Transformer', 'EEG cleaning', 'Real-time feedback', 'Python'],
    link: {
      label: 'Stroke rehabilitation on GitHub',
      href: 'https://github.com/therajpoots/EEG-Driven-Motor-Imagery-Classification-for-Gamified-Stroke-Rehabilitation',
    },
  },
  {
    cue: 'medargue',
    when: '2025',
    title: 'MedArgue',
    what: 'Adversarial clinical decision-support system',
    text: [
      'A diagnosis should survive an argument. MedArgue gives a patient case to a panel of AI agents whose job is to disagree. Fifteen steps later the clinician has a ranked differential with every citation checked against its DOI, and no raw patient data has left the machine.',
    ],
    skills: ['Multi-agent AI', 'DeepSeek-V3 and R1', 'MCP server', 'FastAPI', 'Kotlin for Android', 'De-identification'],
    // The argument stands in src/argument.json: it runs under the table as text, and with the sound on as voices.
    spoken: true,
    card: {
      suit: 'A',
      title: 'MedArgue at work',
      src: '/media/medargue.webp',
      width: 1280,
      height: 579,
      alt: 'MedArgue: the case on the left, the live debate in the middle, the ranked diagnoses on the right.',
    },
  },
];

// ---------------------------------------------------------------- the papers

// The papers themselves stand in src/papers.json. A job on GitHub looks for new ones every day and
// adds them there, with the numbers of Google Scholar in src/scholar.json; see tools/update-papers.mjs.
// The impact factors stand in src/journals.json. Whoever is missing there gets a flat ring.

const NUMBERS = [
  'No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
];
const inWords = (count) => NUMBERS[count] ?? String(count);

export const papers = published.map((paper) => ({
  ...paper,
  // null: the journal has a factor, but nobody has entered it yet.
  factor: paper.proceedings ? 0 : journals.factors[paper.journal] ?? null,
  cited: scholar.cited[paper.doi] ?? paper.cited,
}));

export const metrics = {
  updated: scholar.updated,
  citations: scholar.citations,
  h: scholar.h,
  i10: scholar.i10,
  live: 'https://raw.githubusercontent.com/therajpoots/PortfolioWebsite-Talha-khalid/data/scholar.json',
};

export const papersIntro = {
  title: `${inWords(papers.length)} papers, drawn to scale.`,
  text: 'Each summit is one paper on what sits between skin and signal. Each contour line is one point of the journal’s impact factor.',
  note: `Impact factors: ${journals.release} release.`,
  skills: ['Conductive hydrogels', 'PVDF', 'MXene', 'Electrospun nanofibres', 'COMSOL'],
};

export const papersOutro = {
  text: 'Written with colleagues at City University of Hong Kong, ETH Zürich, Khalifa University and Mälardalen University.',
};

// ---------------------------------------------------------------- open source

const pulseRepository = 'https://github.com/therajpoots/pulse-system-monitor';

export const pulse = {
  repository: pulseRepository,
  title: 'Pulse',
  what: 'Performance monitor for Windows and Linux',
  text: [
    'Pulse watches a computer the way a ward monitor watches a patient. It is one 12 MB file, written in Rust, in the place of five separate tools. What a PC does not report, it calls “not reported” instead of guessing.',
  ],
  skills: ['Rust', 'HLSL', 'OpenGL', 'GPU drivers', 'Windows and Linux internals'],
  version: '0.7.4',
  windows: `${pulseRepository}/releases/latest/download/Pulse.exe`,
  linux: 'curl -fsSL https://raw.githubusercontent.com/therajpoots/pulse-system-monitor/main/install.sh | sh',
  terms: 'Free, MIT licence, no account, no telemetry.',

  // The tour through the machine. `id` is the part of the 3D computer that lights up, see src/film/machine.js.
  parts: [
    {
      id: 'gpu',
      title: 'Graphics card',
      text: 'Load, memory, temperature, power, clocks and the reason it slows down. Pulse asks the driver itself, so an AI job that Task Manager shows as 0% has its real load.',
    },
    {
      id: 'cpu',
      title: 'Processor',
      text: 'Every core, its clock, its sleep and what interrupts it. A render job can be held at 25% while you work.',
    },
    {
      id: 'memory',
      title: 'Memory',
      text: 'Who uses it, who keeps growing, and the speed each module really runs at.',
    },
    {
      id: 'drive',
      title: 'Drives',
      text: 'Speed, answer time, health and wear. A map shows which folder ate the space, a cleaner gives it back.',
    },
    {
      id: 'fans',
      title: 'Heat and fans',
      text: 'Temperatures and fan speeds, and the moment heat starts to cost speed.',
    },
    {
      id: 'power',
      title: 'Power and battery',
      text: 'Charge, wear and watts. Where the firmware allows it, charging stops at the level you choose.',
    },
    {
      id: 'screen',
      title: 'Frames',
      text: 'The FPS of several games at once, their 1% lows and every stutter with its reason. On Windows for now.',
    },
    {
      id: 'board',
      title: 'The whole machine',
      text: 'A day of history in detail, the main values for a year, and 59 rules that say in plain words what is wrong.',
    },
    {
      id: 'network',
      title: 'Network',
      text: 'Speed, ping, jitter and loss, and every program with what it sends and where to.',
    },
  ],

  // The recordings are dealt like cards: together they are a royal flush of hearts.
  views: [
    {
      clip: 'pulse-map',
      card: '10',
      width: 1120,
      height: 682,
      title: 'Where your data goes',
      text: 'A line from your PC to every place it talks to. Green comes in, blue goes out, and the lookup never leaves your machine.',
    },
    {
      clip: 'pulse-gpu',
      card: 'J',
      width: 1040,
      height: 798,
      title: 'The real GPU load',
      text: 'Task Manager often shows 0% while an AI model trains. Pulse asks the driver itself.',
    },
    {
      clip: 'pulse-games',
      card: 'Q',
      width: 1120,
      height: 790,
      title: 'Every game session, kept',
      text: 'Average, 1% lows, stutters and temperatures, compared across weeks and drivers.',
    },
    {
      clip: 'pulse-diagnosis',
      card: 'K',
      width: 1040,
      height: 742,
      title: 'Diagnosis in plain words',
      text: '59 rules watch heat, memory, drives, network and battery, and say what to do about it.',
    },
    {
      clip: 'pulse-bench',
      card: 'A',
      width: 860,
      height: 446,
      title: 'Benchmarks to watch',
      text: '33 tests, from matrix maths to a path-traced studio and this mountain lake.',
    },
  ],
};

export const biosim = {
  title: 'Biosim',
  what: 'BioSignal Simulator, a Python library',
  text: [
    'Break it before a patient does: an algorithm that has only seen clean recordings fails on real people. Biosim makes realistic ECG, EEG, EMG, PPG, EDA and breathing signals, and then ruins them the way life does.',
    'The front line is clean, every line behind it is worse off. The heartbeats on this page come from Biosim too.',
  ],
  skills: ['Python', 'Signal processing', 'Physiological modelling', 'Packaging on PyPI', 'EDF and WFDB formats'],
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
  // The names of the rows in public/film/signals.json, see tools/build_noise.py.
  noises: [
    { id: 'all', label: 'Everything' },
    { id: 'drift', label: 'Drift' },
    { id: 'motion', label: 'Motion' },
    { id: 'hum', label: 'Mains hum' },
    { id: 'loss', label: 'Lost packets' },
  ],
};

const boloRepository = 'https://github.com/therajpoots/bolo';

export const bolo = {
  repository: boloRepository,
  title: 'Bolo',
  what: 'Offline dictation for Roman Urdu and English',
  text: [
    '“Bolo” is Urdu for “speak”. Hold a key, say it in Urdu, in English or in both at once, and let go: the text stands where your cursor is, in any program on Windows. Nothing you say leaves the computer.',
    'Under the orb stands what Bolo really heard and wrote. A small language model adds the commas or translates, and no number and no “not” may get lost on the way.',
  ],
  skills: ['Rust', 'Speech recognition', 'Local language models', 'Vulkan', 'Windows internals'],
  version: '0.2.2',
  windows: `${boloRepository}/releases/latest`,
  install: 'irm https://raw.githubusercontent.com/therajpoots/bolo/main/install.ps1 | iex',
  terms: 'Free, MIT licence, no account, no telemetry.',
};

// ---------------------------------------------------------------- the workshop

export const workshop = {
  title: 'From my workshop.',
  // `id` is the object in src/film/workshop.js.
  items: [
    {
      // Not published yet: only its shape and no more than this. No circuit, no figures, no parts.
      id: 'recorder',
      when: '2026',
      title: 'Xlectrographer',
      text: 'A handheld recorder for the electrical signals of the body. It is not published yet, so its circuits stay under their shields here.',
      skills: ['Analogue circuit design', 'PCB layout in KiCad', 'Circuit simulation in ngspice'],
    },
    {
      id: 'arm',
      when: '2023',
      title: 'Gesture-controlled robotic arm',
      text: 'It copies a hand: an MPU6050 motion sensor reads the gesture, and an Arduino moves the arm. This one reaches for wherever you point.',
      skills: ['Arduino', 'Motion sensing', 'PID control', 'Servo mechanics'],
      photo: { src: '/media/robot-arm.webp', width: 480, height: 480, alt: 'The robotic arm: white printed parts, black servos and an open claw.' },
    },
    {
      id: 'lungs',
      when: '2023',
      title: 'CardioRespiAnalyzer',
      text: 'An app for heart and lung sounds. It filters what a stethoscope hears and reads heart rate and breathing from it.',
      skills: ['MATLAB app development', 'Digital filters', 'Spectral analysis', 'Live plots'],
    },
    {
      id: 'beams',
      when: '2024',
      title: 'PVA hydrogel heart-rate sensor',
      text: 'Five beams of PVA hydrogel, 300 to 350 µm long, under the pressure of a pulse. The longer the beam, the further it bends.',
      skills: ['COMSOL Multiphysics', 'Hydrogel mechanics', 'Sensor design'],
      photo: { src: '/media/hydrogel-beams.webp', width: 983, height: 594, alt: 'COMSOL plots of the five beams, coloured by how far they bend.' },
    },
    {
      id: 'liver',
      when: '2024',
      title: 'Hepatic cancer therapy model',
      text: 'A heating probe in the liver, simulated. It shows how far the heat reaches and how a drug spreads around it.',
      skills: ['COMSOL Multiphysics', 'Heat transfer in tissue', 'Drug transport'],
    },
  ],
};

// ---------------------------------------------------------------- teaching

export const teaching = {
  when: 'Since October 2025',
  title: 'Now I teach it.',
  text: [
    'I am a lab engineer at Riphah International University in Lahore, where I studied. I run the biomedical labs and mentor final-year projects, five so far.',
    'I try to lead by working alongside people rather than above them. Listening works without machines too: I have volunteered as a counsellor at Crisis Text Line. What matters most to me is work that actually helps someone.',
  ],
  skills: ['Lab sessions', 'Mentoring', 'Laboratory procedures and safety', 'Academic evaluation'],
  code: `A cell passes on what it knows by copying it. This helix is written in real codons: read as a protein, it spells ${NAME}. With the sound on you hear it, one note for every base.`,
  coursesTitle: 'Courses taught',
  courses: [
    { when: 'Fall 2026', list: ['Medical Image Processing', 'Applications of ICT', 'Basic Electronics', 'Basic Electrical Engineering'] },
    { when: 'Spring 2026', list: ['Biomedical Signal Processing', 'Artificial Intelligence', 'Object Oriented Programming', 'Circuit Analysis'] },
    { when: 'Fall 2025', list: ['Applications of ICT', 'Basic Electrical Engineering', 'Signals and Systems', 'Biochemistry'] },
  ],
  listTitle: 'Student projects supervised',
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
      text: 'End-to-end AI for multi-channel ICU signals, with real-time anomaly detection and automated clinical documentation',
      field: 'Critical care',
      href: 'https://github.com/therajpoots/ICU-patient-Sim',
    },
    { title: 'Transparent breast cancer diagnostics', text: 'An MCP server framework with explained results and automated reporting', field: 'Oncology' },
    { title: 'Adaptive rehabilitation system', text: 'For patients with an ACL injury, adjusted by sensor feedback', field: 'Rehabilitation' },
    { title: 'VeriDX', text: 'MCP-enabled graph retrieval-augmented generation for the differential diagnosis of protein-related diseases', field: 'Diagnostics' },
    {
      title: 'IoT indoor air quality system',
      text: 'Monitoring and active mitigation, zone by zone, with edge AI',
      field: 'Environmental health',
      href: 'https://doi.org/10.2991/978-94-6239-903-7_16',
    },
  ],
};

// ---------------------------------------------------------------- the credits

export const credits = [
  {
    title: 'Experience',
    rows: [
      { left: 'Lab Engineer', right: 'Riphah International University, Lahore', note: 'Oct 2025 to present. Lab sessions, capstone projects in instrumentation, circuit design and signal processing, laboratory procedures and safety' },
      { left: 'Undergraduate Research Assistant', right: 'Biosensors Lab, Riphah International University', note: 'May 2024 to Jun 2025. Biosignal processing, multimodal sensing, deep learning and explainable healthcare applications' },
      { left: 'Biomedical Engineering Trainee', right: 'Endokare, Pakistan', note: 'Aug to Sep 2024. CCD and CMOS sensors in endoscopic imaging, regulatory and client-facing documentation' },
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
    title: 'Projects',
    rows: [
      { left: 'Fiduwave', right: 'Offline biomedical signal analysis and robustness checks in Rust', note: '2026, MIT', href: 'https://therajpoots.github.io/Fiduwave/' },
      { left: 'Xlectrographer', right: 'Handheld recorder for the electrical signals of the body', note: '2026, not published yet' },
      { left: 'Pulse', right: 'Performance monitor for Windows and Linux, written in Rust', note: '2026, open source', href: pulse.repository },
      { left: 'Biosim', right: 'Python library for realistic body signals and their noise', note: '2026, open source, on PyPI', href: biosim.links[1].href },
      { left: 'Bolo', right: 'Offline dictation for Roman Urdu and English on Windows, written in Rust', note: '2026, open source', href: bolo.repository },
      { left: 'MedArgue', right: 'Adversarial clinical decision-support system, a panel of AI agents', note: '2025' },
      { left: 'EEG-driven stroke rehabilitation', right: 'A game steered by a single EEG channel through a CNN-Transformer', note: '2025', href: brain[1].link.href },
      { left: 'UPEC', right: 'Multi-modal portable cardiac diagnostics device', note: '2024 to 2025, final-year project', href: heart[1].link.href },
      { left: 'PVA hydrogel heart-rate sensor', right: 'Five beams, modelled in COMSOL', note: '2024' },
      { left: 'Hepatic cancer therapy model', right: 'Heat and drug transport around a probe, modelled in COMSOL', note: '2024' },
      { left: 'CardioRespiAnalyzer', right: 'MATLAB app for heart and lung sounds', note: '2023' },
      { left: 'Gesture-controlled robotic arm', right: 'Follows a hand through a motion sensor, with PID control', note: '2023' },
    ],
  },
  {
    title: 'Skills',
    rows: [
      { left: 'AI and machine learning', right: 'PyTorch, TensorFlow, CNN, LSTM, Transformer, ResNet, integrated gradients, Grad-CAM, LIME, agentic AI workflows' },
      { left: 'Signals and images', right: 'ECG, EEG and EMG feature extraction, wavelet denoising, image processing and data analysis in MATLAB and Python' },
      { left: 'Simulation', right: 'COMSOL Multiphysics, MATLAB and Simulink, LabVIEW' },
      { left: 'Electronics', right: 'Circuit design, simulation and PCB layout in KiCad, EasyEDA, Multisim and Proteus' },
      { left: 'Microcontrollers', right: 'ESP32, Arduino, Raspberry Pi, PIC18' },
      { left: 'Device design', right: 'Housings and chassis in SolidWorks and SketchUp' },
      { left: 'Mobile', right: 'Flutter and Dart, Kotlin, SQLite, Firebase' },
      { left: 'Programming', right: 'Python with PyQt, C++, C#, MATLAB, Rust' },
      { left: 'With people', right: 'Leading several teams, mentoring, resolving conflicts, managing risk' },
      { left: 'Languages', right: 'English (professional), Urdu (native)' },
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
      { left: 'Co-founder and technical team lead', right: 'Riphah Society of Engineering and Sciences', note: '2023 to 2025. 8+ technical workshops, 3 industry events, student research with the faculty' },
      { left: 'Blood donation', right: '34 drives, with Al-Khidmat Foundation for thalassaemia patients' },
      { left: 'Crisis Text Line', right: 'Volunteer crisis counsellor' },
      { left: 'Ramadan', right: 'Organised iftar drives' },
    ],
  },
  {
    title: 'Certificates',
    rows: [
      { left: 'Machine Learning Specialization', right: 'DeepLearning.AI and Stanford University', note: '2025' },
      { left: 'Cancer Biology Specialization', right: 'Johns Hopkins University', note: '2025' },
      { left: 'Foundations of Healthcare Systems Engineering', right: 'Johns Hopkins University', note: '2023' },
      { left: 'How to Write and Publish a Scientific Paper', right: 'École Polytechnique', note: '2023' },
      { left: 'Healthcare Data Literacy', right: 'UC San Diego', note: '2023' },
      { left: 'MATLAB Onramp and App Building', right: 'MathWorks', note: '2023' },
    ],
  },
];

export const contact = {
  title: 'Write to me.',
  text: 'About research, a device, or a question on one of the papers.',
  gate: 'This keeps robots away from my address.',
};

export const colophon = [
  'Heart, arteries, brain, hand and airways are built from BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.',
  'Heart signals: Biosim. Heart sounds: PhysioNet/CinC Challenge 2016, ODC-BY 1.0. The voices at MedArgue and Bolo are synthetic, Kokoro. Coastlines: Natural Earth. Typefaces: Anybody and Mona Sans.',
];

export const chapters = [
  { id: 'top', label: 'Opening', nav: false },
  { id: 'heart', label: 'Heart', nav: true },
  { id: 'education', label: 'Education', nav: true },
  { id: 'age', label: 'Heart age', nav: false },
  { id: 'brain', label: 'Brain', nav: true },
  { id: 'papers', label: 'Papers', nav: true },
  { id: 'pulse', label: 'Pulse', nav: true },
  { id: 'biosim', label: 'Biosim', nav: false },
  { id: 'fiduwave', label: 'Fiduwave', nav: true },
  { id: 'bolo', label: 'Bolo', nav: true },
  { id: 'workshop', label: 'Workshop', nav: false },
  { id: 'teaching', label: 'Teaching', nav: false },
  { id: 'credits', label: 'Credits', nav: true },
  { id: 'contact', label: 'Contact', nav: true },
];
