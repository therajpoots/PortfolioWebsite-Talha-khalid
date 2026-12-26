// Everything the site says lives here. Edit this file and both the page and the film follow.

import journals from './journals.json' with { type: 'json' };
import published from './papers.json' with { type: 'json' };
import scholar from './scholar.json' with { type: 'json' };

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
    'Biomedical engineer from Lahore. Wearable biosensors, cardiac devices, EEG decoding and the open-source tools Pulse and Biosim, told as a film you scroll.',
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

// For work that is still on its way through a journal: say what it is about and nothing else.
// No results, no figures, no title, no journal name, no link to its code, until the paper is out.
const unpublished = 'Unpublished manuscript. The results come here with the paper.';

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
      'An ECG carries your age. I train networks that read it from twelve leads, and I look inside them to see which part of the heartbeat gave it away.',
    ],
    note: unpublished,
    skills: ['PyTorch', 'ResNet', 'Transfer learning', 'Integrated gradients'],
  },
];

export const artery = {
  title: 'Follow the blood.',
  text: 'From the aortic arch up the left carotid, about 25 centimetres to the brain, along the real course of the artery.',
};

// ---------------------------------------------------------------- the brain

export const brain = [
  {
    cue: 'decoder',
    when: '2026',
    title: 'Every brain says “left” in its own way.',
    text: [
      'Imagine closing your left hand, and a rhythm over the right side of your brain goes quiet. How it goes quiet differs from person to person and from headset to headset.',
      'I work on decoders that have to cope with both, and that admit when they are not sure.',
    ],
    note: unpublished,
    skills: ['Riemannian geometry', 'Conformal prediction', 'MNE-Python', 'EEG'],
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
  title: 'Then I took the pulse of a computer.',
  text: [
    'Pulse is a performance monitor for Windows and Linux: one 12 MB file, written in Rust, in the place of five separate tools. It watches a machine the way a ward monitor watches a patient. What a PC does not report, it calls “not reported” instead of guessing.',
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
  title: 'Break it before a patient does.',
  text: [
    'An algorithm that has only seen clean recordings fails on real people. Biosim, my Python library, makes realistic body signals and then ruins them the way life does.',
    'The front line is clean, every line behind it is worse off. The heartbeats on this page come from Biosim too.',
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
  // The names of the rows in public/film/signals.json, see tools/build_noise.py.
  noises: [
    { id: 'all', label: 'Everything' },
    { id: 'drift', label: 'Drift' },
    { id: 'motion', label: 'Motion' },
    { id: 'hum', label: 'Mains hum' },
    { id: 'loss', label: 'Lost packets' },
  ],
};

// ---------------------------------------------------------------- the workshop

export const workshop = {
  title: 'From my workshop.',
  // `id` is the object in src/film/workshop.js.
  items: [
    {
      id: 'arm',
      when: '2023',
      title: 'A robotic arm that copies a hand',
      text: 'An MPU6050 motion sensor reads the hand, an Arduino with a PID controller moves the arm. This one reaches for wherever you point.',
      photo: { src: '/media/robot-arm.webp', width: 480, height: 480, alt: 'The robotic arm: white printed parts, black servos and an open claw.' },
    },
    {
      id: 'lungs',
      when: '2023',
      title: 'An ear for hearts and lungs',
      text: 'CardioRespiAnalyzer, an app I wrote in MATLAB, filters what a stethoscope hears and reads heart rate and breathing from it.',
    },
    {
      id: 'beams',
      when: '2024',
      title: 'A pulse sensor of hydrogel',
      text: 'Five beams of PVA hydrogel, 300 to 350 µm long, simulated in COMSOL. The longer the beam, the further a pulse bends it.',
      photo: { src: '/media/hydrogel-beams.webp', width: 983, height: 594, alt: 'COMSOL plots of the five beams, coloured by how far they bend.' },
    },
    {
      id: 'liver',
      when: '2024',
      title: 'Heat against liver cancer',
      text: 'A COMSOL model of a heating probe in the liver. It shows how far the heat reaches and how a drug spreads around it.',
    },
  ],
};

// ---------------------------------------------------------------- teaching

export const teaching = {
  when: 'Since October 2025',
  title: 'Now I teach it.',
  text: [
    'I am a lab engineer at Riphah International University in Lahore, where I studied. I run the biomedical labs and supervise student projects, five so far.',
  ],
  // True as long as NAME in src/film/helix.js says so.
  code: 'A cell passes on what it knows by copying it. This helix is written in real codons: read as a protein, it spells RANATALHAKHALID.',
  listTitle: 'Student projects',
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
    {
      title: 'Indoor air',
      text: 'Edge AI that measures air quality and acts on it, zone by zone',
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
    title: 'Projects',
    rows: [
      { left: 'Pulse', right: 'Performance monitor for Windows and Linux, written in Rust', note: '2026, open source', href: pulse.repository },
      { left: 'Biosim', right: 'Python library for realistic body signals and their noise', note: '2026, open source, on PyPI', href: biosim.links[1].href },
      { left: 'MedArgue', right: 'AI agents that argue about a diagnosis until the evidence holds', note: '2025' },
      { left: 'Stroke rehabilitation game', right: 'Steered by a single EEG channel through a CNN-Transformer', note: '2025', href: brain[1].link.href },
      { left: 'UPEC', right: 'Chest device for ECG, heart sounds and pulse, with its classifier', note: '2024 to 2025, final-year project', href: heart[1].link.href },
      { left: 'Hydrogel pulse sensor', right: 'Five beams of PVA hydrogel, modelled in COMSOL', note: '2024' },
      { left: 'Liver cancer therapy', right: 'Heat and drug transport around a probe, modelled in COMSOL', note: '2024' },
      { left: 'CardioRespiAnalyzer', right: 'MATLAB app for heart and lung sounds', note: '2023' },
      { left: 'Robotic arm', right: 'Follows a hand through a motion sensor, with PID control', note: '2023' },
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
  'Heart, arteries, brain, hand and airways are built from BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.',
  'Coastlines: Natural Earth. Heart signals: Biosim. Typefaces: Anybody and Mona Sans.',
];

export const chapters = [
  { id: 'top', label: 'Opening', nav: false },
  { id: 'heart', label: 'Heart', nav: true },
  { id: 'brain', label: 'Brain', nav: true },
  { id: 'papers', label: 'Papers', nav: true },
  { id: 'pulse', label: 'Pulse', nav: true },
  { id: 'biosim', label: 'Biosim', nav: false },
  { id: 'workshop', label: 'Workshop', nav: false },
  { id: 'teaching', label: 'Teaching', nav: false },
  { id: 'credits', label: 'Credits', nav: true },
  { id: 'contact', label: 'Contact', nav: true },
];
