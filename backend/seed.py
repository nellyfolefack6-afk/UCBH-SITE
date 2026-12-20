import uuid

from core import now_iso

WORKSHOPS = [
    {"icon": "Calculator", "order": 1,
     "title_fr": "Comptoir fiscal : vos déclarations de taxes", "title_en": "Tax clinic: filing your returns",
     "summary_fr": "Un accompagnement pratique pour préparer et produire vos déclarations, sans stress.",
     "summary_en": "Hands-on help to prepare and file your returns, without stress.",
     "description_fr": "Le Comptoir fiscal vous accueille pour préparer vos déclarations de revenus pas à pas : "
                       "rassembler les bons feuillets (T4, relevés, reçus), vérifier les crédits et prestations "
                       "auxquels vous avez droit (Allocation canadienne pour enfants, crédit TPS/TVH, crédits de "
                       "l'Ontario) et comprendre l'avis de cotisation reçu ensuite. Apportez vos documents : nous "
                       "faisons avec vous, et nous vous orientons vers les cliniques d'impôts gratuites lorsque votre "
                       "situation le permet.",
     "description_en": "The Tax clinic welcomes you to prepare your income tax returns step by step: gathering the "
                       "right slips (T4, statements, receipts), checking the credits and benefits you are entitled to "
                       "(Canada Child Benefit, GST/HST credit, Ontario credits) and understanding the notice of "
                       "assessment you receive afterwards. Bring your documents: we do it with you, and we refer you "
                       "to free tax clinics when your situation qualifies."},
    {"icon": "FileText", "order": 2, "title_fr": "Déclarations d'impôts", "title_en": "Tax returns",
     "summary_fr": "Comprendre sa déclaration, les crédits auxquels on a droit et comment les demander.",
     "summary_en": "Understand your tax return, the credits you're entitled to and how to claim them.",
     "description_fr": "Un atelier pas à pas pour apprivoiser la saison des impôts : quels documents rassembler, "
                       "comment fonctionne la déclaration canadienne, quels crédits et prestations existent pour les "
                       "familles et les nouveaux arrivants, et où trouver de l'aide gratuite pour déclarer. On repart "
                       "avec une liste claire et la confiance de ne plus subir la saison des impôts.",
     "description_en": "A step-by-step workshop to tame tax season: which documents to gather, how the Canadian tax "
                       "return works, which credits and benefits exist for families and newcomers, and where to find "
                       "free filing help. You leave with a clear checklist and the confidence to stop dreading tax season."},
    {"icon": "Scale", "order": 3, "title_fr": "Éducation juridique", "title_en": "Legal education",
     "summary_fr": "Emploi, assurance-emploi, droits du travail, immigration : vos droits, en langage clair.",
     "summary_en": "Employment, EI, labour rights, immigration: your rights, in plain language.",
     "description_fr": "Un cycle d'ateliers d'information juridique en français couvrant l'emploi (contrats, normes "
                       "d'emploi, congés, salaires), l'assurance-emploi, les droits du travail (pratiques interdites, "
                       "recours en cas d'abus) et l'immigration. Dans le cadre du Programme d'information juridique "
                       "pour les nouveaux arrivants francophones : nous informons et orientons, sans donner d'avis juridiques.",
     "description_en": "A cycle of legal information workshops in French covering employment (contracts, employment "
                       "standards, leave, wages), employment insurance, labour rights (prohibited practices, remedies) "
                       "and immigration. Part of the Legal Information Program for French-speaking Newcomers: we inform "
                       "and guide, without giving legal advice."},
    {"icon": "Landmark", "order": 4, "title_fr": "ARC : comprendre l'Agence du revenu", "title_en": "CRA: understanding the agency",
     "summary_fr": "NAS, Mon dossier, prestations, lettres de l'ARC : naviguer l'Agence sans paniquer.",
     "summary_en": "SIN, My Account, benefits, CRA letters: navigating the agency without panic.",
     "description_fr": "L'Agence du revenu du Canada touche presque toutes les dimensions de la vie ici : numéro "
                       "d'assurance sociale, Mon dossier, prestations pour enfants, TVH, retraite. Cet atelier explique "
                       "comment créer et sécuriser son compte, lire une lettre de l'ARC, éviter les fraudes téléphoniques "
                       "qui se font passer pour l'Agence, et savoir quand et où demander de l'aide.",
     "description_en": "The Canada Revenue Agency touches almost every part of life here: SIN, My Account, child "
                       "benefits, HST, retirement. This workshop explains how to create and secure your account, read a "
                       "CRA letter, avoid phone scams impersonating the agency, and know when and where to ask for help."},
    {"icon": "Baby", "order": 5, "title_fr": "Parentalité", "title_en": "Parenting",
     "summary_fr": "Burn-out parental, comportements de l'enfant, système scolaire : des repères concrets.",
     "summary_en": "Parental burnout, children's behaviours, the school system: concrete reference points.",
     "description_fr": "Des ateliers animés par une travailleuse sociale autorisée pour les parents qui veulent "
                       "comprendre et souffler : burn-out parental, comprendre et accompagner les comportements de "
                       "l'enfant, et naviguer le système scolaire ontarien (réunions, CIPR, PEI). En lien direct avec "
                       "PARENTALIS, dans une approche humaine et non stigmatisante.",
     "description_en": "Workshops facilitated by a registered social worker for parents who want to understand and "
                       "breathe: parental burnout, understanding and supporting children's behaviours, and navigating "
                       "Ontario's school system (meetings, IPRC, IEP). Directly connected to PARENTALIS, with a human, "
                       "non-stigmatizing approach."},
    {"icon": "Laptop", "order": 6, "title_fr": "Numérique", "title_en": "Digital life",
     "summary_fr": "Courriel, Zoom, téléphone, services gouvernementaux : l'école pratique de la vie numérique.",
     "summary_en": "Email, Zoom, phone, government services: the practical school of digital life.",
     "description_fr": "Les ateliers numériques de Clic & Vie : créer un compte Gmail et envoyer un courriel "
                       "professionnel, participer à une réunion Zoom ou Teams, organiser ses fichiers, utiliser son "
                       "téléphone au quotidien (commandes, transport, scan de documents) et naviguer les services "
                       "gouvernementaux en ligne. Avec patience, chaleur et zéro jugement.",
     "description_en": "Clic & Vie's digital workshops: create a Gmail account and send a professional email, join a "
                       "Zoom or Teams meeting, organize your files, use your phone for daily life (orders, transit, "
                       "scanning documents) and navigate government services online. With patience, warmth and zero judgment."},
]

