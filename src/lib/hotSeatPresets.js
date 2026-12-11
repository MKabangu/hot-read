// Radiology Morning "Hot Seat" Rounds presets, demo decks, and local persistence helpers

export const WINDOW_PRESETS = [
  { id: 'default', label: 'Study Default', short: 'Default', ww: null, wc: null, hotkey: '0' },
  { id: 'soft', label: 'Soft Tissue / Abd', short: 'Soft Tissue', ww: 400, wc: 40, hotkey: '1' },
  { id: 'lung', label: 'Lung', short: 'Lung', ww: 1500, wc: -600, hotkey: '2' },
  { id: 'bone', label: 'Bone', short: 'Bone', ww: 2000, wc: 400, hotkey: '3' },
  { id: 'brain', label: 'Brain', short: 'Brain', ww: 80, wc: 40, hotkey: '4' },
  { id: 'subdural', label: 'Subdural', short: 'Subdural', ww: 200, wc: 75, hotkey: '5' },
  { id: 'liver', label: 'Liver', short: 'Liver', ww: 150, wc: 60, hotkey: '6' },
  { id: 'mediastinum', label: 'Mediastinum / CTA', short: 'CTA/Med', ww: 600, wc: 120, hotkey: '7' },
];

export const PGY_LEVELS = [
  'PGY-1',
  'PGY-2',
  'PGY-3',
  'PGY-4',
  'PGY-5',
  'Fellow',
  'Med Student',
  'Attending',
];

export const SUBSPECIALTIES = [
  'All',
  'Body / Abd',
  'Chest',
  'Neuro / H&N',
  'ER / Trauma',
  'MSK',
];

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 5) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export function inferCaseMetadata(study) {
  const text = `${study?.name || ''} ${study?.description || ''}`.toLowerCase();

  let modality = 'CT';
  if (text.includes('cta') || text.includes('angio') || text.includes('pe study')) {
    modality = 'CTA';
  } else if (text.includes('mri') || text.includes('flair') || text.includes('t2') || text.includes('dwi')) {
    modality = 'MRI';
  } else if (text.includes('xr') || text.includes('radiograph') || text.includes('x-ray')) {
    modality = 'XR';
  }

  let subspecialty = 'Body / Abd';
  if (
    text.includes('chest') ||
    text.includes('lung') ||
    text.includes('nsip') ||
    text.includes('ild') ||
    text.includes('guild') ||
    text.includes('pe ') ||
    text.includes('pulmonary') ||
    text.includes('thorax')
  ) {
    subspecialty = 'Chest';
  } else if (
    text.includes('head') ||
    text.includes('brain') ||
    text.includes('neck') ||
    text.includes('peritonsillar') ||
    text.includes('abscess') ||
    text.includes('stroke') ||
    text.includes('neuro') ||
    text.includes('sinus')
  ) {
    subspecialty = 'Neuro / H&N';
  } else if (
    text.includes('bone') ||
    text.includes('fracture') ||
    text.includes('spine') ||
    text.includes('knee') ||
    text.includes('shoulder') ||
    text.includes('msk')
  ) {
    subspecialty = 'MSK';
  } else if (
    text.includes('appendic') ||
    text.includes('bowel') ||
    text.includes('sbo') ||
    text.includes('trauma') ||
    text.includes('acute')
  ) {
    subspecialty = 'ER / Trauma';
  }

  return { modality, subspecialty };
}

