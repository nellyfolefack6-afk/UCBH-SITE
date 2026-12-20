export const TEVA = {
  name: "TEVA",
  subtitle: { fr: "Transition école-vie active", en: "School-to-life transition" },
  tagline: { fr: "Grandir, apprendre et trouver sa voie.", en: "Grow, learn and find your way." },
  intro: [
    { fr: "TEVA accompagne les enfants, les adolescents et les jeunes adultes dans les différentes étapes de leur parcours scolaire et de leur transition vers la vie active.", en: "TEVA supports children, teenagers and young adults through the different stages of their school journey and their transition to active life." },
    { fr: "Il favorise la continuité des apprentissages, le développement des habiletés sociales, l'engagement scolaire et la construction progressive d'un projet d'avenir.", en: "It fosters continuity of learning, the development of social skills, school engagement and the gradual building of a plan for the future." },
  ],
};

export const AXES = {
  declic: {
    slug: "declic", name: "DÉCLIC", color: "#CA8A04", light: "#FEFCE8", text: "#854D0E", image: "/images/teva-declic.jpg",
    subtitle: { fr: "Transitions scolaires", en: "School transitions" },
    acronym: { fr: "Développement Éducatif, Continuité, Liens, Inclusion et Confiance.", en: "Educational Development, Continuity, Links, Inclusion and Confidence." },
    audience: { fr: "De la 1re à la 7e année", en: "Grades 1 to 7" },
    text: { fr: "DÉCLIC soutient la continuité des apprentissages, le développement des habiletés sociales et la confiance en soi, notamment pendant les périodes de congés scolaires et de transition.", en: "DÉCLIC supports continuity of learning, the development of social skills and self-confidence, especially during school breaks and transition periods." },
    motto: { fr: "L'école fait une pause. Le lien continue.", en: "School takes a break. The connection continues." },
    discover: { fr: "Découvrir DÉCLIC", en: "Discover DÉCLIC" },
    action: { fr: "Inscrire mon enfant", en: "Register my child" },
  },
  jeex: {
    slug: "jeex", name: "JEEX", color: "#EA580C", light: "#FFF7ED", text: "#C2410C", image: "/images/teva-jeex.jpg",
    subtitle: { fr: "Orientation et transition vers la vie active", en: "Guidance and transition to active life" },
    audience: { fr: "Dès la 8e année jusqu'à 25 ans", en: "From Grade 8 up to age 25" },
    text: { fr: "JEEX accompagne les jeunes dans l'exploration de leurs possibilités scolaires, personnelles et professionnelles, qu'ils soient scolarisés, déscolarisés, en emploi ou en réorientation.", en: "JEEX supports young people as they explore their educational, personal and professional options, whether they are in school, out of school, employed or changing direction." },
    motto: { fr: "Explorer ses possibilités. Construire son avenir.", en: "Explore your options. Build your future." },
    discover: { fr: "Découvrir JEEX", en: "Discover JEEX" },
    action: { fr: "Demander un accompagnement", en: "Ask for support" },
  },
};

export const RELAIS = {
  name: "RELAIS",
  subtitle: { fr: "Dispositif de collaboration scolaire", en: "School collaboration program" },
  motto: { fr: "Ensemble, assurons la continuité.", en: "Together, let's ensure continuity." },
  text: [
    { fr: "RELAIS favorise la collaboration entre les établissements scolaires, les familles et l'UCBH afin de soutenir les élèves rencontrant des difficultés dans leur parcours.", en: "RELAIS fosters collaboration between schools, families and UCBH to support students facing difficulties in their journey." },
    { fr: "Les professionnels peuvent proposer un accompagnement complémentaire pendant l'année scolaire, les fins de semaine ou les périodes de congés, selon les disponibilités.", en: "Professionals can propose complementary support during the school year, on weekends or during breaks, depending on availability." },
    { fr: "La participation demeure volontaire et les échanges de renseignements sont soumis aux autorisations appropriées.", en: "Participation remains voluntary and any exchange of information is subject to the appropriate authorizations." },
  ],
  actions: [
    { kind: "relais", label: { fr: "Demander un relais pour un élève", en: "Request support for a student" } },
    { kind: "ecole_partenaire", label: { fr: "Devenir une école partenaire", en: "Become a partner school" } },
    { kind: "contact", label: { fr: "Communiquer avec notre équipe", en: "Contact our team" } },
  ],
};

export const PASSERELLE_MAP = [
  { key: "teva", name: "TEVA", to: "/services/passerelle/teva", text: { fr: "Transition école-vie active", en: "School-to-life transition" }, children: ["DÉCLIC", "JEEX"] },
  { key: "tremplin", name: "TREMPLIN", to: null, text: { fr: "Se remobiliser et rebondir", en: "Re-engage and bounce back" } },
  { key: "pei", name: "PEI", to: null, text: { fr: "Programme d'Entrepreneuriat Interculturel", en: "Intercultural Entrepreneurship Program" } },
];