EVENTS = [
    {"kind": "recurrent", "order": 1, "title_fr": "Café des Générations", "title_en": "Café des Générations",
     "description_fr": "Rencontres régulières autour du café, de la réparation et de la transmission. Apportez un "
                       "habit déchiré, repartez avec plus qu'un vêtement.",
     "description_en": "Regular gatherings around coffee, repair and transmission. Bring a torn garment, leave with "
                       "more than clothing.",
     "when_fr": "Dates annoncées prochainement", "when_en": "Dates announced soon", "location": "London, Ontario"},
    {"kind": "saisonnier", "order": 2, "title_fr": "Projet M.A.Y.A : Jardin des Racines Vivantes",
     "title_en": "M.A.Y.A project: Garden of Living Roots",
     "description_fr": "Plantations, entretien, récoltes et rencontres intergénérationnelles au jardin.",
     "description_en": "Planting, upkeep, harvests and intergenerational gatherings in the garden.",
     "when_fr": "De mai à octobre", "when_en": "May to October", "location": "London, Ontario"},
]

SESSIONS = [  # sample dates, editable in the staff area
    (1, "2027-03-06T10:00", "Centre communautaire, London (lieu confirmé à l'inscription)",
     "Community centre, London (venue confirmed on registration)"),
    (1, "2027-03-20T10:00", "Centre communautaire, London (lieu confirmé à l'inscription)",
     "Community centre, London (venue confirmed on registration)"),
    (2, "2027-02-13T13:30", "En ligne (Zoom)", "Online (Zoom)"),
]


async def seed_content(db) -> None:
    await db.workshops.update_one({"program": "declic"}, {"$setOnInsert": {
        "id": str(uuid.uuid4()), "program": "declic", "icon": "Sparkles", "order": 99, "active": True,
        "title_fr": "DÉCLIC (programme TEVA)", "title_en": "DÉCLIC (TEVA program)",
        "summary_fr": "Séances DÉCLIC pour les jeunes de la 1re à la 7e année.",
        "summary_en": "DÉCLIC sessions for youth in grades 1 to 7.",
        "description_fr": "", "description_en": "", "created_at": now_iso()}}, upsert=True)
    if await db.workshops.count_documents({"program": {"$in": [None, ""]}}) == 0:
        ids = []
        for w in WORKSHOPS:
            doc = {**w, "id": str(uuid.uuid4()), "active": True, "created_at": now_iso()}
            ids.append(doc["id"])
            await db.workshops.insert_one(doc)
        for idx, starts, loc_fr, loc_en in SESSIONS:
            await db.sessions.insert_one({"id": str(uuid.uuid4()), "workshop_id": ids[idx - 1], "starts_at": starts,
                                          "location_fr": loc_fr, "location_en": loc_en, "active": True,
                                          "created_at": now_iso()})
    if await db.events.count_documents({}) == 0:
        for e in EVENTS:
            await db.events.insert_one({**e, "id": str(uuid.uuid4()), "active": True, "created_at": now_iso()})