// Curated clinical teaching metadata keyed by study name keyword
const CURATED_CASE_PRESETS = [
  {
    match: 'appendicitis',
    clinicalHistory: '24yo F with 18h of migrating periumbilical to RLQ pain, nausea, and WBC 13.8.',
    finalDiagnosis: 'Acute Appendicitis',
    teachingPearls: [
      'Dilated (>6 mm), fluid-filled appendix with wall thickening and periappendiceal fat stranding.',
      'Check for appendicolith, cecal bar sign, and focal perforation/free air.',
      'Always inspect the ovaries/adnexa in female patients of childbearing age.',
    ],
    questions: [
      {
        id: 'q-app-1',
        type: 'mcq',
        prompt: 'What is the most likely diagnosis?',
        choices: [
          'Ectopic pregnancy',
          'Acute appendicitis',
          'Diverticulitis',
          'Epiploic appendagitis',
        ],
        correctChoiceIndex: 1,
        expectedAnswer: 'Acute appendicitis',
      },
    ],
  },
  {
    match: 'small bowel obstruction',
    clinicalHistory: '62yo M with prior laparotomy presenting with bilious emesis and abdominal distension.',
    finalDiagnosis: 'Small Bowel Obstruction (SBO)',
    teachingPearls: [
      'Dilated small bowel loops (>2.5–3 cm) with air-fluid levels and a discrete transition point.',
      'Look for the "small bowel feces sign" just proximal to the transition point.',
      'Evaluate for closed-loop obstruction, mesenteric edema, or pneumatosis indicating ischemia.',
    ],
    questions: [
      {
        id: 'q-sbo-1',
        type: 'mcq',
        prompt: 'Primary finding and diagnosis?',
        choices: [
          'Paralytic ileus',
          'Small bowel obstruction',
          'Sigmoid volvulus',
          'Toxic megacolon',
        ],
        correctChoiceIndex: 1,
        expectedAnswer: 'Small bowel obstruction',
      },
    ],
  },
  {
    match: 'peritonsillar',
    clinicalHistory: '19yo M with progressive sore throat, muffled "hot potato" voice, and trismus.',
    finalDiagnosis: 'Peritonsillar Abscess',
    teachingPearls: [
      'Rim-enhancing fluid collection in the peritonsillar space with asymmetric tonsillar enlargement.',
      'Assess for airway narrowing and inferior extension toward the parapharyngeal or retropharyngeal space.',
      'Differentiate phlegmon from drainable abscess by central hypoattenuation and peripheral enhancement.',
    ],
    questions: [
      {
        id: 'q-pta-1',
        type: 'free',
        prompt: 'Describe the key finding and most likely diagnosis (draw a box on the lesion).',
        choices: [],
        correctChoiceIndex: null,
        expectedAnswer: 'Left/right peritonsillar rim-enhancing abscess with mass effect on the airway',
      },
    ],
  },
  {
    match: 'nsip',
    clinicalHistory: '54yo F with scleroderma presenting with progressive dyspnea on exertion.',
    finalDiagnosis: 'Nonspecific Interstitial Pneumonia (NSIP)',
    teachingPearls: [
      'Symmetric, bibasilar ground-glass opacities and reticulation with traction bronchiectasis.',
      'Classic subpleural sparing helps distinguish fibrotic NSIP from UIP.',
      'Check the esophagus for patulous dilation in connective tissue disease-associated ILD.',
    ],
    questions: [
      {
        id: 'q-nsip-1',
        type: 'mcq',
        prompt: 'Which interstitial lung pattern is most characteristic?',
        choices: [
          'Usual interstitial pneumonia (UIP)',
          'Nonspecific interstitial pneumonia (NSIP)',
          'Organizing pneumonia (OP)',
          'Lymphangitic carcinomatosis',
        ],
        correctChoiceIndex: 1,
        expectedAnswer: 'Nonspecific interstitial pneumonia (NSIP)',
      },
    ],
  },
  {
    match: 'chest ct unknown',
    clinicalHistory: '48yo smoker with subacute cough and mild exertional dyspnea. Unknown conference case.',
    finalDiagnosis: 'Pulmonary Parenchymal Abnormality (Chest CT Unknown)',
    teachingPearls: [
      'Review systematically: airways, parenchyma (upper vs lower predominance), pleura, mediastinum, and bones.',
      'Toggle Lung (W:1500 L:-600) and Soft Tissue (W:400 L:40) windows to evaluate both parenchyma and nodes.',
    ],
    questions: [
      {
        id: 'q-chest-1',
        type: 'free',
        prompt: 'What is your primary finding, differential diagnosis, and recommended next step?',
        choices: [],
        correctChoiceIndex: null,
        expectedAnswer: 'Localize the dominant parenchymal abnormality and provide top 3 differential diagnoses.',
      },
    ],
  },
];

