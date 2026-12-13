import type { CharacterProductionEntry } from '../../game/core/types';

type Cat = CharacterProductionEntry['category'];

function plannedEntry(
  id: string,
  name: string,
  category: Cat,
  kanda: string,
  role: string,
  notes: string
): CharacterProductionEntry {
  return {
    id,
    name,
    category,
    kanda,
    role,
    glbUrl: null,
    designStatus: 'in-progress',
    modelStatus: 'planned',
    textureStatus: 'planned',
    riggingStatus: 'planned',
    animationStatus: 'planned',
    voiceStatus: 'planned',
    gameplayIntegration: 'planned',
    androidOptimization: 'planned',
    pcOptimization: 'planned',
    testingStatus: 'pending',
    notes,
  };
}

export const CHARACTER_PRODUCTION_DATABASE: CharacterProductionEntry[] = [
  // ACTIVE PHASE 1.5 PLAYABLE & ENEMY RIGS
  {
    id: 'rama',
    name: 'Shri Rama',
    category: 'Ayodhya & Royal Family',
    kanda: 'All 7 Kandas (Active in Phase 1.5 Dandaka)',
    role: 'Playable Protagonist — Prince of Ayodhya',
    glbUrl: null,
    designStatus: 'completed',
    modelStatus: 'procedural-placeholder',
    textureStatus: 'procedural-pbr',
    riggingStatus: 'articulated-procedural',
    animationStatus: 'procedural-kinematics',
    voiceStatus: 'sfx-only',
    gameplayIntegration: 'playable',
    androidOptimization: 'instanced-lod-ready',
    pcOptimization: 'pbr-ready',
    testingStatus: 'phase1-active',
    notes:
      'Temporary sculpted anatomical placeholder rig (LatheGeometry musculature, organic skin texture, draped silk dhoti, Jatamukuta, visible Kodanda Bow, Khanda Sword & Shield, Shakti Spear, Agneyastra). Ready for studio sculpted GLB swap.',
  },
  {
    id: 'dandaka_marauder',
    name: 'Rakshasa Forest Marauder',
    category: 'Lanka & Rakshasas',
    kanda: 'Aranya Kanda (Active in Phase 1.5 Dandaka)',
    role: 'Active Forest Enemy — Dandaka Sentinel',
    glbUrl: null,
    designStatus: 'completed',
    modelStatus: 'procedural-placeholder',
    textureStatus: 'procedural-pbr',
    riggingStatus: 'articulated-procedural',
    animationStatus: 'procedural-kinematics',
    voiceStatus: 'sfx-only',
    gameplayIntegration: 'enemy-ai',
    androidOptimization: 'instanced-lod-ready',
    pcOptimization: 'pbr-ready',
    testingStatus: 'phase1-active',
    notes:
      'Temporary articulated placeholder rig with LatheGeometry musculature, normal-mapped bronze breastplate, horned helm, and war mace. Driven by 7-state FSM AI.',
  },

  // AYODHYA & ROYAL FAMILY
  plannedEntry('sita', 'Devi Sita', 'Ayodhya & Royal Family', 'Bala – Uttara Kanda', 'Princess of Mithila & Consort of Rama', 'Key story companion from Bala Kanda through Ashoka Vatika & Ayodhya return.'),
  plannedEntry('lakshmana', 'Lakshmana', 'Ayodhya & Royal Family', 'Bala – Uttara Kanda', 'Playable Companion (Stage 3+)', 'Twin of Shatrughna; fiercely loyal companion wielding bow and sword across the 14-year exile.'),
  plannedEntry('bharata', 'Bharata', 'Ayodhya & Royal Family', 'Bala, Ayodhya, Yuddha & Uttara Kanda', 'Regent of Nandigrama', 'Governs Kosala humbly from Nandigrama placing Rama’s Padukas on the throne.'),
  plannedEntry('shatrughna', 'Shatrughna', 'Ayodhya & Royal Family', 'Bala, Ayodhya & Uttara Kanda', 'Prince of Ayodhya', 'Youngest brother who supports Bharata and later founds Mathura.'),
  plannedEntry('dasharatha', 'King Dasharatha', 'Ayodhya & Royal Family', 'Bala & Ayodhya Kanda', 'Emperor of Kosala', 'Ruler of Ayodhya whose sacred pledge leads to Rama’s fourteen-year exile.'),
  plannedEntry('kausalya', 'Queen Kausalya', 'Ayodhya & Royal Family', 'Bala, Ayodhya & Yuddha Kanda', 'Senior Queen of Ayodhya', 'Mother of Shri Rama.'),
  plannedEntry('kaikeyi', 'Queen Kaikeyi', 'Ayodhya & Royal Family', 'Bala, Ayodhya & Yuddha Kanda', 'Queen of Ayodhya', 'Mother of Bharata whose two boons initiate the Ayodhya Kanda exile.'),
  plannedEntry('sumitra', 'Queen Sumitra', 'Ayodhya & Royal Family', 'Bala & Ayodhya Kanda', 'Queen of Ayodhya', 'Wise mother of Lakshmana and Shatrughna.'),
  plannedEntry('manthara', 'Manthara', 'Ayodhya & Royal Family', 'Ayodhya Kanda', 'Royal Attendant', 'Maidservant of Kaikeyi who counsels the two boons.'),
  plannedEntry('urmila', 'Urmila', 'Ayodhya & Royal Family', 'Bala & Ayodhya Kanda', 'Princess of Mithila', 'Wife of Lakshmana who keeps vigil in Ayodhya.'),
  plannedEntry('mandavi', 'Mandavi', 'Ayodhya & Royal Family', 'Bala & Ayodhya Kanda', 'Princess of Videha', 'Wife of Bharata.'),
  plannedEntry('shrutakirti', 'Shrutakirti', 'Ayodhya & Royal Family', 'Bala & Ayodhya Kanda', 'Princess of Videha', 'Wife of Shatrughna.'),
  plannedEntry('janaka', 'King Janaka', 'Ayodhya & Royal Family', 'Bala Kanda', 'Philosopher-King of Mithila', 'Father of Sita and guardian of Shiva’s bow Pinaka.'),

  // SAGES & DIVINE FIGURES
  plannedEntry('valmiki', 'Maharishi Valmiki', 'Sages & Divine Figures', 'Bala & Uttara Kanda', 'Adi-Kavi & Chronicler', 'Author of the epic at Tamasa Ashrama and mentor to Lava & Kusha.'),
  plannedEntry('vishwamitra', 'Sage Vishwamitra', 'Sages & Divine Figures', 'Bala Kanda', 'Royal Rishi & Mentor', 'Leads Rama and Lakshmana to Siddhashrama and imparts Bala/Atibala & divine astras.'),
  plannedEntry('vashishta', 'Sage Vashishta', 'Sages & Divine Figures', 'Bala, Ayodhya & Yuddha Kanda', 'Kulaguru of Ayodhya', 'Chief spiritual preceptor of the Ikshvaku dynasty.'),
  plannedEntry('agastya', 'Sage Agastya', 'Sages & Divine Figures', 'Aranya & Yuddha Kanda', 'Vedic Sage of Dandaka', 'Bestows the Vaishnava bow, inexhaustible quivers, and Aditya Hridaya hymn.'),
  plannedEntry('atri', 'Sage Atri', 'Sages & Divine Figures', 'Ayodhya / Aranya Transition', 'Hermit of Chitrakuta Edge', 'Welcomes Rama, Sita, and Lakshmana at the threshold of Dandaka.'),
  plannedEntry('anasuya', 'Devi Anasuya', 'Sages & Divine Figures', 'Ayodhya / Aranya Transition', 'Ascetic Matriarch', 'Blesses Sita with celestial garments and garlands.'),
  plannedEntry('gautama', 'Sage Gautama', 'Sages & Divine Figures', 'Bala Kanda', 'Ascetic of Mithila Trail', 'Sage of Gautama Ashrama.'),
  plannedEntry('ahalya', 'Ahalya', 'Sages & Divine Figures', 'Bala Kanda', 'Ascetic Redeemed by Rama', 'Restored in her hermitage en route to Mithila.'),
  plannedEntry('parashurama', 'Bhargava Parashurama', 'Sages & Divine Figures', 'Bala Kanda', 'Wielder of the Vaishnava Bow', 'Confronts Rama after the breaking of Pinaka and recognizes Vishnu’s bow.'),
  plannedEntry('shabari', 'Shabari', 'Sages & Divine Figures', 'Aranya Kanda', 'Devotee of Pampa Sarovar', 'Offers wild berries with pure devotion and guides Rama toward Sugriva.'),

  // VANARA ALLIES
  plannedEntry('hanuman', 'Shri Hanuman', 'Vanara Allies', 'Kishkindha, Sundara & Yuddha Kanda', 'Playable Hero (Stage 4–6)', 'Son of Vayu; realistic anthropomorphic Vanara warrior wielding golden Gada mace and ocean-crossing leap.'),
  plannedEntry('sugriva', 'King Sugriva', 'Vanara Allies', 'Kishkindha & Yuddha Kanda', 'Sovereign of Kishkindha', 'Rama’s ally at Rishyamukha who mobilizes the Vanara legions.'),
  plannedEntry('vali', 'Vali', 'Vanara Allies', 'Kishkindha Kanda', 'Mighty Sovereign of Kishkindha', 'Sugriva’s elder brother; focal duel of Kishkindha Kanda.'),
  plannedEntry('angada', 'Prince Angada', 'Vanara Allies', 'Kishkindha, Sundara & Yuddha Kanda', 'Crown Prince of Kishkindha', 'Leads the southern search party and acts as envoy to Ravana’s court.'),
  plannedEntry('jambavan', 'Jambavan', 'Vanara Allies', 'Kishkindha, Sundara & Yuddha Kanda', 'Elder Riksharaja Counselor', 'Reminds Hanuman of his boundless strength on Mahendra peak.'),
  plannedEntry('nala', 'Nala', 'Vanara Allies', 'Yuddha Kanda', 'Chief Architect of Rama Setu', 'Son of Vishwakarma who engineers the five-day bridge across the Southern Ocean.'),
  plannedEntry('nila', 'Nila', 'Vanara Allies', 'Kishkindha & Yuddha Kanda', 'Vanara Commander & Builder', 'Aids Nala in bridge construction and battles Prahasta in Lanka.'),
  plannedEntry('tara', 'Queen Tara', 'Vanara Allies', 'Kishkindha Kanda', 'Queen of Kishkindha', 'Wise counselor of Kishkindha.'),
  plannedEntry('ruma', 'Ruma', 'Vanara Allies', 'Kishkindha Kanda', 'Consort of Sugriva', 'Reunited with Sugriva in Kishkindha.'),

  // LANKA & RAKSHASAS
  plannedEntry('ravana', 'Ravana', 'Lanka & Rakshasas', 'Aranya, Sundara & Yuddha Kanda', 'Primary Antagonist — King of Lanka', 'Ten-crowned sovereign of Lanka citadel; Stage 6 climactic duel.'),
  plannedEntry('mandodari', 'Queen Mandodari', 'Lanka & Rakshasas', 'Sundara & Yuddha Kanda', 'Chief Queen of Lanka', 'Wise queen who repeatedly counsels Ravana to return Sita.'),
  plannedEntry('vibhishana', 'Vibhishana', 'Lanka & Rakshasas', 'Sundara & Yuddha Kanda', 'Righteous Brother of Ravana', 'Joins Rama at the Darbhashayana shore and reveals Lanka’s defenses.'),
  plannedEntry('kumbhakarna', 'Kumbhakarna', 'Lanka & Rakshasas', 'Yuddha Kanda', 'Colossal Warrior of Lanka', 'Ravana’s gigantic brother; planned Stage 6 titan encounter.'),
  plannedEntry('indrajit', 'Indrajit (Meghanada)', 'Lanka & Rakshasas', 'Sundara & Yuddha Kanda', 'Supreme Strategist & Illusionist', 'Wielder of Nagapasha and Brahmastra; vanquished by Lakshmana.'),
  plannedEntry('akshayakumara', 'Akshayakumara', 'Lanka & Rakshasas', 'Sundara Kanda', 'Younger Son of Ravana', 'Confronts Hanuman in Ashoka Vatika.'),
  plannedEntry('surpanakha', 'Surpanakha', 'Lanka & Rakshasas', 'Aranya Kanda', 'Sister of Ravana', 'Panchavati encounter triggering the conflict with Khara and Lanka.'),
  plannedEntry('trijata', 'Trijata', 'Lanka & Rakshasas', 'Sundara & Yuddha Kanda', 'Compassionate Guardian', 'Protects and comforts Sita in Ashoka Vatika.'),
  plannedEntry('maricha', 'Maricha', 'Lanka & Rakshasas', 'Bala & Aranya Kanda', 'Shapeshifting Rakshasa', 'Takes the form of the Golden Deer at Panchavati.'),
  plannedEntry('subahu', 'Subahu', 'Lanka & Rakshasas', 'Bala Kanda', 'Yajna Raider', 'Slain by young Rama at Siddhashrama.'),

  // FOREST & OTHER FIGURES
  plannedEntry('jatayu', 'Jatayu', 'Forest & Other Figures', 'Aranya Kanda', 'Noble Vulture King & Ally', 'Fights Ravana in mid-air to protect Sita and informs Rama of her southern abduction.'),
  plannedEntry('sampati', 'Sampati', 'Forest & Other Figures', 'Kishkindha Kanda', 'Elder Eagle-Brother of Jatayu', 'Uses keen distant sight on the southern shore to locate Sita in Lanka.'),
  plannedEntry('kabandha', 'Kabandha', 'Forest & Other Figures', 'Aranya Kanda', 'Liberated Forest Guardian', 'Freed by Rama and Lakshmana; reveals the path to Rishyamukha.'),
  plannedEntry('guha', 'Guha', 'Forest & Other Figures', 'Ayodhya & Yuddha Kanda', 'Nishada Chief of Sringaverapura', 'Devoted friend who ferries Rama across the Ganga.'),

  // SUPPORTING POPULATIONS
  plannedEntry('pop_soldiers', 'Ayodhya Royal Soldiers', 'Supporting Populations', 'Ayodhya & Yuddha Kanda', 'Kingdom Infantry & Guards', 'Modular armor/shield crowd variants for Ayodhya & camp scenes.'),
  plannedEntry('pop_citizens', 'Citizens of Kosala & Mithila', 'Supporting Populations', 'Bala, Ayodhya & Uttara Kanda', 'Townsfolk & Worshippers', 'Traditional attire variants for bustling palace streets and markets.'),
  plannedEntry('pop_merchants', 'Bazaar Merchants & Artisans', 'Supporting Populations', 'Bala & Ayodhya Kanda', 'City Vendors', 'Ambient market life in Ayodhya and Mithila.'),
  plannedEntry('pop_sages', 'Forest Hermit Sages (Rishis)', 'Supporting Populations', 'Bala – Aranya Kanda', 'Ashrama Ascetics', 'Dandaka and Chitrakuta hermitage elders.'),
  plannedEntry('pop_guards', 'Palace & Citadel Guards', 'Supporting Populations', 'Ayodhya & Lanka', 'Gate Sentinels', 'Patrol guards for Kosala gates and Lanka battlements.'),
  plannedEntry('pop_forest_dwellers', 'Forest Dwellers (Nishadas)', 'Supporting Populations', 'Ayodhya & Aranya Kanda', 'River & Forest Folk', 'Boatmen and woodland scouts around Sringaverapura.'),
  plannedEntry('pop_vanaras', 'Vanara Warriors', 'Supporting Populations', 'Kishkindha & Yuddha Kanda', 'Allied Army Legions', 'Instanced combat allies for Rama Setu and Lanka battles.'),
  plannedEntry('pop_rakshasas', 'Rakshasa Warriors', 'Supporting Populations', 'Aranya, Sundara & Yuddha Kanda', 'Enemy Patrols & Garrisons', 'Expanded enemy archetypes (spearmen, archers, commanders).'),
  plannedEntry('pop_servants', 'Royal Palace Servants', 'Supporting Populations', 'Ayodhya & Lanka', 'Court Attendants', 'Ceremonial courtyard ambience.'),
];