DOCUMENTS = [
    ("sias", "Premier rendez-vous (SIAS)", "First appointment (SIAS)",
     ["Une pièce d'identité avec photo", "Une preuve de statut si vous l'avez (citoyenneté, résidence permanente, permis, demande d'asile)",
      "Une preuve d'adresse (bail, facture récente)", "Les lettres ou documents liés à votre question",
      "La liste de vos questions, même courte"],
     ["Photo ID", "Proof of status if you have it (citizenship, permanent residence, permit, asylum claim)",
      "Proof of address (lease, recent bill)", "Letters or documents related to your question",
      "A list of your questions, even a short one"]),
    ("parentalis", "PARENTALIS", "PARENTALIS",
     ["Les bulletins scolaires récents de l'enfant", "Le PEI ou les décisions du CIPR, s'il y en a",
      "Les rapports d'évaluation ou de diagnostic que vous souhaitez partager",
      "Les courriels ou lettres de l'école", "Vos questions et vos observations sur l'enfant"],
     ["Your child's recent report cards", "The IEP or IPRC decisions, if any",
      "Assessment or diagnosis reports you wish to share", "Emails or letters from the school",
      "Your questions and observations about your child"]),
    ("prevention", "Prévention sociale et juridique", "Social and legal prevention",
     ["La lettre officielle ou l'avis reçu", "Votre bail, contrat de travail ou relevés de paie, selon la question",
      "Les décisions, factures ou échanges écrits liés à la situation", "Une pièce d'identité",
      "Une courte chronologie des faits (dates importantes)"],
     ["The official letter or notice you received", "Your lease, employment contract or pay stubs, depending on the question",
      "Decisions, bills or written exchanges related to the situation", "Photo ID",
      "A short timeline of events (key dates)"]),
    ("passerelle", "PASSERELLE", "PASSERELLE",
     ["Votre CV, même incomplet", "Vos diplômes et attestations (ou leur équivalence)",
      "Votre relevé d'emploi, si vous en avez un", "Votre idée de projet, si vous pensez à entreprendre"],
     ["Your resume, even if incomplete", "Your diplomas and certificates (or their equivalency)",
      "Your record of employment, if you have one", "Your project idea, if you are thinking of starting a business"]),
    ("silfa", "SILFA", "SILFA",
     ["Vos résultats de test de langue, si vous en avez (CapTEF, TEF, NCLC)", "Votre CV",
      "Vos disponibilités pour l'immersion", "Une pièce d'identité"],
     ["Your language test results, if any (CapTEF, TEF, CLB)", "Your resume",
      "Your availability for immersion", "Photo ID"]),
    ("clic-et-vie", "Clic & Vie", "Clic & Vie",
     ["Votre téléphone, tablette ou ordinateur, bien chargé", "Vos identifiants (courriel et mot de passe) si vous en avez déjà",
      "Le formulaire en ligne ou la lettre qui vous pose problème"],
     ["Your phone, tablet or computer, fully charged", "Your login details (email and password) if you already have them",
      "The online form or letter you are struggling with"]),
    ("", "Comptoir fiscal", "Tax clinic",
     ["Vos feuillets T4, T5 et relevés de prestations", "Votre avis de cotisation de l'an dernier",
      "Vos reçus (loyer, frais de garde, frais médicaux, dons)", "Votre numéro d'assurance sociale",
      "Un spécimen de chèque pour le dépôt direct"],
     ["Your T4, T5 slips and benefit statements", "Last year's notice of assessment",
      "Your receipts (rent, childcare, medical expenses, donations)", "Your social insurance number",
      "A void cheque for direct deposit"]),
]


EXTRA_DOCUMENTS = [
    ("declic", "DÉCLIC", "DÉCLIC",
     ["Le dernier bulletin scolaire de l'enfant", "Le PEI, s'il y en a un",
      "Les coordonnées d'une personne à joindre en cas d'urgence",
      "Les informations utiles sur la santé ou les allergies de l'enfant"],
     ["Your child's latest report card", "The IEP, if there is one", "Contact details of an emergency contact",
      "Useful information about your child's health or allergies"]),
    ("jeex", "JEEX", "JEEX",
     ["Votre dernier bulletin ou relevé de notes", "Votre CV, même incomplet", "Vos idées et questions sur votre avenir"],
     ["Your latest report card or transcript", "Your resume, even if incomplete", "Your ideas and questions about your future"]),
]


async def seed_documents(db) -> None:
    for service, t_fr, t_en, fr, en in EXTRA_DOCUMENTS:
        if not await db.documents.find_one({"service": service}):
            await db.documents.insert_one({"id": str(uuid.uuid4()), "service": service, "title_fr": t_fr,
                                           "title_en": t_en, "items_fr": "\n".join(fr), "items_en": "\n".join(en),
                                           "order": 20, "active": True, "created_at": now_iso()})
    if await db.documents.count_documents({}) == 0:
        for i, (service, t_fr, t_en, fr, en) in enumerate(DOCUMENTS):
            await db.documents.insert_one({"id": str(uuid.uuid4()), "service": service, "title_fr": t_fr,
                                           "title_en": t_en, "items_fr": "\n".join(fr), "items_en": "\n".join(en),
                                           "order": i + 1, "active": True, "created_at": now_iso()})