function getDemoCasesBaseUrl() {
  if (typeof window === 'undefined') return '/demo-cases/';
  const basePath = (import.meta?.env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${window.location.origin}${basePath}demo-cases/`;
}

export function getLocalDemoStudies() {
  const base = getDemoCasesBaseUrl();
  const buildParams = (folder, endIdx, ww, wc, ci) => {
    const p = new URLSearchParams();
    p.set('m', 'true');
    p.set('ld.r', '1');
    p.set('ld.c', '1');
    p.set('vd.0.s.pf', `wadouri:${base}${folder}/`);
    p.set('vd.0.s.sf', '.dcm');
    p.set('vd.0.s.s', '0');
    p.set('vd.0.s.e', String(endIdx));
    p.set('vd.0.s.D', '1');
    p.set('vd.0.ww', String(ww));
    p.set('vd.0.wc', String(wc));
    p.set('vd.0.ci', String(ci));
    p.set('vd.0.z', '1');
    p.set('vd.0.px', '0');
    p.set('vd.0.py', '0');
    p.set('vd.0.r', '0');
    return p.toString();
  };

  return [
    {
      id: 'demo-cxr-ptx',
      name: 'Chest XR — Subtle Left Pneumothorax (AP / Lat / Exp)',
      description: '3-view chest radiograph series (AP inspiration, Lateral, and Expiratory follow-up).',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'XR',
      subspecialty: 'Chest',
      attribution: 'Mikael Häggström, M.D. · Wikimedia Commons (CC0)',
      url_params: buildParams('cxr_ptx', 2, 256, 128, 0),
      clinicalHistory: '26yo tall, thin male with acute left pleuritic chest pain. Scroll for lateral and expiratory views.',
      finalDiagnosis: 'Left Apical Pneumothorax',
      teachingPearls: [
        'Subtle visceral pleural line with absent peripheral lung markings at the left apex on AP inspiration (Image 1).',
        'Scrolling to the expiratory view (Image 3) accentuates the pneumothorax as lung volume decreases.',
        'Always inspect the apices and costophrenic angles ("deep sulcus sign" if supine).',
      ],
      questions: [
        {
          id: 'q-ptx-1',
          type: 'mcq',
          prompt: 'What is the primary abnormality on this chest radiograph series?',
          choices: [
            'Left apical pneumothorax',
            'Right pleural effusion',
            'Left upper lobe pneumonia',
            'Pneumoperitoneum',
          ],
          correctChoiceIndex: 0,
          expectedAnswer: 'Left apical pneumothorax',
        },
      ],
      answerBoxes: [],
    },
    {
      id: 'demo-cxr-ett',
      name: 'Chest XR — Line & Tube Check (Portable AP)',
      description: 'Portable AP chest radiograph in an intubated ICU patient.',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'XR',
      subspecialty: 'ER / Trauma',
      attribution: 'Hellerhoff · Wikimedia Commons (CC BY-SA 4.0)',
      url_params: buildParams('cxr_ett', 0, 256, 128, 0),
      clinicalHistory: '64yo F intubated in the ICU for hypoxic respiratory failure; decreased left-sided breath sounds.',
      finalDiagnosis: 'Endotracheal Tube in Right Mainstem Bronchus',
      teachingPearls: [
        'The ETT tip extends below the carina into the right mainstem bronchus.',
        'Ideal ETT tip position is 3–5 cm above the carina (mid-trachea, roughly T3–T4 level).',
        'Left mainstem intubation or right mainstem intubation risks contralateral atelectasis and ipsilateral barotrauma.',
      ],
      questions: [
        {
          id: 'q-ett-1',
          type: 'mcq',
          prompt: 'Which critical line/tube malposition is present?',
          choices: [
            'Esophageal intubation',
            'ETT tip in the right mainstem bronchus',
            'Left subclavian line in the internal jugular vein',
            'NG tube coiled in the pharynx',
          ],
          correctChoiceIndex: 1,
          expectedAnswer: 'ETT tip in the right mainstem bronchus',
        },
      ],
      answerBoxes: [],
    },
    {
      id: 'demo-head-sah',
      name: 'Head CT — Acute Trauma (Axial / Coronal / Sagittal)',
      description: '3-plane noncontrast Head CT in an 83yo woman after trauma.',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'CT',
      subspecialty: 'Neuro / H&N',
      attribution: 'Hellerhoff · Wikimedia Commons (CC BY-SA 4.0)',
      url_params: buildParams('head_ct_sah', 2, 256, 128, 0),
      clinicalHistory: '83yo F presenting after a fall with acute headache and altered mental status. Scroll for coronal & sagittal.',
      finalDiagnosis: 'Left Traumatic Subarachnoid Hemorrhage',
      teachingPearls: [
        'Hyperdense blood tracking along the left cerebral sulci (unlike subdural hematoma, SAH conforms to sulcal contours).',
        'Reviewing coronal (Image 2) and sagittal (Image 3) reformats confirms sulcal localization and evaluates tentorial/basal cistern involvement.',
        'In trauma, always check for concomitant subdural hematoma, contusions, and calvarial fractures.',
      ],
      questions: [
        {
          id: 'q-sah-1',
          type: 'mcq',
          prompt: 'What is the primary intracranial finding?',
          choices: [
            'Right epidural hematoma',
            'Left traumatic subarachnoid hemorrhage',
            'Acute hydrocephalus without hemorrhage',
            'Normal age-related atrophy',
          ],
          correctChoiceIndex: 1,
          expectedAnswer: 'Left traumatic subarachnoid hemorrhage',
        },
      ],
      answerBoxes: [],
    },
    {
      id: 'demo-cxr-miliary',
      name: 'Chest XR — Immunocompromised Fever (Day 13 vs Day 22)',
      description: '2-exam comparison chest radiograph series showing interval progression.',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'XR',
      subspecialty: 'Chest',
      attribution: 'Herreros et al., Pathogens 2018 · Wikimedia Commons (CC BY 4.0)',
      url_params: buildParams('cxr_miliary', 1, 256, 128, 0),
      clinicalHistory: '82yo immunocompromised F with persistent fevers and hyponatremia. Scroll to compare Day 13 (Image 1) and Day 22 (Image 2).',
      finalDiagnosis: 'Miliary Tuberculosis (Progressive Reticulonodular Infiltrates)',
      teachingPearls: [
        'Diffuse, innumerable 1–3 mm discrete micronodules distributed uniformly across all lung zones.',
        'Comparing prior (Day 13) to current (Day 22) highlights rapid progression to extensive reticulonodular infiltrates.',
        'Differential for miliary pattern includes miliary TB, fungal infection (histoplasmosis), sarcoidosis, and hematogenous metastases.',
      ],
      questions: [
        {
          id: 'q-miliary-1',
          type: 'mcq',
          prompt: 'What pattern and leading diagnosis explain this progression?',
          choices: [
            'Lobar consolidation (bacterial pneumonia)',
            'Diffuse miliary / reticulonodular pattern (miliary TB)',
            'Unilateral pneumothorax',
            'Pulmonary edema with Kerley B lines only',
          ],
          correctChoiceIndex: 1,
          expectedAnswer: 'Miliary tuberculosis',
        },
      ],
      answerBoxes: [],
    },
    {
      id: 'demo-head-normal',
      name: 'Head CT — Motocross Trauma (41 Axial Slices)',
      description: 'Full 41-slice scrollable noncontrast axial Brain CT.',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'CT',
      subspecialty: 'Neuro / H&N',
      attribution: 'Mikael Häggström, M.D. · Wikimedia Commons (CC0)',
      url_params: buildParams('head_ct_normal', 40, 256, 128, 18),
      clinicalHistory: '18yo M after motocross head trauma. Scroll all 41 slices from skull base to vertex.',
      finalDiagnosis: 'Normal Noncontrast Head CT (Curveball Normal!)',
      teachingPearls: [
        'No acute intracranial hemorrhage, extra-axial collection, midline shift, or mass effect.',
        'Basal cisterns are patent, gray-white differentiation is preserved, and ventricles are symmetric.',
        'Morning Hot Seat pearl: always be willing to call a normal study normal after a complete systematic search!',
      ],
      questions: [
        {
          id: 'q-normal-ct-1',
          type: 'mcq',
          prompt: 'After reviewing all 41 slices, what is your impression?',
          choices: [
            'Normal noncontrast Head CT',
            'Acute subdural hematoma',
            'Large MCA territory infarct',
            'Intraventricular hemorrhage',
          ],
          correctChoiceIndex: 0,
          expectedAnswer: 'Normal noncontrast Head CT',
        },
      ],
      answerBoxes: [],
    },
    {
      id: 'demo-cxr-normal',
      name: 'Chest XR — Preoperative Screening (PA)',
      description: 'Standard PA chest radiograph.',
      visibility: 'PUBLIC',
      created_at: '2026-12-01T07:30:00Z',
      isLocalDemo: true,
      modality: 'XR',
      subspecialty: 'Chest',
      attribution: 'Stillwaterising · Wikimedia Commons (CC0)',
      url_params: buildParams('cxr_normal', 0, 256, 128, 0),
      clinicalHistory: 'Preoperative PA chest radiograph in an asymptomatic adult.',
      finalDiagnosis: 'Normal PA Chest Radiograph',
      teachingPearls: [
        'Clear lungs bilaterally without consolidation, effusion, or pneumothorax.',
        'Normal cardiomediastinal silhouette and osseous structures.',
      ],
      questions: [
        {
          id: 'q-normal-cxr-1',
          type: 'free',
          prompt: 'Walk through your systematic CXR checklist (Airways, Breathing/Lungs, Cardiac, Diaphragm, Everything else).',
          choices: [],
          correctChoiceIndex: null,
          expectedAnswer: 'Normal PA chest radiograph',
        },
      ],
      answerBoxes: [],
    },
  ];
}

export function enrichStudyForHotSeat(study, index = 0) {
  const savedPrep = loadCasePrep(study.id || study.name);
  const nameLower = (study.name || '').toLowerCase();
  const preset = CURATED_CASE_PRESETS.find((p) => nameLower.includes(p.match));
  const inferred = inferCaseMetadata(study);

  return {
    id: study.id || `case-${index}-${Date.now()}`,
    studyId: study.id || null,
    name: study.name || `Case ${index + 1}`,
    description: study.description || '',
    url_params: study.url_params || '',
    attribution: study.attribution || '',
    modality: savedPrep?.modality || study.modality || inferred.modality,
    subspecialty: savedPrep?.subspecialty || study.subspecialty || inferred.subspecialty,
    clinicalHistory:
      savedPrep?.clinicalHistory ??
      study.clinicalHistory ??
      preset?.clinicalHistory ??
      (study.description && study.description !== 'Uploaded from Pacsbin via the AtTheViewBox extension'
        ? study.description
        : 'Unknown conference case — evaluate findings systematically.'),
    finalDiagnosis:
      savedPrep?.finalDiagnosis ?? study.finalDiagnosis ?? preset?.finalDiagnosis ?? study.name ?? 'Unknown Case',
    teachingPearls:
      savedPrep?.teachingPearls ??
      study.teachingPearls ??
      preset?.teachingPearls ?? [
        'Describe the primary abnormality, anatomic location, and pertinent negatives.',
        'Provide a prioritized differential diagnosis and next management step.',
      ],
    questions:
      savedPrep?.questions ??
      study.questions ??
      preset?.questions ?? [
        {
          id: `q-default-${study.id || index}`,
          type: 'free',
          prompt: 'What is the primary finding and most likely diagnosis?',
          choices: [],
          correctChoiceIndex: null,
          expectedAnswer: study.name || '',
        },
      ],
    answerBoxes: savedPrep?.answerBoxes ?? study.answerBoxes ?? [],
  };
}

export function buildDemoDeck() {
  // Include the 5 classic Hot Seat cases (excluding cxr_normal to keep rounds tight at 5 cases)
  return getLocalDemoStudies()
    .slice(0, 5)
    .map((study, idx) => enrichStudyForHotSeat(study, idx));
}

export function createStandardQuestion(type = 'free') {
  const id = `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (type === 'mcq') {
    return {
      id,
      type: 'mcq',
      prompt: 'What is the most likely diagnosis?',
      choices: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctChoiceIndex: 0,
      expectedAnswer: '',
    };
  }
  return {
    id,
    type: 'free',
    prompt: 'What is the primary finding and most likely diagnosis?',
    choices: [],
    correctChoiceIndex: null,
    expectedAnswer: '',
  };
}

// ─── LocalStorage Persistence ────────────────────────────────────────────────

const DECK_STORAGE_KEY = 'hotread_rounds_deck_v1';
const PREP_STORAGE_PREFIX = 'hotread_case_prep_v1_';
const HOST_SESSION_PREFIX = 'hotread_host_session_v1_';
const PROFILE_STORAGE_KEY = 'hotread_resident_profile_v1';

export function loadLocalDeck() {
  try {
    const raw = localStorage.getItem(DECK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalDeck(deck) {
  try {
    localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(deck || []));
  } catch {
    // ignore quota errors
  }
}

export function loadCasePrep(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(`${PREP_STORAGE_PREFIX}${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCasePrep(key, prep) {
  if (!key) return;
  try {
    localStorage.setItem(`${PREP_STORAGE_PREFIX}${key}`, JSON.stringify(prep));
  } catch {
    // ignore quota errors
  }
}

export function loadHostSession(roomCode) {
  if (!roomCode) return null;
  try {
    const raw = localStorage.getItem(`${HOST_SESSION_PREFIX}${roomCode.toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveHostSession(roomCode, sessionState) {
  if (!roomCode) return;
  try {
    localStorage.setItem(
      `${HOST_SESSION_PREFIX}${roomCode.toUpperCase()}`,
      JSON.stringify({ ...sessionState, updatedAt: Date.now() })
    );
  } catch {
    // ignore quota errors
  }
}

export function loadUserProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveUserProfile(profile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}
